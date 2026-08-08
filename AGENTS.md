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

## OpenStreetMap service
- `src/services/osm/` downloads Medellín city blocks from the Overpass API and turns raw street `ways` into closed buildable block polygons via a 4-phase POO pipeline:
  1. `RawExtractor` — fetches `highway` ways + nodes, normalizes to `RawOsmData` (lat/lon). The only I/O class (`overpassClient.ts` builds the query).
  2. `StreetGraphBuilder` — projects lat/lon to local meters and builds a `StreetGraph` (edges with per-`highway` widths) from raw ways. Filters to `CAR_HIGHWAYS` only (pedestrian footways/cycleways are excluded via the Overpass regex too).
  3. `StreetGeometrizer` — buffers each edge by width/2 and unifies (jsts `UnaryUnionOp`) into street polygon. 
  4. `BlockExtracter` — nodear+Polygonizer to find enclosed faces, then negative buffer (inset) → `BlockPolygon[]`. 
- `config.ts` holds `CITY_REFERENCE` (game origin 0,0 in lat/lon) and `BLOCKS` (array of bbox `OSMBounds`). `coordinateTransform.ts` exposes a single global `makeGeoTransformer(CITY_REFERENCE)`: all blocks share one X/Z meter space centered at the game origin.
- jsts is the computational-geometry dependency (v2.12, has TS types). Imports use deep paths with explicit `.js` (e.g. `jsts/org/locationtech/jts/operation/buffer/BufferOp.js`). **Do not use TS parameter properties (`constructor(private readonly x)`) — `erasableSyntaxOnly` forbids them; declare fields explicitly.**
- `maparea.ts` (`loadMapArea`) chains the 4 phases; a network failure returns an empty `MapArea` gracefully. `types.ts` has the contracts (`Point2D` in meters X/Z, `MapArea`).
- Preview: `game/components/osm/OSMAreaPreview.tsx` draws streets (grey) + inset blocks (green).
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