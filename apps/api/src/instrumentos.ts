/** Lista cerrada: la IA la ve en las tools y elige de acá */
export const RUBROS = [
  'energía', 'petróleo y gas', 'minería', 'agro', 'tecnología', 'semiconductores', 'telecomunicaciones',
  'finanzas', 'salud', 'consumo', 'industria', 'automotriz', 'medios y publicidad', 'inmobiliario',
] as const
export const CLASES = ['accion', 'cedear', 'fondo', 'bono', 'licitacion'] as const

export type Instrumento = {
  /** El mismo que usa el dataset. En empresas, el de EE.UU. */
  ticker: string
  nombre: string
  clase: (typeof CLASES)[number]
  rubros: (typeof RUBROS)[number][]
  /** 3 a 5 líneas: qué hace, qué vende, a quién y de qué depende. Se vectoriza para buscar; nunca es prueba. */
  ficha: string
  /** Cómo se opera en IOL. Puede diferir del ticker (YPF es YPFD en BYMA). null: solo informativo */
  iol: { simbolo: string; mercado: 'BCBA' | 'NYSE' | 'NASDAQ' } | null
  /** Solo licitaciones: último día, AAAA-MM-DD */
  cierre?: string
}

// DATOS DE PRUEBA: todo ficticio. Reemplazar por la lista real.
// Las fichas están en inglés solo porque la búsqueda simulada compara palabras.
export const instrumentos: Instrumento[] = [
  {
    ticker: 'XVOL', nombre: 'Voltara Energy (ficticia)', clase: 'cedear', rubros: ['energía'],
    ficha: 'Generates electricity from nuclear, gas and solar plants. Sells power to homes, industries and data centers.',
    iol: { simbolo: 'XVOL', mercado: 'BCBA' },
  },
  {
    ticker: 'XNUB', nombre: 'Nubetek Cloud (ficticia)', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Cloud infrastructure provider. Rents computing capacity to companies that develop artificial intelligence.',
    iol: { simbolo: 'XNUB', mercado: 'BCBA' },
  },
  {
    ticker: 'XROC', nombre: 'Petrolera Roca Austral (ficticia)', clase: 'accion', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Oil and gas producer in Argentina, focused on shale. Sells crude to local refineries and exports.',
    iol: { simbolo: 'XROCD', mercado: 'BCBA' },
  },
  {
    ticker: 'XTIN', nombre: 'Tinta Global Media (ficticia)', clase: 'cedear', rubros: ['medios y publicidad'],
    ficha: 'Advertising agency group. Creates campaigns and content for consumer brands.',
    iol: { simbolo: 'XTIN', mercado: 'BCBA' },
  },
  {
    ticker: 'XFON', nombre: 'Fondo Energía Plus (ficticio)', clase: 'fondo', rubros: ['energía'],
    ficha: 'Mutual fund that invests in shares of energy companies, mainly electricity and gas.',
    iol: { simbolo: 'XFON', mercado: 'BCBA' },
  },
  {
    ticker: 'XLIC', nombre: 'Licitación ON Voltara 2029 (ficticia)', clase: 'licitacion', rubros: ['energía'],
    ficha: 'Primary offering of corporate bonds to finance new electricity generation plants.',
    iol: null,
    cierre: '2026-12-22',
  },
]

export const buscarInstrumento = (ticker: string) =>
  instrumentos.find((i) => i.ticker === ticker.trim().toUpperCase())

/** Deja afuera las licitaciones cerradas */
export function vigentes(): Instrumento[] {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })
  return instrumentos.filter((i) => !i.cierre || i.cierre >= hoy)
}
