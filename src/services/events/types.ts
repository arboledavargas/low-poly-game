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

// Un bloque quedó "asereado" (SidewalkArchitect sustrajo la franja de acera y publicó
// el bloque neto). HousingArchitect lo consume en lugar de block:generated: lotifica
// sobre la superficie construible real, no sobre el polígono bruto de la cuadra.
export interface BlockSidewalkedEvent {
  blockId: string // mismo key del bloque fuente
  buildableArea: number // hint: área neta en m² tras la acera (para estimar `count`)
}

// Un grafo de calles terminó de escribirse en el blackboard (producido por
// OsmArchitect, el proveedor). El grafo ENTERO vive en `cityBlackboard.rawGraph`; el
// evento solo anuncia el hecho y unas métricas de hint.
export interface GraphUpdatedEvent {
  nodeCount: number // hint: nodos del grafo (para logs/UI)
  edgeCount: number // hint: aristas del grafo (para logs/UI)
}

// Las calles geometrizadas terminaron de escribirse (producido por StreetArchitect).
// De momento nadie escucha esto: es la señal que consumirá el generador de calles 3D.
export interface StreetsGeneratedEvent {
  streetCount: number // hint: nº de polígonos de calle publicados
}

// Un cruce de calles quedó derivado y publicado (producido por CrossingArchitect).
// CrossingPainter lo consumirá por entidad: empalme de intersección, pasos de cebra.
export interface CrossingGeneratedEvent {
  crossingId: string // key global del cruce (ej. "c:4321")
}

// Contrato del mapa de eventos del bus. Type alias (no interface): las llaves
// literales obtienen implicit index signature y satisfacen el constraint de mitt
// `Emitter<Events extends Record<EventType, unknown>>`. El '*' (wildcard) sigue
// disponible como en mitt.
export type CityEvents = {
  'graph:updated': GraphUpdatedEvent
  'streets:generated': StreetsGeneratedEvent
  'crossing:generated': CrossingGeneratedEvent
  'block:generated': BlockGeneratedEvent
  'block:sidewalked': BlockSidewalkedEvent
  'block:parceled': BlockParceledEvent
}