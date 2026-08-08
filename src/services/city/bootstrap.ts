// services/city/bootstrap.ts
// Arranqué único de la "casa": se instancia el consumer (HousingArchitect, se
// suscribe al bus) y se dispara el producer (OsmArchitect). La UI decide cuándo
// llamar a bootstrapCity(); el estado vive en el blackboard (cityBlackboard.status).

import { OsmArchitect } from './osmArchitect.ts'
import { HousingArchitect } from './housingArchitect.ts'

// Idempotente: en dev React StrictMode monta/desmonta dos veces el efecto.
let bootstrapped = false

export function bootstrapCity(): void {
  if (bootstrapped) return
  bootstrapped = true
  new HousingArchitect() // consumer: escucha block:generated
  void new OsmArchitect().run() // producer: extrae bloques y emite
}