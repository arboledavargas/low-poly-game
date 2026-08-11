# Tutorial: Shape Grammar (en lenguaje simple)

Este documento te explica el sistema de gramáticas de forma del proyecto como si se
lo contáramos a alguien que no ha visto el código. Se lee en 10 minutos y al final
sabrás cómo escribir gramáticas nuevas.

---

## 1. ¿Qué es una "shape grammar"?

Imagina que quieres construir casas con LEGO. Antes de poner los bloquecitos, piensas
**cómo dividir la casa en pedazos**: primero los pisos, luego la fachada, luego las
ventanas.

Una shape grammar es **exactamente eso pero escrito como reglas de texto**. Le dices
al motor:

> "Mira, tengo un terreno (una caja). Córtalo en pisos. Cada piso, córtalo en paredes.
> Cada pared, ponle ventanas."

El motor hace el trabajo de cortar y te devuelve **un árbol**: la casa dividida en
pedazos, cada pedazo con su tamaño y posición.

**Lo importante:** la grammar NO dibuja nada. Solo calcula cajas y organiza el árbol.
"Dibujar" es trabajo de otra capa (el *materializer*), que lee el árbol y hace
geometría real.

---

## 2. Las 4 palabras que necesitas saber

El 90% de lo que se usa se explica con estas 4 ideas:

| Palabra | Qué es (simple) |
| --- | --- |
| **Scope** | "La caja donde estoy parado ahora". Tiene tamaño (ancho, alto, profundidad) y posición. |
| **Shape** | Un pedazo. Es un Scope + un nombre (símbolo) + unos datos extra (attrs). |
| **Rule** | "Instrucción": cómo cortar UN Shape en más Shapes. |
| **derive** | El motor. Aplica las reglas y produce el árbol final. |

### Scope — "la caja"

Una caja tiene 3 tamaños. En este proyecto se llaman:

- `u` = el largo (a lo largo)
- `v` = el ancho (lateral)
- `w` = la altura (hacia arriba)

Y 3 desfases (`ox`, `oy`, `oz`) que dicen dónde empieza la caja respecto al origen.

> Piensa en `u`/`v`/`w` como "largo/ancho/alto" y en `ox`/`oy`/`oz` como
> "cuánto me corrí a la derecha / hacia adelante / hacia arriba".

Un Scope también sabe hacer dos cosas:

- `size(axis)` → "¿cuánto mido en ese eje?" (ej. `scope.size('w')` = la altura)
- `slice(axis, desde, hasta)` → "córtame y dame el pedacito entre `desde` y `hasta`"

### Shape — "un pedazo etiquetado"

Un Shape es:

```ts
{
  symbol: 'Floor',      // el nombre: 'Floor', 'Wall', 'Window'... lo que tú quieras
  scope: { ... },       // la caja que ocupa
  attrs: { floor: 2 },  // datos extra (ej. "soy el piso 2")
  children: [ ... ]     // pedacitos más chicos (al principio está vacío)
}
```

- `symbol` es un **nombre libre**. El motor no sabe qué significa; solo lo usa para
  buscar la regla que aplica a ese pedazo.
- `children` vacío = **hoja** = "este pedazo no se corta más" = es una pieza final.

### Rule — "la instrucción"

Una regla es una función:

```ts
(shape, contexto) => Shape[]   // recibe un pedazo, devuelve los pedazos resultantes
```

Devuelve `[]` cuando "aquí no aplica" (el pedazo se queda como está, sin cortar).

### derive — "el motor"

```ts
derive({ root, rules, seed })
```

- `root` = el Shape inicial (tu terreno).
- `rules` = el diccionario de reglas: `{ 'Floor': (s, ctx) => [...], 'Wall': ... }`.
- `seed` = un número. Mismo seed → mismo resultado (más sobre esto después).

El motor arranca con el `root`, aplica su regla, a cada hijo le aplica su regla, y así
hasta que ya no haya reglas. Te devuelve el **árbol completo**.

---

## 3. Los combinadores (las herramientas de cortar)

Escribir reglas a mano con `slice()` sería un dolor. Por eso hay *combinadores*:
funciones que YA hacen el corte y tú solo les dices cómo. Son 6:

### split — "partir en tiras"

Parte una caja por un eje en pedazos.

```ts
split('u', [
  { abs: 2, symbol: 'Wall' },   // 2 metros de pared
  { rel: 1, symbol: 'Window' }, // lo que quede... de ventana
])
```

- `abs` = tamaño fijo en metros.
- `rel` = fracción de lo que quede (0.5 = la mitad, 1 = todo lo que sobra).

### repeat — "repetir en fila"

Repite un pedazo N veces a lo largo de un eje.

```ts
repeat('u', { size: 1, gap: 0.2 }, 'Window')  // ventanas de 1m cada 1.2m
```

### choose — "tirar un dado"

Elige UNA de varias opciones al azar (con pesos).

```ts
choose([
  { weight: 7, rule: split('u', [...]) },   // 7 de cada 8 veces
  { weight: 1, rule: terminal },            // 1 de cada 8 veces no corto nada
])
```

El "dado" usa la semilla → es reproducible.

### when — "si pasa esto..."

Solo aplica la regla si se cumple una condición.

```ts
when((shape) => shape.attrs.floor === 0, ...)  // solo en planta baja
```

### terminal — "aquí me detengo"

Marca un pedazo como final, sin hijos.

```ts
terminal(shape)
```

### extrude — "levantar la caja" (2.5D)

Convierte un plano (w = 0) en un volumen con altura.

```ts
extrude(9, { symbol: 'Mass' })  // el footprint sube 9 metros y se llama 'Mass'
```

---

## 4. Ejemplo real, paso a paso: una casa

Esta es la gramática de una casa de UNA planta con puerta y ventanas — vive dentro de
la recipe `singleFloorSmallHouse.ts` (ver sección 7). Es un caso perfecto para ver
cómo se encadenan las piezas.

**El terreno (root):** un footprint 2D del lote.

```ts
const root = {
  id: 'root',
  symbol: 'Building',
  scope: scopeFromFootprint(lote),  // caja con u, v = tamaño del lote, w = 0
  attrs: { area: 119 },
  children: [],
  path: [],
}
```

**Regla 1 — `Building`:** "levanta el footprint 3 metros (1 piso) y cuelga el muro frontal".

```ts
Building: (shape) => {
  const width = shape.scope.size('u')
  const mass = { ...shape, symbol: 'Mass', scope: scopeWithHeight(shape.scope, 3) }
  const facade = { ...shape, symbol: 'Facade', scope: scopeFromSize(width, 0, 3) }
  return [mass, facade]
}
```

Después de esto el árbol es: `Building` → hijos `Mass` (caja de 3m de alto) y
`Facade` (el muro frontal, un plano u×w).

**Regla 2 — `Mass`:** "un solo piso a todo el footprint".

```ts
Mass: (shape) => [
  {
    ...shape,
    symbol: 'Floor',
    scope: shape.scope.slice('w', 0, 3),  // un piso de 3m
    attrs: { floor: 0 },
    children: [],
  },
]
```

El árbol ahora es: `Building` → `Mass` → `Floor`(piso 0).

**Regla 3 — `Facade`:** "parte el muro en columnas: muro | puerta | ventana(s) | muro".

```ts
Facade: (shape, ctx) => {
  const W = shape.scope.size('u')
  let n = ctx.rng.next() < 0.5 ? 1 : 2          // 1 o 2 ventanas
  const content = 0.9 + n * 1.2                  // puerta + ventanas
  const margin = (W - content) / 2
  return split('u', [
    { abs: margin, symbol: 'Wall' },
    { abs: 0.9, symbol: 'DoorCol' },
    ...Array.from({ length: n }, () => ({ abs: 1.2, symbol: 'WindowCol' })),
    { abs: margin, symbol: 'Wall' },
  ])(shape, ctx)
}
```

Cada columna sigue partiéndose en vertical: `DoorCol` → `Door` abajo + `Wall` arriba;
`WindowCol` → `Wall` (sillín) + `Window` + `Wall` (dintel).

**Resultado final del árbol:**

```
Building
├── Mass (volumen de 3m)
│   └── Floor (piso 0, base 0, alto 3)
└── Facade (muro frontal u×w)
    ├── Wall (margen izquierdo)
    ├── DoorCol
    │   ├── Door   (base 0, alto 2.2)      ← el materializer la convierte en hueco
    │   └── Wall   (arriba)
    ├── WindowCol
    │   ├── Wall   (sillín 1.0)
    │   ├── Window (alto 1.2)              ← hueco de ventana
    │   └── Wall   (dintel)
    └── Wall (margen derecho)
```

Luego el **materializer** (`materializeSingleFloorHouse`) recorre el árbol, agarra las
hojas `Floor` (volumen) y `Door`/`Window` (huecos de fachada) y calcula para cada una
su polígono/rect en el mundo.

> **La regla de oro:** el motor decide CÓMO cortar; el materializer decide CÓMO dibujar.

---

## 5. ¿Por qué el resultado es siempre el mismo? (la semilla)

Todo el azar (choose, rng) usa una **semilla** (`seed`). Mismo seed + misma grammar =
mismo árbol. Siembra:

```ts
derive({ root, rules, seed: hashString(footprintId) })
```

- El motor reparte la semilla a cada hijo del árbol de forma ordenada (`fork`).
- Por eso un mismo lote SIEMPRE produce la misma casa, y un lote distinto produce
  otra distinta. Esas son exactamente las propiedades que queremos en una ciudad.

---

## 6. ¿Y dónde vive cada cosa? (mapa mental del código)

```
src/services/shapeGrammar/     ← EL CORE (no sabe nada de la ciudad ni de three)
  types.ts       las definiciones (Shape, Scope, Rect...)
  scope.ts       la caja y sus operaciones (slice, extrude)
  engine.ts      el motor (derive) + tipos de Rule/Rules
  combinators.ts split, repeat, choose, when, terminal, extrude
  rng.ts         la semilla determinista
  index.ts       la puerta de entrada pública

src/services/recipes/           ← LAS GRAMÁTICAS CONCRETAS (usan el core)
  types.ts            el contrato Recipe (id + params + derive + materialize)
  singleFloorSmallHouse.ts  la casita de 1 piso con puerta y ventanas
  registry.ts         el catálogo de recipes (getRecipe / defaultRecipe)

src/services/city/              ← ORQUESTACIÓN (usan las recipes)
  functionalZoneAdapter.ts  materializer de "lote → footprint"
  massingArchitect.ts        escucha footprint:created, pide una recipe al registry

src/services/boxel/assets/       ← EL DETALLE DEL VOXEL (assets de Blender)
  door.ts / window.ts        reglas generativas (width,height celdas) → Stamp
  registry.ts                getAsset(kind) — el voxelizer los consulta por kind

src/game/components/city/         ← RENDERER VOXEL (consume recipes + assets)
  massingVoxelizer.ts         { floors, facade } (metros) → Field boxel (celdas)
  MassingLayer.tsx            un solo Field con todas las casas + <BoxelMesh>
```

El core nunca importa de la ciudad. La ciudad importa del core. Eso es a propósito:
el core es reutilizable para cualquier cosa (casas, torres, fábricas...).

---

## 7. Las "Recipes" (ya implementadas)

Una gramática suelta en el código obliga a copiar y pegar para reusarla. La solución
es una **Recipe**: empacar gramática + materializer + parámetros en una sola pieza
autocontenida y testeable. El catálogo vive en `src/services/recipes/`:

```
recipes/
    types.ts            // el contrato Recipe
    singleFloorSmallHouse.ts  // la primera recipe: la casita de 1 piso
    registry.ts         // el catálogo de recipes disponibles
```

### Qué es una Recipe

Una Recipe es el **contrato completo de un edificio**: cómo se deriva (gramática) +
cómo se convierte en datos útiles (materializer) + qué parámetros expone (la
"manija" que alguien más puede girar). Así es la interfaz real:

```ts
interface Recipe<Params, Out> {
  id: string                // 'single-floor-small-house'
  params: Params            // lo que el usuario puede configurar
  rootSymbol: string        // símbolo que espera el root (ej. 'Building')
  derive(root: Shape, seed: number): Shape        // corre la gramática
  materialize(tree: Shape, footprint: Point2D[]): Out  // árbol → datos semánticos
}
```

### Ejemplo real: la casita (singleFloorSmallHouse)

Es la primera recipe del catálogo: UNA planta, una puerta y 1-2 ventanas al lado de
la puerta. Sus parámetros:

```ts
const params = {
  floorHeight: 3.0,   // 15 celdas de alto a 20 cm/celda
  doorWidth: 1.4, doorHeight: 2.2,   // 7×11 celdas
  windowWidth: 1.2, windowHeight: 1.2, windowSill: 1.0,   // 6×6, sillín 5 celdas
  minWindows: 1, maxWindows: 2,
}
```

Los params son **múltiplos exactos de 0.2 m** (la resolución del boxel) a propósito:
así cada hueco cae en un número entero de celdas y los voxel assets se estampan sin
redondeos que dejen restos.

Y su salida semántica (lo que un renderer dibujará):

```ts
interface HouseRecipeOutput {
  floors: RecipeFloor[]   // el volumen (1 piso → cubre el 100% del footprint)
  facade: HouseFacade     // muro frontal: door (1) + windows (1-2)
}
```

### Cómo se usa desde la ciudad

El `MassingArchitect` ya no sabe de reglas: pide la recipe al catálogo, le pasa el
root + la semilla y materializa el resultado.

```ts
const recipe = getRecipe('single-floor-small-house')
const root = { id: 'root', symbol: recipe.rootSymbol, scope, attrs: { area }, children: [], path: [] }
const tree = recipe.derive(root, hashString(footprintId))
const out = recipe.materialize(tree, footprint.polygon)
// → { floors, facade }  → cityBlackboard.massings
```

### ¿Y el detalle? Los voxel assets

La salida de la recipe es **semántica** (metros): "hay una puerta de 1.4×2.2 en la
fachada". El detalle NO vive ahí — viviría a lo bruto como "un rectángulo de un solo
color", cuadrado y sin gracia. El detalle vive en los **voxel assets**
(`services/boxel/assets/`): los "assets de Blender" del voxel.

Un asset es una **regla generativa** que recibe el tamaño del hueco en celdas y
devuelve una retícula celda a celda con sus materiales:

```ts
// assets/door.ts — la puerta 7×11: umbral piedra + marco + panel + manija
const stamp = getAsset('door')({ width: 7, height: 11 })
// cells[fila][col] → MaterialId  (fila 0 = la base de la puerta)
```

Así la separación queda en tres capas, no dos:

1. **Grammar** decide cómo cortar (shapeGrammar).
2. **Materializer** (dentro de la recipe) decide QUÉ hay, DÓNDE y CUÁNTO grande — en
   metros, sin saber que existen los boxels.
3. **Voxel asset** decide CÓMO SE VE el detalle — marcos, manijas, repisas — en celdas.

El voxelizer (`massingVoxelizer.ts`) solo estampa: convierte la posición del hueco a
celdas, le pide el asset a `getAsset(kind)` y copia la retícula sobre la cara de la
pared. Agregar un elemento nuevo (baranda, cornisa) es `registerAsset(kind, gen)` +
que la recipe emita su `kind` — sin tocar ni el voxelizer ni la recipe de fondo.

**Por qué esto es potente:**

1. **Reusabilidad real.** Añadir `officeTower.ts`, `warehouse.ts` es crear otro archivo
   con su gramática + materializer + params y `registerRecipe()` en el registry. Nadie
   más necesita conocerlos por dentro.

2. **Parámetros sin tocar reglas.** `params` es lo único que ve el usuario final (o un
   slider en un editor): "altura entre 8 y 40", "ventanas estilo A o B". El que usa la
   recipe no necesita entender `split` ni `when`.

3. **Composición.** Una recipe de "manzana urbana" puede invocar varias recipes de
   edificios distintos: en una de sus reglas hace un `derive` anidado — un root que
   en sus hojas dispara otra derivación con otra Recipe. Es el patrón que usa
   CityEngine para mezclar tipologías en una misma cuadra.

```
'Block' (recipe: manzana)
  └── derive interno, por cada lote:
      ├── singleFloorSmallHouse.derive(...)   → casita
      ├── officeTower.derive(...)             → torre
      └── warehouse.derive(...)               → bodega
```

### Cómo añadir una recipe nueva

1. Crear `recipes/tuTipologia.ts` con: `params`, la gramática (rules), el
   `materialize`, y exportarla como `Recipe`.
2. Registrarla en `registry.ts` con `registerRecipe(...)`.
3. (Opcional) Si quieres que el `MassingArchitect` la elija por bloque/lote, cambiar
   `RECIPE_ID` por la lógica de selección deseada.

Lo que NO cambia: el core de `shapeGrammar` no se toca. Las recipes son solo una capa
de empaque encima.

---

## Resumen en 5 frases

1. Un **Scope** es una caja con tamaño y posición.
2. Una **Rule** corta una caja en pedazos; **derive** encadena todas las reglas.
3. Los **combinadores** (`split`, `repeat`, `choose`, `when`, `terminal`, `extrude`)
   son atajos para cortar sin hacer matemática a mano.
4. **Mismo seed → mismo resultado**, siempre.
5. La **gramática decide cómo cortar**; el **materializer decide qué/dónde/cuánto**;
   el **voxel asset decide cómo se ve** el detalle en celdas. Y una **Recipe** empaqueta
   gramática + materializer + parámetros para reusar edificios enteros sin copiar
   código — ya hay una en `recipes/singleFloorSmallHouse.ts`.
