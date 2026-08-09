# AGENTS.md

Low-poly 3D city game prototype. React 19 + @react-three/fiber/drei, three.js, Valtio for state, TypeScript, Vite. No tests, no linter configured.

## Commands
- `npm run dev` — Vite dev server.
- `npm run build` — typecheck via `tsc -b` then `vite build`. This is the typecheck command (there is no standalone lint/typecheck script). Use `npx tsc -b` for types only.

## State & data flow
- Entrypoints: `src/main.tsx` → `App` (`KeyboardControls` wrapper) → `Scene` (`Canvas`).
- Shared mutable state lives in Valtio proxies in `src/game/store/` (e.g. `playerState`). Use `proxy()` + `ref()` for THREE objects so mutations stay native (see `playerState.ts`).
- Player is assembled from hooks in `src/game/components/player/` (`useMovement`, `useWalkCycle`, `useFacingRotation`) reading `KeyboardControls` events — not direct three input.

## Floor
- The floor is a flat `meshStandardMaterial` plane with a tiled grid texture (`Floor.tsx` + `textures/gridTexture.ts`). `FLOOR_SIZE = 10000`, `CELL_SIZE = 5`, centered at the origin on `y = 0`. Terrain/heightmap code was removed — do not reintroduce it.
- The player spawns at the origin (center of the plane). Camera constants live in `camera/useThirdPersonCamera.ts`; the free-camera toggle (Tab) mounts `FreeCameraControls` in `camera/`.

## City pipeline (services/city, event-driven)
- `bootstrapCity()` (`bootstrap.ts`) instantiates the consumers and fires the provider once (idempotent).
- Event chain: `OsmArchitect` (provider) → writes `cityBlackboard.rawGraph` (the `StreetGraph`, `ref()`-wrapped) → emits `graph:updated` → `StreetArchitect` + `BlockArchitect` (consumers) react → `StreetArchitect` emits `streets:generated` → `CrossingArchitect` reacts → `BlockArchitect` emits `block:generated` per block → `HousingArchitect` parcels → `block:parceled`.
- `StreetArchitect` clears its layer (`clearStreetSegments()`) then regenerates topology-aware `StreetSegment[]` (per graph edge: id, from/to nodes, highway, width, centerline, buffered polygon, length) via `streetSegmenter` and emits `streets:generated` (reserved for `StreetPainter`). The merged asphalt surface is NOT produced here — `StreetPainter` will derive it by unioning segments.
- `CrossingArchitect` consumes `streets:generated` and derives `Crossing[]` per shared graph node (degree ≥ 2 with a real turn) via `crossingExtracter`, publishes `cityBlackboard.crossings`, and emits `crossing:generated { crossingId }` per crossing (reserved for a future `CrossingPainter` that will paint junction caps/crosswalks per entity, avoiding one giant city mesh).
- `OsmArchitect` runs only OSM phases 1–2 (fetch + build graph); it never geometrizes streets or extracts blocks. Consumers read `rawGraph` from the blackboard and never touch OSM. Block ids are `a0:{n}` (the graph is a single merged world).

## Math/geometry layer (services/geometry)
- Pure computational geometry over the world graph. NOT OSM-specific: the same `StreetGraph` could come from a procedurally generated street network. Contract types live in `geometry/types.ts` (`Point2D` meters X/Z, `StreetEdge`, `StreetGraph`, `StreetSegment`, `StreetPolygon`, `BlockPolygon`).
- `streetSegmenter.ts` maps each `StreetEdge` → `StreetSegment` (buffered at width/2, keeps centerline/highway/nodes; polygons overlap at junctions by design — partition is the consumer's job). `streetGeometrizer.ts` unions segment polygons into the asphalt surface (currently no caller; `StreetPainter` will use it). `crossingExtracter.ts` groups segments by shared node (degree ≥ 2 with a real turn) → `Crossing[]` — the pure engine of `CrossingArchitect`. `blockExtracter.ts` nodeáres+Polygonizer to find enclosed faces, then negative buffer (inset) → `BlockPolygon[]`. All are pure engines: `StreetGraph` in → geometry out.
- `jsts.ts` centralizes the jsts imports/helpers (`robustUnion`, `robustBuffer`, `robustIntersection`, coordinate conversion). jsts is v2.12, has TS types; deep imports with explicit `.js` (e.g. `jsts/org/locationtech/jts/operation/buffer/BufferOp.js`). **Do not use TS parameter properties (`constructor(private readonly x)`) — `erasableSyntaxOnly` forbids them; declare fields explicitly.**
- jsts 2.12 gotchas: `monkey.js` (which patches `Geometry.prototype.intersection`/`union`/etc.) is NOT imported by default — use `OverlayOp.intersection(a, b)` and `BufferOp`/`UnaryUnionOp` directly, not the prototype methods. `geometryFactory.createPoint({ x, y })` returns `undefined`; pass a `Coordinate` (use `toCoordinate`).

## OpenStreetMap service
- `src/services/osm/` is the DATA SOURCE: downloads Medellín street `ways` from the Overpass API and turns them into a `StreetGraph` (phases 1–2 only). It never buffers streets or extracts blocks.
  1. `RawExtractor` — fetches `highway` ways + nodes, normalizes to `RawOsmData` (lat/lon). The only I/O class (`overpassClient.ts` builds the query).
  2. `StreetGraphBuilder` — projects lat/lon to local meters and builds a `StreetGraph` (edges with per-`highway` widths) from raw ways. Filters to `CAR_HIGHWAYS` only (pedestrian footways/cycleways are excluded via the Overpass regex too).
- The 4-phase chain (including geometry phases 3–4) lives spread across `osm/` + `geometry/`: `maparea.ts` (`loadMapArea`) still chains all 4 for the dev script `bevelCheck.ts`, while the app runs phases 1–2 in `OsmArchitect` and 3–4 in `StreetArchitect`/`BlockArchitect` (see City pipeline). `maparea.ts` also exports `mergeRawAreas()` (dedupes `RawOsmData[]` by node/way id into one dataset) and `toLocal` (the shared transformer).
- `config.ts` holds `CITY_REFERENCE` (game origin 0,0 in lat/lon) and `BLOCKS` (array of bbox `OSMBounds`). `coordinateTransform.ts` exposes a single global `makeGeoTransformer(CITY_REFERENCE)`: all blocks share one X/Z meter space centered at the game origin.
- `osm/types.ts` has only OSM contracts (`OSMBounds`, `RawNode`, `RawWay`, `RawOsmData`, `MapArea`).
- Preview: `game/components/city/CityPreview.tsx` composes layers reading the blackboard — `StreetPainter.tsx` (asphalt surface = `StreetGeometrizer` union of the segment polygons, grey), `BlockLayer.tsx` (green) and `LotLayer.tsx` (yellow) — sharing helpers in `shapeUtils.ts` (`PREVIEW_Y`, `STREET_LINE_Y`, `shapeFromPoints`, `linePoints`); `StreetLineLayer.tsx` draws each segment's `centerline` as a line for the top-down street topology view. The bootstrap fires from the preview.
- To add a block, append a bbox to `BLOCKS[]` in `config.ts` — no other wiring needed (preview iterates `BLOCKS`).

## House generation — two parallel families, easy to confuse
- `generators/` — offline prototypes/spec sketches (Spanish) of procedural facade/buildings. `buildingRecipe.ts` is marked "DATA, not logic". Mostly reference.
- `src/game/systems/house-generator/` — the live in-app pipeline: `buildingPipeline.ts` (generate → facade → roof → details), `facade-generator/`, `seed/`.
- `housingBlocks.md` and `road-carber.md` are the design docs (Spanish) defining the parcel/lot/road pipeline. Police from them before changing the house generator.

## Conventions / gotchas
- Code comments and design docs are in Spanish; match that for new comments/docs.
- `tsconfig.app.json` is strict in ways that matter: `verbatimModuleSyntax` (use `import type` for types), `erasableSyntaxOnly` (no enums/namespaces), `allowImportingTsExtensions` + `allowArbitraryExtensions` (write relative imports with explicit `.ts`/`.tsx`), and `noUnusedLocals`/`noUnusedParameters`.
- Callback refs passed into the Canvas (`onGroupReady`) must be `useCallback`-stable; an unstable identity remounts the `<group>` and causes a 60fps re-render loop (see `Scene.tsx`).
- Outline/`ToonEffects` is disabled behind `//` — re-enable by feeding the actual meshes (the effect does not inherit the `group`), not the wrapper group.
- The camera/`Stats` overlay is always on.
- `tsc -b` reports pre-existing errors from `src/game/systems/house-generator/buildingPipeline.ts` and its `facade-generator/` types (unfinished sketch, undefined symbols), plus unused `ToonEffects`/`outlineTargets` in `Scene.tsx`. These predate active work — don't attempt to "fix" them as part of unrelated changes.