### Definiciones fundamentales

## Parcelación
Polígono cerrado simple (sin autointersecciones) definido por una secuencia ordenada de puntos [{x,y}, ...]. Representa el terreno donde se ubicará el bloque de casas.

## Bloque de casas

## api
 ```js
/**
 * Genera subdivisiones (lotes) dentro de una parcela.
 * 
 * @param {Array<{x: number, y: number}>} parcelPolygon - Polígono cerrado del área neta construible.
 * @param {Object} options - Configuración de la generación.
 * @returns {Object} { lots: Array<Polygon>, metadata: { realCoverage, actualCount, avgArea } }
 */
function generateHousingBlock(parcelPolygon, options)
 console.log("Hello, MDflow!");
 ```

 ## options

| Parámetro | Tipo | Default | Descripción |
| :--- | :--- | :--- | :--- |
| `count` | `number` | **Requerido** | Número total de casas/lotes a generar en la manzana. |
| `gap` | `number` | `0` | Separación lateral entre casas. `0` = paredes medianeras (zona densa). `>0` = separación (zona rural/El Poblado). |
| `margin` | `number` | `0` | Retiro frontal obligatorio desde la línea de propiedad (la calle) hasta la fachada de la casa. |
| `widthVariance` | `number` | `0.2` | Varianza en el ancho de los lotes (0.0 a 1.0). `0.0` = anchos idénticos. `0.3` = variación realista y orgánica. |
| `depthVariance` | `number` | `0.1` | Varianza en la profundidad de los lotes (0.0 a 1.0). |
| `internalLayout` | `string` | `'backyards'` | Resolución del centro de la manzana: `'solid'` (lleno), `'backyards'` (patios traseros), `'courtyard'` (patio central). |
| `streetEdges` | `number[]` \| `'auto'`| `'auto'` | Índices de los vértices del polígono que dan a la calle. `'auto'` asume que todo el perímetro es calle. |
| `cornerHandling` | `string` | `'wrap'` | Tratamiento de esquinas: `'wrap'` (lote en L abrazando la esquina), `'chamfer'` (chaflán), `'split'` (divide la esquina en dos lotes). |
| `orientation` | `number` \| `'auto'` | `'auto'` | Ángulo en grados. `'auto'` alinea con el eje principal. Útil para rotar la extrusión en pendientes. |
| `shape` | `string` | `'rectangle'`| Forma base de los lotes: `'rectangle'` o `'trapezoid'` (útil para adaptar los lotes a la pendiente de la colina). |
| `seed` | `number` | `null` | Semilla para la varianza y pseudoaleatoriedad (garantiza reproducibilidad). |


## tecnical solution (Perímetro y Extrusión)

Paso 1: Identificación de Frentes (Las Calles)

El algoritmo analiza el parcelPolygon. ¿Qué bordes dan a la calle?
Heurística automática: Asume que todos los bordes exteriores son calles.
Control manual: El usuario puede pasar un array de índices de los vértices que forman el frente de la calle (útil si la manzana colinda con otro bloque por un lado).
Paso 2: Subdivisión 1D con Varianza (El problema de los anchos variables)

En lugar de dividir el frente en partes iguales, tomamos la línea del frente y la dividimos en count segmentos.
La magia de la varianza: Introducimos un parámetro de "ruido" o varianza. En lugar de que todos los lotes midan 4.00m de ancho, el algoritmo usa una distribución pseudoaleatoria (con la seed) para generar anchos variables: 3.5m, 4.2m, 5.0m, 3.8m.
Esto rompe la rigidez geométrica y crea esa fachada orgánica y realista

Paso 3: Extrusión hacia el Centro (Resolviendo el gap = 0)

Desde cada segmento de ancho variable, el algoritmo "extruye" un rectángulo hacia el interior de la manzana.
Si gap = 0 (Zona urbana densa): Los rectángulos se pegan unos a otros lateralmente. No hay espacio entre ellos. Se generan paredes medianeras perfectas.
Si gap > 0 (El Poblado / Rural): Los rectángulos se separan, dejando pasillos laterales.
Paso 4: Resolución del Centro (El interior de la manzana)

¿Qué pasa cuando las extrusiones de los 4 lados de la manzana se encuentran en el medio? Aquí es donde definimos la tipología del centro:
Modo 'solid' (Manzana llena / Casas adosadas): Las casas se extruyen hasta chocar con las casas del lado opuesto. No hay patio central. (Típico de casas en hilera o townhouses).
Modo 'backyards' (Patios traseros): Las casas se extruyen, por ejemplo, un 80% del ancho de la manzana, dejando un 20% de vacío en el centro. Ese vacío central se divide y se asigna como "patio trasero" de las casas. (¡Súper típico en Medellín!).
Modo 'courtyard' (Corralón / Patio central): Las casas se extruyen menos y dejan un gran patio central compartido

Paso 5: Resolución de Esquinas

Cuando dos frentes de calle se encuentran en una esquina (a 90° u otro ángulo), el algoritmo debe decidir qué pasa con el lote de la esquina. Puede generar un lote en forma de "L" que abrace la esquina, o hacer un chaflán

## advanced parameters 

| Parámetro | Tipo | Default | Descripción |
| :--- | :--- | :--- | :--- |
| `anchors` | `Polygon[]` | `[]` | Array de polígonos predefinidos (Macro-lotes como parqueaderos, parques, supermercados). Se restan del polígono principal *antes* de generar las casas. Las casas se generarán en el espacio residual y podrán dar fachada a estos anclas. |
| `mergeRatio` | `number` | `0.0` | (Solo si `anchors` está vacío). Porcentaje de lotes del perímetro (0.0 a 0.5) que se fusionarán automáticamente para crear un Macro-lote comercial/parqueadero continuo. Ej: `0.25` fusionará 1/4 de los lotes en un solo lote grande. |
| `mergeLocation` | `string` | `'corner'` | Dónde ubicar el Macro-lote si se genera automáticamente: `'corner'` (en una esquina), `'center-edge'` (al centro de una cara), `'random'`. |

## Advanced features tecnical solution 

Fase 1: Sustracción de Macro-lotes (Los "Anclas")

Antes de generar las casas, el algoritmo identifica las zonas que ya están ocupadas por "lotes especiales" (parqueaderos, plazas, comercios grandes).
Cómo se define: El usuario (tú, en el juego) puede pasar un array de polígonos predefinidos (anchors). Por ejemplo: "Aquí está el polígono del parqueadero".
La magia geométrica: El algoritmo hace una resta booleana: Polígono de la Cuadra MENOS Anclas = Polígono Residual.

Fase 2: Perímetro y Extrusión sobre el Residual

Ahora, el algoritmo de "Perímetro y Extrusión" se ejecuta solo sobre el Polígono Residual.
El resultado brillante: Si el parqueadero estaba en el centro de la cuadra, el Polígono Residual tendrá un "agujero" en el medio. El algoritmo de perímetro es lo suficientemente inteligente para extruir casas desde el borde exterior (la calle) Y desde el borde interior (el borde del parqueadero).
Realismo urbano: Esto genera exactamente lo que ves en Medellín: casas que dan su fachada principal a la calle, y whose "patio trasero" o fachada secundaria da directamente a la pared del parqueadero o supermercado

¿Qué pasa si no quiero definir el parqueadero manualmente? (Modo Automático)
A veces, en un juego procedural, no quieres dibujar el polígono del parqueadero a mano. Quieres que la librería diga: "Ok, el 30% de esta cuadra será un macro-lote comercial".
Para esto, añadimos un parámetro de Fusión de Lotes (Merge) en el algoritmo de perímetro:
El algoritmo genera el perímetro normal con count casas.
Antes de extruir, mira el parámetro mergeRatio (ej. 0.3).
Toma el 30% de los lotes del perímetro (por ejemplo, los 3 lotes de la esquina o los del centro de una cara) y los fusiona en un solo "Macro-lote".
Ese Macro-lote se extruye hacia adentro con una profundidad diferente (usualmente más profunda, ocupando todo el ancho de la cuadra)

```js
const casasYSuper = generateHousingBlock(cuadraPoligon, {
  count: 20,
  gap: 0,
  widthVariance: 0.15,
  mergeRatio: 0.2, // El 20% de los lotes se harán gigantes
  mergeLocation: 'corner' // Ese gran lote será en la esquina (típico supermercado de barrio)
});
// Resultado: 16 casas normales + 1 lote gigante en la esquina (el súper/parqueadero).
```
```js
// Ya tienes el polígono del parqueadero de tu nivel
const parkingLotPolygon = [{x:10, y:10}, {x:30, y:10}, ...]; 

const casas = generateHousingBlock(cuadraPoligon, {
  count: 15, // Solo queremos 15 casas, porque el resto es el parqueadero
  gap: 0,
  widthVariance: 0.2,
  anchors: [parkingLotPolygon] // ¡Clave! Le decimos que respete esta zona
});
// Resultado: 15 casas orgánicas rodeando el parqueadero.
```
