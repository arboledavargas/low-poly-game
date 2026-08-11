// services/city/bootstrap.ts
// Arranque único de la "casa": se instancian los consumers (StreetArchitect,
// CrossingArchitect, BlockArchitect, SidewalkArchitect y HousingArchitect, que se
// suscriben al bus) y se dispara el provider (OsmArchitect). La UI decide cuándo
// llamar a bootstrapCity(); el estado vive en el blackboard (cityBlackboard.status).

import { OsmArchitect } from './osmArchitect.ts'
import { StreetArchitect } from './streetArchitect.ts'
import { CrossingArchitect } from './crossingArchitect.ts'
import { BlockArchitect } from './blockArchitect.ts'
import { SidewalkArchitect } from './sidewalkArchitect.ts'
import { HousingArchitect } from './housingArchitect.ts'
import { FunctionalZonesArchitect } from './functionalZonesArchitect.ts'
import { MassingArchitect } from './massingArchitect.ts'

// Idempotente: en dev React StrictMode monta/desmonta dos veces el efecto.
let bootstrapped = false

export function bootstrapCity(): void {
  if (bootstrapped) return
  bootstrapped = true
  new StreetArchitect()                  // consumer: escucha graph:updated
  new CrossingArchitect()                // consumer: escucha streets:generated
  new BlockArchitect()                   // consumer: escucha graph:updated
  new SidewalkArchitect()                // consumer: escucha block:generated
  new HousingArchitect()                 // consumer: escucha block:sidewalked
  new FunctionalZonesArchitect()         // consumer: escucha block:parceled
  new MassingArchitect()                 // consumer: escucha footprint:created
  void new OsmArchitect().run()          // provider: extrae el grafo y emite graph:updated
}