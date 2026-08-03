FASE 0: Generación de Calle y Modificación del Terreno (LA NUEVA FASE)
├─ Input: 
│  ├─ Terreno virgen (DEM / Heightmap de la montaña)
│  ─ Trazado de la calle (una curva o línea central + ancho de vía)
─ Proceso:
│  ├─ "Talla" la montaña a lo largo del trazado para crear la superficie de la calle.
│  ├─ Calcula la geometría 3D de la calle (el asfalto).
│  └─ Identifica las "franjas de terreno" adyacentes a la calle (los cortes/rellenos).
└─ Output:
   ├─ StreetMesh: La malla 3D de la calle.
   └─ BuildableStrips: Los polígonos 3D "crudos" adyacentes a la calle (donde irán los lotes).
      │
      ─→ FASE 1: Subdivisión de Lotes (La que ya definimos)
         ├─ Input: BuildableStrips (las franjas adyacentes a la calle).
         ├─ Proceso: Divide la franja en lotes individuales (Perímetro y Extrusión).
         └─ Output: Lotes 2D/3D individuales.
            │
            ─→ FASE 2: Asentamiento Topográfico (La que simplificamos)
               ├─ Input: Lote individual + Cota de la calle adyacente.
               ├─ Proceso: Calcula la plataforma nivelada de la casa.
               └─ Output: { platform: Polygon3D }
                  │
                  ─→ FASE 3: Huellas de Edificación
                  ─→ FASE 4: Andenes y Conexiones

¿Por qué esto es BRUTAL?

Las cotas se calculan solas: Si la Fase 0 talla la calle a una elevación Z=100, la Fase 2 (Asentamiento) ya sabe que la calle está en Z=100. Si el lote está "cuesta arriba", su plataforma será Z=102 (relleno). Si está "cuesta abajo", será Z=98 (corte). ¡No hay que adivinar nada!
Geometría realista: Los lotes en ladera no son rectángulos perfectos en un plano 2D. Son polígonos que siguen la curva de la calle y la pendiente de la montaña.
Andenes perfectos: La Fase 4 (Andenes) solo tiene que conectar la plataforma de la casa (Z=102) con el borde de la calle (Z=100). La diferencia es exactamente 2 metros, lo que genera automáticamente una escalera o rampa.

Ejemplo de Flujo de Datos

Fase 0 (Road Carver):
Recibe la montaña y dice: "Voy a tallar una calle de 6m de ancho subiendo con 10% de pendiente".
Genera la calle y devuelve dos franjas: una "cuesta arriba" (que será un corte en la montaña) y una "cuesta abajo" (que será un relleno o un precipicio).
Fase 1 (Lotes):
Toma la franja "cuesta arriba" y la divide en 10 lotes usando el algoritmo de Perímetro y Extrusión que definimos.
Fase 2 (Asentamiento):
Toma el Lote #5. Ve que la calle está a Z=100. Ve que el terreno natural del lote sube hasta Z=105.
Decide: "Voy a hacer un corte de 2 metros para dejar la plataforma de la casa en Z=102".
Devuelve: { platform: [{x,y,z:102}, ...] }.
Fase 4 (Andenes):
Ve la plataforma en Z=102 y la calle en Z=100.
Genera una escalera de 2 metros de altura que conecta la puerta de la casa con la calle.

```js
interface RoadCarverParams {
  terrain: Heightmap;         // El DEM de la montaña virgen
  streetPath: Path2D;         // La línea central de la calle (curva)
  streetWidth: number;        // Ancho de la vía (ej. 6 metros)
  streetSlope: number;        // Pendiente máxima de la calle (ej. 12% para que los carros suban)
  cutAngle: number;           // Ángulo del talud de corte (qué tan vertical es el corte en la montaña, ej. 60°)
  fillAngle: number;          // Ángulo del talud de relleno (ej. 45°)
}

interface RoadCarverOutput {
  streetMesh: Mesh3D;         // La malla 3D de la calle (el asfalto)
  buildableStrips: Strip3D[]; // Las franjas de terreno adyacentes (los "lotes crudos")
}

interface Strip3D {
  polygon: Polygon3D;         // La forma de la franja (ej. un rectángulo inclinado)
  side: 'uphill' | 'downhill'; // Si está cuesta arriba o cuesta abajo de la calle
  streetEdgeElevation: number; // La elevación exacta donde la franja toca la calle
}
```
