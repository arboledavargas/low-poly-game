// services/events/bus.ts
// Bus de eventos singleton de la ciudad. Liviano (mitt, ~200 B) y tipado con el
// mapa CityEvents. Los arquitectos solo conocen el bus: no se importan entre sí.

import mitt from 'mitt'
import type { CityEvents } from './types.ts'

export const cityBus = mitt<CityEvents>()