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

// Las empresas que tienen documentos cargados. Si cambia una ficha, volver a correr `pnpm --filter api cargar`.
export const instrumentos: Instrumento[] = [
  {
    ticker: 'YPF', nombre: 'YPF', clase: 'accion', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Petrolera integrada argentina, controlada por el Estado nacional. Produce petróleo y gas, con foco en el shale de Vaca Muerta, refina y vende naftas y gasoil en su red de estaciones de servicio. Depende del precio internacional del crudo, de los precios locales de los combustibles y de la inversión en infraestructura para exportar.',
    iol: { simbolo: 'YPFD', mercado: 'BCBA' },
  },
  {
    ticker: 'PAM', nombre: 'Pampa Energía', clase: 'accion', rubros: ['energía', 'petróleo y gas'],
    ficha: 'Empresa argentina de energía. Genera electricidad con centrales térmicas, hidroeléctricas y parques eólicos, produce gas y petróleo y tiene un negocio petroquímico. También participa en el transporte de gas y de electricidad. Depende de la demanda eléctrica, de las reglas del mercado eléctrico y del precio del gas.',
    iol: { simbolo: 'PAMP', mercado: 'BCBA' },
  },
  {
    ticker: 'TGS', nombre: 'Transportadora de Gas del Sur', clase: 'accion', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Transporta gas natural por gasoductos en el sur y centro de Argentina, un servicio con tarifas reguladas. Además produce y vende líquidos del gas, como propano, butano y etano, y presta servicios de captación y tratamiento de gas en Vaca Muerta. Depende de las tarifas, del volumen de gas y del precio internacional de los líquidos.',
    iol: { simbolo: 'TGSU2', mercado: 'BCBA' },
  },
  {
    ticker: 'GGAL', nombre: 'Grupo Financiero Galicia', clase: 'accion', rubros: ['finanzas'],
    ficha: 'Grupo financiero argentino, dueño de Banco Galicia, Naranja X, una aseguradora y una administradora de fondos comunes. Da préstamos, tarjetas, depósitos y seguros a personas y empresas. Depende de la demanda de crédito, de las tasas de interés, de la morosidad y de la regulación del Banco Central.',
    iol: { simbolo: 'GGAL', mercado: 'BCBA' },
  },
  {
    ticker: 'BMA', nombre: 'Banco Macro', clase: 'accion', rubros: ['finanzas'],
    ficha: 'Banco privado argentino con fuerte presencia en las provincias. Da préstamos personales y a empresas, tarjetas, depósitos y cuentas sueldo, y es agente financiero de algunos gobiernos provinciales. Depende de la demanda de crédito, de las tasas de interés, de la morosidad y del rendimiento de los títulos públicos que tiene.',
    iol: { simbolo: 'BMA', mercado: 'BCBA' },
  },
  {
    ticker: 'BBAR', nombre: 'Banco BBVA Argentina', clase: 'accion', rubros: ['finanzas'],
    ficha: 'Banco argentino controlado por el grupo español BBVA. Da préstamos, tarjetas, depósitos y servicios de inversión a personas, pymes y grandes empresas, con mucho uso de canales digitales. Depende de la demanda de crédito, de las tasas de interés, de la morosidad y de la regulación del Banco Central.',
    iol: { simbolo: 'BBAR', mercado: 'BCBA' },
  },
  {
    ticker: 'SUPV', nombre: 'Grupo Supervielle', clase: 'accion', rubros: ['finanzas'],
    ficha: 'Grupo financiero argentino, dueño de Banco Supervielle y del bróker IOL invertironline. Da préstamos, depósitos, seguros y servicios de inversión a personas, jubilados, pymes y empresas. Depende de la demanda de crédito, de las tasas de interés, de la morosidad y de la regulación del Banco Central.',
    iol: { simbolo: 'SUPV', mercado: 'BCBA' },
  },
  {
    ticker: 'CRESY', nombre: 'Cresud', clase: 'accion', rubros: ['agro', 'inmobiliario'],
    ficha: 'Empresa agropecuaria argentina. Produce granos, caña de azúcar y ganado, y compra, desarrolla y vende campos en la región. También controla IRSA, dueña de centros comerciales, oficinas y hoteles. Depende del precio de los granos, del clima, de las retenciones y del valor de la tierra y los inmuebles.',
    iol: { simbolo: 'CRES', mercado: 'BCBA' },
  },
  {
    ticker: 'LOMA', nombre: 'Loma Negra', clase: 'accion', rubros: ['industria'],
    ficha: 'Productora argentina de cemento. Vende cemento, hormigón, cal y agregados para la construcción de viviendas y obras de infraestructura, y tiene una operación ferroviaria de cargas. Depende de la actividad de la construcción, de la obra pública y del costo de la energía.',
    iol: { simbolo: 'LOMA', mercado: 'BCBA' },
  },
  {
    ticker: 'NVDA', nombre: 'NVIDIA', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Empresa de Estados Unidos que diseña chips y sistemas para inteligencia artificial, centros de datos, videojuegos y autos. Vende sobre todo a proveedores de nube y a empresas que entrenan y usan modelos de IA. Depende de la inversión en centros de datos, de la fabricación en terceros y de las restricciones a la exportación.',
    iol: { simbolo: 'NVDA', mercado: 'BCBA' },
  },
]

export const buscarInstrumento = (ticker: string) =>
  instrumentos.find((i) => i.ticker === ticker.trim().toUpperCase())

/** Deja afuera las licitaciones cerradas */
export function vigentes(): Instrumento[] {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })
  return instrumentos.filter((i) => !i.cierre || i.cierre >= hoy)
}
