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

// Solo se muestran las que tienen documentos en la base. Para habilitar otra: bajar sus documentos, cargarla y sumarla acá
const CARGADAS = new Set([
  'YPF', 'PAM', 'TGS', 'GGAL', 'BMA', 'BBAR', 'SUPV', 'CRESY', 'LOMA', 'NVDA',
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'AMD', 'TSLA', 'MELI', 'KO', 'V', 'LLY', 'VST', 'CEG', 'FCX',
])

// Si cambia una ficha, volver a correr `pnpm --filter api cargar`.
const todos: Instrumento[] = [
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
  {
    ticker: 'AAPL', nombre: 'Apple', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Diseña y vende el iPhone, computadoras Mac, iPad y relojes, además de servicios como App Store, iCloud y Apple Music. Depende de la renovación de equipos, de la fabricación en Asia y de la regulación de su tienda de aplicaciones.',
    iol: { simbolo: 'AAPL', mercado: 'BCBA' },
  },
  {
    ticker: 'MSFT', nombre: 'Microsoft', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende software para empresas y personas (Windows, Office), la nube Azure, LinkedIn y videojuegos Xbox. Invierte en inteligencia artificial y centros de datos. Depende del gasto en tecnología de las empresas y del crecimiento de la nube.',
    iol: { simbolo: 'MSFT', mercado: 'BCBA' },
  },
  {
    ticker: 'GOOGL', nombre: 'Alphabet (Google)', clase: 'cedear', rubros: ['tecnología', 'medios y publicidad'],
    ficha: 'Dueña de Google, YouTube, Android y Google Cloud. Gana sobre todo con publicidad digital y también con servicios de nube e inteligencia artificial. Depende del mercado publicitario y de las causas por competencia.',
    iol: { simbolo: 'GOOGL', mercado: 'BCBA' },
  },
  {
    ticker: 'AMZN', nombre: 'Amazon', clase: 'cedear', rubros: ['tecnología', 'consumo'],
    ficha: 'Vende productos por internet, propios y de terceros, y alquila infraestructura de nube con Amazon Web Services. También tiene publicidad y suscripciones Prime. Depende del consumo, de los costos de logística y de la inversión en centros de datos.',
    iol: { simbolo: 'AMZN', mercado: 'BCBA' },
  },
  {
    ticker: 'META', nombre: 'Meta Platforms', clase: 'cedear', rubros: ['tecnología', 'medios y publicidad'],
    ficha: 'Dueña de Facebook, Instagram y WhatsApp. Gana casi todo con publicidad digital e invierte en inteligencia artificial y realidad virtual. Depende del mercado publicitario, de las reglas de privacidad y del gasto en infraestructura.',
    iol: { simbolo: 'META', mercado: 'BCBA' },
  },
  {
    ticker: 'AMD', nombre: 'AMD', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Diseña procesadores y chips gráficos para computadoras, servidores, consolas e inteligencia artificial. Depende de la demanda de centros de datos, de la fabricación en terceros y de la competencia con Intel y NVIDIA.',
    iol: { simbolo: 'AMD', mercado: 'BCBA' },
  },
  {
    ticker: 'INTC', nombre: 'Intel', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Diseña y fabrica procesadores para computadoras y servidores, y desarrolla un negocio de fabricación de chips para terceros. Depende de la demanda de PC y servidores y de grandes inversiones en fábricas.',
    iol: { simbolo: 'INTC', mercado: 'BCBA' },
  },
  {
    ticker: 'AVGO', nombre: 'Broadcom', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Diseña chips para redes, comunicaciones y aceleradores de inteligencia artificial a medida, y vende software para empresas, incluido VMware. Depende de pocos clientes grandes y de la inversión en centros de datos.',
    iol: { simbolo: 'AVGO', mercado: 'BCBA' },
  },
  {
    ticker: 'QCOM', nombre: 'Qualcomm', clase: 'cedear', rubros: ['semiconductores', 'tecnología', 'telecomunicaciones'],
    ficha: 'Diseña chips para celulares, autos y dispositivos conectados, y cobra licencias por patentes de telefonía móvil. Depende de las ventas de celulares y de pocos fabricantes.',
    iol: { simbolo: 'QCOM', mercado: 'BCBA' },
  },
  {
    ticker: 'MU', nombre: 'Micron', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Fabrica memorias DRAM y NAND para centros de datos, computadoras, celulares y autos. Depende del precio de las memorias, que es muy cíclico, y de la demanda de inteligencia artificial.',
    iol: { simbolo: 'MU', mercado: 'BCBA' },
  },
  {
    ticker: 'TXN', nombre: 'Texas Instruments', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Diseña y fabrica chips analógicos y procesadores integrados para la industria, los autos y la electrónica. Depende del ciclo industrial y automotriz y de la inversión en fábricas propias.',
    iol: { simbolo: 'TXN', mercado: 'BCBA' },
  },
  {
    ticker: 'ORCL', nombre: 'Oracle', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende bases de datos, software de gestión e infraestructura de nube para empresas. Depende del paso de sus clientes a la nube, de la inversión en centros de datos y de su deuda.',
    iol: { simbolo: 'ORCL', mercado: 'BCBA' },
  },
  {
    ticker: 'CRM', nombre: 'Salesforce', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende por suscripción software en la nube para ventas, atención al cliente y marketing, con agentes de inteligencia artificial. Depende del gasto en software de las empresas y de la renovación de contratos.',
    iol: { simbolo: 'CRM', mercado: 'BCBA' },
  },
  {
    ticker: 'ADBE', nombre: 'Adobe', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende por suscripción software creativo y de documentos como Photoshop y Acrobat, y herramientas de marketing digital. Depende de las suscripciones y de la competencia de la inteligencia artificial generativa.',
    iol: { simbolo: 'ADBE', mercado: 'BCBA' },
  },
  {
    ticker: 'IBM', nombre: 'IBM', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende software, consultoría e infraestructura para grandes empresas, incluidos servidores mainframe y la nube híbrida de Red Hat. Depende del gasto en tecnología de empresas y gobiernos.',
    iol: { simbolo: 'IBM', mercado: 'BCBA' },
  },
  {
    ticker: 'CSCO', nombre: 'Cisco', clase: 'cedear', rubros: ['tecnología', 'telecomunicaciones'],
    ficha: 'Vende equipos de redes, ciberseguridad y software para empresas, operadores y centros de datos. Depende de la inversión en infraestructura de redes y de su cadena de proveedores.',
    iol: { simbolo: 'CSCO', mercado: 'BCBA' },
  },
  {
    ticker: 'NFLX', nombre: 'Netflix', clase: 'cedear', rubros: ['medios y publicidad'],
    ficha: 'Servicio de streaming de series, películas y eventos en vivo, por suscripción y con publicidad. Depende de la cantidad de suscriptores, de los precios y del costo del contenido.',
    iol: { simbolo: 'NFLX', mercado: 'BCBA' },
  },
  {
    ticker: 'DIS', nombre: 'Disney', clase: 'cedear', rubros: ['medios y publicidad', 'consumo'],
    ficha: 'Produce películas y televisión, opera Disney+ y ESPN, y tiene parques temáticos, cruceros y productos. Depende del turismo, del streaming y de la publicidad.',
    iol: { simbolo: 'DISN', mercado: 'BCBA' },
  },
  {
    ticker: 'TSLA', nombre: 'Tesla', clase: 'cedear', rubros: ['automotriz', 'energía'],
    ficha: 'Fabrica autos eléctricos y sistemas de almacenamiento de energía con baterías, y desarrolla conducción autónoma y robots. Depende de la demanda de autos eléctricos, de los precios y de los incentivos públicos.',
    iol: { simbolo: 'TSLA', mercado: 'BCBA' },
  },
  {
    ticker: 'F', nombre: 'Ford', clase: 'cedear', rubros: ['automotriz'],
    ficha: 'Fabrica camionetas, utilitarios y autos, incluidos híbridos y eléctricos, y financia sus ventas con Ford Credit. Depende del consumo, de los aranceles, del costo de los materiales y de las tasas de interés.',
    iol: { simbolo: 'F', mercado: 'BCBA' },
  },
  {
    ticker: 'GM', nombre: 'General Motors', clase: 'cedear', rubros: ['automotriz'],
    ficha: 'Fabrica autos y camionetas Chevrolet, GMC, Cadillac y Buick, y financia ventas con GM Financial. Depende del mercado de Norteamérica, de los aranceles y de la transición a los eléctricos.',
    iol: { simbolo: 'GM', mercado: 'BCBA' },
  },
  {
    ticker: 'MELI', nombre: 'Mercado Libre', clase: 'cedear', rubros: ['tecnología', 'consumo', 'finanzas'],
    ficha: 'Opera comercio electrónico en América Latina y la fintech Mercado Pago, con pagos, créditos y tarjetas. Depende del consumo en Brasil, México y Argentina, de la morosidad y de los tipos de cambio.',
    iol: { simbolo: 'MELI', mercado: 'BCBA' },
  },
  {
    ticker: 'PYPL', nombre: 'PayPal', clase: 'cedear', rubros: ['finanzas', 'tecnología'],
    ficha: 'Procesa pagos digitales para personas y comercios, con las marcas PayPal, Venmo y Braintree. Depende del volumen de comercio electrónico y de la competencia de otras billeteras.',
    iol: { simbolo: 'PYPL', mercado: 'BCBA' },
  },
  {
    ticker: 'UBER', nombre: 'Uber', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Plataforma de viajes, reparto de comida y transporte de cargas en muchos países. Depende de la oferta de conductores, de las reglas laborales y del desarrollo de vehículos autónomos.',
    iol: { simbolo: 'UBER', mercado: 'BCBA' },
  },
  {
    ticker: 'COIN', nombre: 'Coinbase', clase: 'cedear', rubros: ['finanzas', 'tecnología'],
    ficha: 'Plataforma para comprar, vender y guardar criptomonedas, con ingresos por comisiones, stablecoins y servicios a instituciones. Depende del precio y volumen de las criptomonedas y de la regulación.',
    iol: { simbolo: 'COIN', mercado: 'BCBA' },
  },
  {
    ticker: 'PLTR', nombre: 'Palantir', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Vende software de análisis de datos e inteligencia artificial a gobiernos, defensa y empresas. Depende de contratos con el gobierno de Estados Unidos y de la adopción comercial.',
    iol: { simbolo: 'PLTR', mercado: 'BCBA' },
  },
  {
    ticker: 'JPM', nombre: 'JPMorgan Chase', clase: 'cedear', rubros: ['finanzas'],
    ficha: 'Banco de Estados Unidos con banca de consumo, tarjetas, banca de inversión y administración de activos. Depende de las tasas de interés, de la morosidad, de los mercados y de la regulación.',
    iol: { simbolo: 'JPM', mercado: 'BCBA' },
  },
  {
    ticker: 'GS', nombre: 'Goldman Sachs', clase: 'cedear', rubros: ['finanzas'],
    ficha: 'Banco de inversión: asesora fusiones y emisiones, opera en los mercados y administra activos. Depende de la actividad de los mercados de capitales y de la regulación.',
    iol: { simbolo: 'GS', mercado: 'BCBA' },
  },
  {
    ticker: 'V', nombre: 'Visa', clase: 'cedear', rubros: ['finanzas', 'tecnología'],
    ficha: 'Opera una red mundial de pagos electrónicos que conecta bancos, comercios y personas. No da créditos: cobra por transacción. Depende del consumo, de los viajes y de la regulación de comisiones.',
    iol: { simbolo: 'V', mercado: 'BCBA' },
  },
  {
    ticker: 'MA', nombre: 'Mastercard', clase: 'cedear', rubros: ['finanzas', 'tecnología'],
    ficha: 'Opera una red mundial de pagos con tarjeta y vende servicios de seguridad y datos. No da créditos: cobra por transacción. Depende del consumo, de los viajes y de la regulación.',
    iol: { simbolo: 'MA', mercado: 'BCBA' },
  },
  {
    ticker: 'AXP', nombre: 'American Express', clase: 'cedear', rubros: ['finanzas'],
    ficha: 'Emite tarjetas de crédito y opera su propia red de pagos, con foco en clientes de altos ingresos y empresas. Depende del consumo, de los viajes y de la morosidad.',
    iol: { simbolo: 'AXP', mercado: 'BCBA' },
  },
  {
    ticker: 'BRK-B', nombre: 'Berkshire Hathaway', clase: 'cedear', rubros: ['finanzas', 'energía', 'industria'],
    ficha: 'Grupo con seguros (GEICO), el ferrocarril BNSF, empresas de energía, industrias y comercios, y una gran cartera de acciones. Depende de los seguros, de la economía de Estados Unidos y de sus inversiones.',
    iol: { simbolo: 'BRKB', mercado: 'BCBA' },
  },
  {
    ticker: 'KO', nombre: 'Coca-Cola', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Vende concentrados y bebidas sin alcohol en todo el mundo a través de embotelladores. Depende del consumo, de los tipos de cambio, del costo del azúcar y de los impuestos a las bebidas.',
    iol: { simbolo: 'KO', mercado: 'BCBA' },
  },
  {
    ticker: 'PEP', nombre: 'PepsiCo', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Vende bebidas y snacks con marcas como Pepsi, Lay\'s, Doritos, Gatorade y Quaker. Depende del consumo, del costo de las materias primas agrícolas y de los tipos de cambio.',
    iol: { simbolo: 'PEP', mercado: 'BCBA' },
  },
  {
    ticker: 'MCD', nombre: 'McDonald\'s', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Cadena mundial de comida rápida que funciona sobre todo con franquicias: cobra regalías y alquileres. Depende del consumo, del costo de los alimentos y de los salarios.',
    iol: { simbolo: 'MCD', mercado: 'BCBA' },
  },
  {
    ticker: 'WMT', nombre: 'Walmart', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Cadena de supermercados y comercio electrónico en Estados Unidos, México y otros países, con los clubes Sam\'s Club. Depende del consumo, de los aranceles y de los costos laborales.',
    iol: { simbolo: 'WMT', mercado: 'BCBA' },
  },
  {
    ticker: 'COST', nombre: 'Costco', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Cadena de clubes de compra mayorista con membresía paga. Depende de la renovación de membresías, del consumo y del costo de la mercadería importada.',
    iol: { simbolo: 'COST', mercado: 'BCBA' },
  },
  {
    ticker: 'NKE', nombre: 'Nike', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Diseña y vende calzado, ropa y artículos deportivos, fabricados por terceros sobre todo en Asia. Depende del consumo, de los aranceles y de la demanda en China.',
    iol: { simbolo: 'NKE', mercado: 'BCBA' },
  },
  {
    ticker: 'SBUX', nombre: 'Starbucks', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Cadena mundial de cafeterías, propias y con licencia, y venta de café envasado. Depende del precio del café, de los salarios y del consumo en Estados Unidos y China.',
    iol: { simbolo: 'SBUX', mercado: 'BCBA' },
  },
  {
    ticker: 'PG', nombre: 'Procter & Gamble', clase: 'cedear', rubros: ['consumo'],
    ficha: 'Vende productos de higiene, limpieza y cuidado personal con marcas como Pampers, Ariel y Gillette. Depende del consumo, del costo de las materias primas y de los tipos de cambio.',
    iol: { simbolo: 'PG', mercado: 'BCBA' },
  },
  {
    ticker: 'HD', nombre: 'Home Depot', clase: 'cedear', rubros: ['consumo', 'inmobiliario'],
    ficha: 'Cadena de materiales de construcción y artículos para el hogar en Norteamérica, para personas y contratistas. Depende del mercado de viviendas, de las tasas hipotecarias y de las refacciones.',
    iol: { simbolo: 'HD', mercado: 'BCBA' },
  },
  {
    ticker: 'JNJ', nombre: 'Johnson & Johnson', clase: 'cedear', rubros: ['salud'],
    ficha: 'Desarrolla y vende medicamentos, sobre todo para cáncer e inmunología, y equipos médicos. Depende de patentes, de aprobaciones regulatorias, de los precios de los medicamentos y de juicios.',
    iol: { simbolo: 'JNJ', mercado: 'BCBA' },
  },
  {
    ticker: 'PFE', nombre: 'Pfizer', clase: 'cedear', rubros: ['salud'],
    ficha: 'Desarrolla y vende medicamentos y vacunas, con foco en oncología. Depende del vencimiento de patentes, de los resultados de ensayos clínicos y de la política de precios de medicamentos.',
    iol: { simbolo: 'PFE', mercado: 'BCBA' },
  },
  {
    ticker: 'MRK', nombre: 'Merck', clase: 'cedear', rubros: ['salud'],
    ficha: 'Desarrolla y vende medicamentos y vacunas, con Keytruda contra el cáncer como producto principal, y salud animal. Depende de esa patente, de nuevos productos y de la regulación de precios.',
    iol: { simbolo: 'MRK', mercado: 'BCBA' },
  },
  {
    ticker: 'LLY', nombre: 'Eli Lilly', clase: 'cedear', rubros: ['salud'],
    ficha: 'Desarrolla y vende medicamentos para diabetes, obesidad, cáncer e inmunología, como Mounjaro y Zepbound. Depende de la demanda de esos productos, de su capacidad de fabricación y de los precios.',
    iol: { simbolo: 'LLY', mercado: 'BCBA' },
  },
  {
    ticker: 'ABBV', nombre: 'AbbVie', clase: 'cedear', rubros: ['salud'],
    ficha: 'Desarrolla y vende medicamentos de inmunología, neurociencia y oncología, además de Botox. Depende de Skyrizi y Rinvoq, del vencimiento de patentes y de la regulación de precios.',
    iol: { simbolo: 'ABBV', mercado: 'BCBA' },
  },
  {
    ticker: 'UNH', nombre: 'UnitedHealth', clase: 'cedear', rubros: ['salud', 'finanzas'],
    ficha: 'Aseguradora de salud de Estados Unidos, dueña también de Optum, con atención médica y farmacia. Depende de los costos médicos, de los programas públicos como Medicare y de la regulación.',
    iol: { simbolo: 'UNH', mercado: 'BCBA' },
  },
  {
    ticker: 'XOM', nombre: 'ExxonMobil', clase: 'cedear', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Petrolera integrada: produce petróleo y gas, refina y fabrica químicos en todo el mundo. Depende del precio del crudo y del gas, de los márgenes de refinación y de la regulación ambiental.',
    iol: { simbolo: 'XOM', mercado: 'BCBA' },
  },
  {
    ticker: 'CVX', nombre: 'Chevron', clase: 'cedear', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Petrolera integrada que produce petróleo y gas, refina y vende combustibles, con operaciones en Vaca Muerta. Depende del precio del crudo y del gas y de la situación de los países donde opera.',
    iol: { simbolo: 'CVX', mercado: 'BCBA' },
  },
  {
    ticker: 'OXY', nombre: 'Occidental Petroleum', clase: 'cedear', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Produce petróleo y gas, sobre todo en la cuenca Permian de Estados Unidos, y desarrolla captura de carbono. Depende del precio del crudo y de su deuda.',
    iol: { simbolo: 'OXY', mercado: 'BCBA' },
  },
  {
    ticker: 'SLB', nombre: 'SLB (Schlumberger)', clase: 'cedear', rubros: ['petróleo y gas', 'energía', 'industria'],
    ficha: 'Presta servicios y tecnología a petroleras para explorar, perforar y producir. Depende de la inversión de las petroleras y del precio del petróleo y del gas.',
    iol: { simbolo: 'SLB', mercado: 'BCBA' },
  },
  {
    ticker: 'FCX', nombre: 'Freeport-McMoRan', clase: 'cedear', rubros: ['minería'],
    ficha: 'Minera de cobre, oro y molibdeno con minas en Estados Unidos, Sudamérica e Indonesia. Depende del precio del cobre y de los permisos en Indonesia.',
    iol: { simbolo: 'FCX', mercado: 'BCBA' },
  },
  {
    ticker: 'NEM', nombre: 'Newmont', clase: 'cedear', rubros: ['minería'],
    ficha: 'Minera de oro, con cobre, plata y otros metales, y minas en América, África y Oceanía, incluida Argentina. Depende del precio del oro y de los costos de extracción.',
    iol: { simbolo: 'NEM', mercado: 'BCBA' },
  },
  {
    ticker: 'CAT', nombre: 'Caterpillar', clase: 'cedear', rubros: ['industria', 'minería', 'energía'],
    ficha: 'Fabrica maquinaria para construcción y minería, motores y generadores, incluidos los que usan los centros de datos. Depende de la obra, de la minería, de los aranceles y de la demanda de energía.',
    iol: { simbolo: 'CAT', mercado: 'BCBA' },
  },
  {
    ticker: 'DE', nombre: 'Deere (John Deere)', clase: 'cedear', rubros: ['industria', 'agro'],
    ficha: 'Fabrica tractores, cosechadoras y maquinaria agrícola y de construcción, y financia sus ventas. Depende del ingreso de los productores, del precio de los granos y de las tasas de interés.',
    iol: { simbolo: 'DE', mercado: 'BCBA' },
  },
  {
    ticker: 'BA', nombre: 'Boeing', clase: 'cedear', rubros: ['industria'],
    ficha: 'Fabrica aviones comerciales, aviones militares y sistemas espaciales, y da servicios a aerolíneas. Depende del ritmo de producción, de los controles de seguridad y de contratos de defensa.',
    iol: { simbolo: 'BA', mercado: 'BCBA' },
  },
  {
    ticker: 'GE', nombre: 'GE Aerospace', clase: 'cedear', rubros: ['industria'],
    ficha: 'Fabrica motores para aviones comerciales y militares y cobra por su mantenimiento. Depende del tráfico aéreo, de la producción de aviones y de su cadena de proveedores.',
    iol: { simbolo: 'GE', mercado: 'BCBA' },
  },
  {
    ticker: 'HON', nombre: 'Honeywell', clase: 'cedear', rubros: ['industria'],
    ficha: 'Vende sistemas de automatización para edificios e industrias y tecnología aeroespacial. Depende de la inversión industrial, de la aviación y de su división en empresas separadas.',
    iol: { simbolo: 'HON', mercado: 'BCBA' },
  },
  {
    ticker: 'LMT', nombre: 'Lockheed Martin', clase: 'cedear', rubros: ['industria'],
    ficha: 'Fabrica aviones de combate F-35, misiles, helicópteros y sistemas espaciales. Depende del presupuesto de defensa de Estados Unidos y de sus aliados.',
    iol: { simbolo: 'LMT', mercado: 'BCBA' },
  },
  {
    ticker: 'T', nombre: 'AT&T', clase: 'cedear', rubros: ['telecomunicaciones'],
    ficha: 'Presta telefonía móvil e internet por fibra en Estados Unidos. Depende de la cantidad de clientes, de la competencia, de la inversión en redes y de su deuda.',
    iol: { simbolo: 'T', mercado: 'BCBA' },
  },
  {
    ticker: 'VZ', nombre: 'Verizon', clase: 'cedear', rubros: ['telecomunicaciones'],
    ficha: 'Presta telefonía móvil, internet y servicios a empresas en Estados Unidos. Depende de la cantidad de clientes, de la competencia, de la inversión en redes y de su deuda.',
    iol: { simbolo: 'VZ', mercado: 'BCBA' },
  },
  {
    ticker: 'VST', nombre: 'Vistra', clase: 'cedear', rubros: ['energía'],
    ficha: 'Genera y vende electricidad en Estados Unidos con centrales de gas, nucleares, de carbón, solares y baterías. Depende del precio de la electricidad y de la demanda, incluida la de los centros de datos.',
    iol: { simbolo: 'VST', mercado: 'BCBA' },
  },
  {
    ticker: 'CEG', nombre: 'Constellation Energy', clase: 'cedear', rubros: ['energía'],
    ficha: 'Genera electricidad en Estados Unidos, sobre todo con centrales nucleares, y la vende a empresas y hogares. Depende del precio de la electricidad, de la regulación nuclear y de la demanda de los centros de datos.',
    iol: { simbolo: 'CEG', mercado: 'BCBA' },
  },
  {
    ticker: 'CEPU', nombre: 'Central Puerto', clase: 'accion', rubros: ['energía'],
    ficha: 'Generadora eléctrica argentina con centrales térmicas, hidroeléctricas, parques eólicos y solares. Depende de las reglas del mercado eléctrico, de las concesiones hidroeléctricas y de la demanda.',
    iol: { simbolo: 'CEPU', mercado: 'BCBA' },
  },
  {
    ticker: 'EDN', nombre: 'Edenor', clase: 'accion', rubros: ['energía'],
    ficha: 'Distribuye electricidad en el norte de la Ciudad de Buenos Aires y del conurbano, un servicio con tarifas reguladas. Depende de las tarifas, de las pérdidas de energía y de la inversión en la red.',
    iol: { simbolo: 'EDN', mercado: 'BCBA' },
  },
  {
    ticker: 'TEO', nombre: 'Telecom Argentina', clase: 'accion', rubros: ['telecomunicaciones'],
    ficha: 'Presta telefonía móvil, internet, televisión paga y telefonía fija en Argentina con la marca Personal, y la billetera Personal Pay. Depende de los precios, de la competencia, de la regulación y de su deuda en dólares.',
    iol: { simbolo: 'TECO2', mercado: 'BCBA' },
  },
  {
    ticker: 'IRS', nombre: 'IRSA', clase: 'accion', rubros: ['inmobiliario', 'consumo'],
    ficha: 'Dueña de centros comerciales, oficinas y hoteles en Argentina y desarrolladora de proyectos inmobiliarios. Depende del consumo en los shoppings, de la ocupación y del valor de los inmuebles.',
    iol: { simbolo: 'IRSA', mercado: 'BCBA' },
  },
  {
    ticker: 'VIST', nombre: 'Vista Energy', clase: 'cedear', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Produce petróleo y gas con foco en el shale de Vaca Muerta, en Argentina, y exporta buena parte del crudo. Depende del precio internacional, de la capacidad de transporte y de las reglas cambiarias.',
    iol: { simbolo: 'VIST', mercado: 'BCBA' },
  },
  {
    ticker: 'GLOB', nombre: 'Globant', clase: 'cedear', rubros: ['tecnología'],
    ficha: 'Desarrolla software y servicios digitales y de inteligencia artificial para grandes empresas, con equipos sobre todo en América Latina. Depende del gasto en tecnología de sus clientes y de los costos salariales.',
    iol: { simbolo: 'GLOB', mercado: 'BCBA' },
  },
  {
    ticker: 'TSM', nombre: 'TSMC', clase: 'cedear', rubros: ['semiconductores', 'tecnología'],
    ficha: 'Fabrica en Taiwán los chips que diseñan otras empresas, como NVIDIA, Apple y AMD. Depende de la demanda de inteligencia artificial y celulares, de grandes inversiones y de la tensión entre China y Taiwán.',
    iol: { simbolo: 'TSM', mercado: 'BCBA' },
  },
  {
    ticker: 'VALE', nombre: 'Vale', clase: 'cedear', rubros: ['minería'],
    ficha: 'Minera brasileña de hierro, níquel y cobre. Depende del precio del hierro, de la demanda de acero en China y de las obligaciones por la rotura de represas.',
    iol: { simbolo: 'VALE', mercado: 'BCBA' },
  },
  {
    ticker: 'PBR', nombre: 'Petrobras', clase: 'cedear', rubros: ['petróleo y gas', 'energía'],
    ficha: 'Petrolera brasileña controlada por el Estado. Produce petróleo y gas en aguas profundas, refina y vende combustibles. Depende del precio del crudo y de la política de precios del gobierno.',
    iol: { simbolo: 'PBR', mercado: 'BCBA' },
  },
  {
    ticker: 'NU', nombre: 'Nu Holdings (Nubank)', clase: 'cedear', rubros: ['finanzas', 'tecnología'],
    ficha: 'Banco digital con clientes en Brasil, México y Colombia: tarjetas, cuentas, préstamos e inversiones. Depende de la morosidad, de las tasas de interés y de la regulación.',
    iol: { simbolo: 'NU', mercado: 'BCBA' },
  },
]

export const instrumentos = todos.filter((i) => CARGADAS.has(i.ticker))

export const buscarInstrumento = (ticker: string) =>
  instrumentos.find((i) => i.ticker === ticker.trim().toUpperCase())

/** Deja afuera las licitaciones cerradas */
export function vigentes(): Instrumento[] {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })
  return instrumentos.filter((i) => !i.cierre || i.cierre >= hoy)
}
