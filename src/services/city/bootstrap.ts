// services/city/bootstrap.ts
// Arranque único de la "casa": se instancian los consumers (StreetArchitect,
// BlockArchitect y HousingArchitect, que se suscriben al bus) y se dispara el
// provider (OsmArchitect). La UI decide cuándo llamar a bootstrapCity(); el estado
// vive en el blackboard (cityBlackboard.status).

import { OsmArchitect } from './osmArchitect.ts'
import { StreetArchitect } from './streetArchitect.ts'
import { BlockArchitect } from './blockArchitect.ts'
import { HousingArchitect } from './housingArchitect.ts'

// Idempotente: en dev React StrictMode monta/desmonta dos veces el efecto.
let bootstrapped = false

export function bootstrapCity(): void {
  if (bootstrapped) return
  bootstrapped = true
  new HousingArchitect() // consumer: escucha block:generated
  new StreetArchitect()  // consumer: escucha graph:updated
  new BlockArchitect()   // consumer: escucha graph:updated
  void new OsmArchitect().run() // provider: extrae el grafo y emite graph:updated
}