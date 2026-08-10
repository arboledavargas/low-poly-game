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
- The playable ground is a flat `meshStandardMaterial` plane with a tiled grid texture (`Floor.tsx` + `textures/gridTexture.ts`). `FLOOR_SIZE = 10000`, `CELL_SIZE = 5`, centered at the origin on `y = 0`. There is NO terrain mesh — the floor stays flat (the city layers drape on top of it; a removed `TerrainMesh` used to render the mountain but was taken out, do not reintroduce it).
- The player spawns at the origin (center of the plane). Camera constants live in `camera/useThirdPersonCamera.ts`; the free-camera toggle (Tab) mounts `FreeCameraControls` in `camera/`.

## Terrain & elevation (services/terrain)
- Purpose: drape the flat 2D city geometry onto the real relief, per vertex, WITHOUT touching the 2D pipeline (streets/blocks stay computed flat; only rendering "dresses" them with height). A `TerrainMesh` (full mountain) was intentionally removed — no ground mesh, just layer draping.
- Source: ALOS PALSAR DEM of Medellín served from `public/dem/AP_07995_FBD_F0110_RT1.dem.tif` (12.5 m/pixel, UTM 18N, int16). Pipeline: `url` (Vite `public/`, fetch+Range 206) → `rangeSource.ts` (`httpRangeDemSource`, `DEM_URL`) → `tiffReader.ts` (`ByteSource`, `openDemTiff`, `readUtmRect`) → `demLoader.ts` (`loadElevationGrid(source, { margin, step })` → `ElevationGrid` in LOCAL X/Z) → `surfaceModel.ts` (`SurfaceModel`, `loadGameSurface({ margin=800 })` memoized).
- `SurfaceModel` is the query API: `heightAt(x, z)` (bilinear, clamps at grid edge), `gradeBetween(a, b)` → `{ dy, distance, grade }` (for future `SidewalkArchitect` stairs decision), `size()` (cols/rows/minX/minZ/step). `loadGameSurface` caches a single instance; the margin lock-in happens on first call.
- Georeferencing: the game's `CITY_REFERENCE` is the game origin (0,0) in Medellín. Both streets (OSM lat/lon → local X/Z via `toLocal`) and DEM (local X/Z → lat/lon inverse → UTM → pixel) go through the SAME reference, so `heightAt(0,0) = 1496 m` (real city-center altitude). UTM ↔ lat/lon lives in `utm.ts` (serial of Krüger, zone 18N). Orientation: local is true-north, DEM is UTM-north; the meridian convergence in Medellín is ~0.062° (223 arc-sec) → <1 m lateral error at 800 m edge, negligible vs a 12.5 m cell — no correction applied.
- `drape.ts` is the pure draping engine (consumption only, produces `bufferGeometry` data): `drapePolygon` (ear-clip via `ShapeUtils.triangulateShape` for concave outlines; `DelaunayTriangulationBuilder` + centroid-in-ring clip when `fillInterior` for big blocks), `drapeRibbon` (streets: triangulates each segment as a strip along its `centerline` at `width/2`, NOT an ear-clip of the closed buffer — ear-clip of a long thin strip yields slivers that drape into vertical "cuneta" walls), `drapeLine` (open polylines → `Vector3[]`), `pointInRing`. Each vertex falls on a DEM grid corner (subdivisions at `maxStep`) so layers coincide without cracks.
- Layer access: `game/components/city/useGameSurface.ts` hook exposes `{ surface, baseY }` where `baseY = heightAt(0,0)` anchors the world so the origin sits at y≈0. `shapeUtils.ts` defines the stacking lifts (`STREET_LIFT`, `BLOCK_LIFT`, `LOT_LIFT`, `LOT_OUTLINE_LIFT`, `STREET_LINE_LIFT`) and `drapePolygonAt`.
- jsts gotcha used here: `ConformingDelaunayTriangulationBuilder` is broken in jsts 2.12.1 (`segsToInsert.removeAll is not a function` in `enforceGabriel`) — use plain `DelaunayTriangulationBuilder` + clip instead.

## City pipeline (services/city, event-driven)
- `bootstrapCity()` (`bootstrap.ts`) instantiates the consumers and fires the provider once (idempotent).
- Event chain: `OsmArchitect` (provider) → writes `cityBlackboard.rawGraph` (the `StreetGraph`, `ref()`-wrapped) → emits `graph:updated` → `StreetArchitect` + `BlockArchitect` (consumers) react → `StreetArchitect` emits `streets:generated` → `CrossingArchitect` reacts → `BlockArchitect` emits `block:generated` per block → `SidewalkArchitect` reacts (derives the net/buildable block via `sidewalkPlanter` fixed-width inset, publishes `cityBlackboard.sidewalks`, emits `block:sidewalked`) → `HousingArchitect` parcels the NET polygon (never the raw block) → `block:parceled`.
- `StreetArchitect` clears its layer (`clearStreetSegments()`) then regenerates topology-aware `StreetSegment[]` (per graph edge: id, from/to nodes, highway, width, centerline, buffered polygon, length) via `streetSegmenter` and emits `streets:generated` (reserved for `StreetPainter`). The merged asphalt surface is NOT produced here — `StreetPainter` drapes each segment as a ribbon (`drapeRibbon`, along `centerline` at `width/2`), so the segment `polygon` buffer is reserved for other consumers (e.g. crossings), not for rendering asphalt.
- `CrossingArchitect` consumes `streets:generated` and derives `Crossing[]` per shared graph node (degree ≥ 2 with a real turn) via `crossingExtracter`, publishes `cityBlackboard.crossings`, and emits `crossing:generated { crossingId }` per crossing (reserved for a future `CrossingPainter` that will paint junction caps/crosswalks per entity, avoiding one giant city mesh).
- `OsmArchitect` runs only OSM phases 1–2 (fetch + build graph); it never geometrizes streets or extracts blocks. Consumers read `rawGraph` from the blackboard and never touch OSM. Block ids are `a0:{n}` (the graph is a single merged world).

## Math/geometry layer (services/geometry)
- Pure computational geometry over the world graph. NOT OSM-specific: the same `StreetGraph` could come from a procedurally generated street network. Contract types live in `geometry/types.ts` (`Point2D` meters X/Z, `StreetEdge`, `StreetGraph`, `StreetSegment`, `StreetPolygon`, `BlockPolygon`).
- `streetSegmenter.ts` maps each `StreetEdge` → `StreetSegment` (buffered at width/2, keeps centerline/highway/nodes; polygons overlap at junctions by design — partition is the consumer's job). `streetGeometrizer.ts` unions segment polygons into the asphalt surface (currently no caller; a future `CrossingPainter`/asphalt-fill will use it — today `StreetPainter` uses `drapeRibbon` instead, since ear-clipping a long thin union yields slivers/"cuneta" walls). `crossingExtracter.ts` groups segments by shared node (degree ≥ 2 with a real turn) → `Crossing[]` — the pure engine of `CrossingArchitect`. `blockExtracter.ts` nodeáres+Polygonizer to find enclosed faces, then negative buffer (inset) → `BlockPolygon[]`. All are pure engines: `StreetGraph` in → geometry out.
- `jsts.ts` centralizes the jsts imports/helpers (`robustUnion`, `robustBuffer`, `robustIntersection`, coordinate conversion). jsts is v2.12, has TS types; deep imports with explicit `.js` (e.g. `jsts/org/locationtech/jts/operation/buffer/BufferOp.js`). **Do not use TS parameter properties (`constructor(private readonly x)`) — `erasableSyntaxOnly` forbids them; declare fields explicitly.**
- jsts 2.12 gotchas: `monkey.js` (which patches `Geometry.prototype.intersection`/`union`/etc.) is NOT imported by default — use `OverlayOp.intersection(a, b)` and `BufferOp`/`UnaryUnionOp` directly, not the prototype methods. `geometryFactory.createPoint({ x, y })` returns `undefined`; pass a `Coordinate` (use `toCoordinate`).

## Shape grammar core (services/shapeGrammar, zero-dep)
- Pure CGA-style shape grammar engine: `derive({ root, rules, seed, maxDepth })` walks a `Rules` map (symbol → `Rule`) over a `Shape` and produces the DERIVED TREE — no geometry built (the materializer lives in the game layer). CERO deps: no three, no jsts.
- `Shape` = `{ id, symbol, scope, attrs, children, path }`; `Scope` = `{ rect, frame, size(axis), slice(axis,from,to) }` with `Axis = 'u' | 'v'` (u = "forward/depth", v = lateral). Rules reason in LOCAL numbers only; real-world transform happens in the adapter that derives `frame` from a polygon. See `types.ts`.
- Combinators in `combinators.ts`: `split(axis, [{symbol, abs?|rel?, when?, set?}])`, `repeat(axis, {size, gap?, overflow:'trim'|'push'}, symbol, set?)`, `choose([{weight, rule}])` (uses `ctx.rng` → seed-driven), `when(cond, rule)`, `terminal`. A rule returns `Shape[]`; empty = no split (shape stays leaf). Engine auto-stops on missing rule, maxDepth, or no-progress (split that consumes nothing / identity rule).
- Determinism: `rng.ts` mulberry32 + `fork` per child index → same seed + same grammar = same tree (feature: stable facades/lots per parcel).
- Leave-out rule: this is the "brain"; geometry/viz adapters are game-layer functions, NOT generic interfaces. Don't add three/jsts here.

## OpenStreetMap service
- `src/services/osm/` is the DATA SOURCE: downloads Medellín street `ways` from the Overpass API and turns them into a `StreetGraph` (phases 1–2 only). It never buffers streets or extracts blocks.
  1. `RawExtractor` — fetches `highway` ways + nodes, normalizes to `RawOsmData` (lat/lon). The only I/O class (`overpassClient.ts` builds the query).
  2. `StreetGraphBuilder` — projects lat/lon to local meters and builds a `StreetGraph` (edges with per-`highway` widths) from raw ways. Filters to `CAR_HIGHWAYS` only (pedestrian footways/cycleways are excluded via the Overpass regex too).
- The 4-phase chain (including geometry phases 3–4) lives spread across `osm/` + `geometry/`: `maparea.ts` (`loadMapArea`) still chains all 4 for the dev script `bevelCheck.ts`, while the app runs phases 1–2 in `OsmArchitect` and 3–4 in `StreetArchitect`/`BlockArchitect` (see City pipeline). `maparea.ts` also exports `mergeRawAreas()` (dedupes `RawOsmData[]` by node/way id into one dataset) and `toLocal` (the shared transformer).
- `config.ts` holds `CITY_REFERENCE` (game origin 0,0 in lat/lon) and `BLOCKS` (array of bbox `OSMBounds`). `coordinateTransform.ts` exposes a single global `makeGeoTransformer(CITY_REFERENCE)`: all blocks share one X/Z meter space centered at the game origin.
- `osm/types.ts` has only OSM contracts (`OSMBounds`, `RawNode`, `RawWay`, `RawOsmData`, `MapArea`).
- Preview: `game/components/city/CityPreview.tsx` composes layers reading the blackboard — `StreetPainter.tsx` (asphalt = `drapeRibbon` per segment's `centerline`/`width`, grey), `BlockLayer.tsx` (green, `fillInterior` via Delaunay) and `LotLayer.tsx` (yellow translucent + black outline) — sharing helpers in `shapeUtils.ts` (stacking lifts + `drapePolygonAt`) and `useGameSurface.ts` (`{ surface, baseY }`); `StreetLineLayer.tsx` draws each segment's `centerline` draped as a 3D line for the street topology view. The bootstrap fires from the preview.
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