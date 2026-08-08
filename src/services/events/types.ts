// services/events/types.ts
// Contratos de los eventos de la ciudad. Estilo "lightweight": los eventos solo
// anuncian un hecho con un id (más un hint pequeño), la información completa vive
// en el blackboard (fuente de verdad). Un consumidor resuelve el payload con el id.

// Un bloque OSM terminó de extraerse (producido por OsmArchitect).
export interface BlockGeneratedEvent {
  blockId: string // key global del bloque (ej. "a0:12")
  area: number // hint: área útil en m² (para que el housing estime `count` sin geometría)
}

// Un bloque fue parcelado (lotificado) por HousingArchitect.
export interface BlockParceledEvent {
  blockId: string // mismo key del bloque fuente
  lotCount: number // hint: cuántos lotes quedaron (para UI/logs)
}

// Contrato del mapa de eventos del bus. Type alias (no interface): las llaves
// literales obtienen implicit index signature y satisfacen el constraint de mitt
// `Emitter<Events extends Record<EventType, unknown>>`. El '*' (wildcard) sigue
// disponible como en mitt.
export type CityEvents = {
  'block:generated': BlockGeneratedEvent
  'block:parceled': BlockParceledEvent
}