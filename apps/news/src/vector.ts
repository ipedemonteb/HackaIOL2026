// Genera la tabla `fragmentos` para la base vectorial a partir de apps/news/data.
// Uso:
//   pnpm --filter news vector -- --dry-run        # ver conteos y muestras, sin embeber
//   pnpm --filter news vector -- --segundos=25    # procesa un tramo y sale (reanudable)
//   pnpm --filter news vector                     # procesa todo
//   pnpm --filter news vector -- --force          # borra la salida y empieza de cero
import { appendFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { DIMENSIONES, embeberFragmentos } from '../../api/src/embeddings.ts'
import { matchTickers } from './companies.ts'
import { DATA_DIR } from './lib/store.ts'
import { makeId } from './lib/text.ts'
import type { NewsRecord, SourceId } from './types.ts'

const SALIDA = path.join(DATA_DIR, 'vector')
const ARCHIVO = path.join(SALIDA, 'fragmentos.jsonl')
const PROGRESO = path.join(SALIDA, 'progress.json')
const MANIFIESTO = path.join(SALIDA, 'manifest.json')
const LOTE = 100

// Orden pensado para que primero se embeban los documentos y después las noticias.
const FUENTES: SourceId[] = ['byma', 'cnv', 'sec', 'byma-notices', 'ambito', 'lanacion', 'cnbc', 'iol', 'ppi']
const MEDIOS: Partial<Record<SourceId, string>> = {
  ambito: 'Ámbito',
  lanacion: 'La Nación',
  cnbc: 'CNBC',
  iol: 'IOL Research',
  ppi: 'PPI Research',
}

type Seccion = 'negocio' | 'riesgos' | 'resultados' | 'emision' | 'aviso' | 'noticia'
type Tipo = 'documento' | 'medio'

type Fragmento = {
  id: string
  tickers: string[]
  tipo: Tipo
  fuente: string
  seccion: Seccion
  fecha: string
  link: string
  titulo: string
  texto: string
}

type Pendiente = {
  fragmento: Fragmento
  empresa: string
  origen: SourceId
}

type Fila = Fragmento & { vector: number[] }

const palabras = (texto: string) => texto.split(/\s+/).filter(Boolean).length
const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim()

function esDocumento(registro: NewsRecord): boolean {
  // Los avisos de BYMA son documentos del emisor, aunque la fuente los marque como `media`.
  return registro.kind === 'documento' || registro.source === 'byma-notices'
}

function fuenteDe(registro: NewsRecord): string {
  if (registro.source === 'byma' || registro.source === 'byma-notices') return 'BYMA'
  if (registro.source === 'cnv') return 'CNV'
  if (registro.source === 'sec') return registro.docType ?? 'SEC'
  return MEDIOS[registro.source] ?? registro.source
}

function seccionDe(registro: NewsRecord): Seccion {
  if (registro.source === 'byma') return 'resultados'
  if (registro.source === 'cnv' || registro.source === 'byma-notices') return 'aviso'
  if (registro.source === 'sec') {
    if (registro.docType === '10-Q' || registro.docType === '10-K' || registro.docType === '20-F') return 'resultados'
    return 'aviso'
  }
  return 'noticia'
}

function tickersDe(registro: NewsRecord): string[] {
  const propios = registro.tickers.map((ticker) => ticker.toUpperCase())
  if (esDocumento(registro)) return propios
  // En medios solo asignamos si el nombre o el resumen mencionan un alias exacto.
  return [...new Set([...propios, ...matchTickers(registro.title, registro.summary || '')])]
}

function esLineaDeTabla(linea: string): boolean {
  if (!linea) return false
  if (/^\d{1,4}$/.test(linea)) return true
  if (/^[-=_*·•\s]+$/.test(linea)) return true
  const visible = linea.replace(/\s/g, '')
  if (visible.length < 8) return false
  const letras = (linea.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) ?? []).length
  const digitos = (linea.match(/\d/g) ?? []).length
  return digitos >= 3 && letras / visible.length < 0.45
}

function partirOracionLarga(oracion: string, maximo: number): string[] {
  const partes: string[] = []
  const tokens = oracion.split(/\s+/)
  for (let i = 0; i < tokens.length; i += maximo) partes.push(tokens.slice(i, i + maximo).join(' '))
  return partes
}

function cortarBloque(lineas: string[]): string[] {
  const texto = limpiar(lineas.join(' '))
  if (!texto) return []

  // Corta después de un punto, siempre que la próxima oración empiece en mayúscula.
  const oraciones = texto.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÜÑ¿¡"“'(\[])/)
  const trozos: string[] = []
  let actual: string[] = []
  let cantidad = 0

  const volcar = () => {
    if (actual.length === 0) return
    const trozo = limpiar(actual.join(' '))
    if (trozo) trozos.push(trozo)
    actual = []
    cantidad = 0
  }

  for (const oracion of oraciones) {
    const limpia = limpiar(oracion)
    if (!limpia) continue
    const n = palabras(limpia)
    if (n > 210) {
      volcar()
      trozos.push(...partirOracionLarga(limpia, 200))
      continue
    }
    if (cantidad + n > 210) volcar()
    actual.push(limpia)
    cantidad += n
  }
  volcar()
  return trozos
}

function cortarDocumento(texto: string): string[] {
  const lineas = texto.replace(/\r/g, '').split('\n').map((linea) => linea.replace(/[ \t]+/g, ' ').trim())
  const bloques: string[][] = []
  let bloque: string[] = []

  // Un bloque nunca cruza una línea de tabla: así cada fragmento sigue siendo texto literal.
  for (const linea of lineas) {
    if (!linea || esLineaDeTabla(linea)) {
      if (bloque.length > 0) {
        bloques.push(bloque)
        bloque = []
      }
      continue
    }
    bloque.push(linea)
  }
  if (bloque.length > 0) bloques.push(bloque)

  return bloques.flatMap(cortarBloque).filter((trozo) => palabras(trozo) >= 30)
}

function piezasDe(registro: NewsRecord): Pendiente[] {
  const base: Omit<Fragmento, 'id' | 'texto'> = {
    tickers: tickersDe(registro),
    tipo: esDocumento(registro) ? 'documento' : 'medio',
    fuente: fuenteDe(registro),
    seccion: seccionDe(registro),
    fecha: registro.publishedAt,
    link: registro.url,
    titulo: registro.title,
  }
  const empresa = registro.company ?? registro.tickers.join(', ') ?? registro.title

  if (!esDocumento(registro)) {
    const texto = limpiar(registro.summary || registro.text || registro.title)
    if (!texto) return []
    return [
      {
        fragmento: { ...base, id: makeId('frag', `${registro.url}|${base.seccion}|0`), texto },
        empresa: empresa || registro.title,
        origen: registro.source,
      },
    ]
  }

  const partes = registro.secciones ?? [{ nombre: base.seccion, texto: registro.text }]
  return partes.flatMap(({ nombre, texto }) =>
    cortarDocumento(texto).map((trozo, indice) => ({
      fragmento: { ...base, seccion: nombre, id: makeId('frag', `${registro.url}|${nombre}|${indice}`), texto: trozo },
      empresa,
      origen: registro.source,
    })),
  )
}

async function cargarRegistros(): Promise<NewsRecord[]> {
  const registros: NewsRecord[] = []
  for (const fuente of FUENTES) {
    const archivo = path.join(DATA_DIR, `${fuente}.jsonl`)
    let contenido: string
    try {
      contenido = await readFile(archivo, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw error
    }
    for (const linea of contenido.split('\n')) {
      if (!linea.trim()) continue
      try {
        const registro = JSON.parse(linea) as NewsRecord
        if (registro.url && registro.publishedAt) registros.push(registro)
      } catch {
        // Ignorar una línea rota.
      }
    }
  }
  return registros
}

async function leerExistentes(): Promise<Set<string>> {
  try {
    const contenido = await readFile(ARCHIVO, 'utf8')
    const ids = new Set<string>()
    const validas: string[] = []
    let huboRotas = false
    for (const linea of contenido.split('\n')) {
      if (!linea.trim()) continue
      try {
        const fila = JSON.parse(linea) as Fila
        if (fila.id) {
          ids.add(fila.id)
          validas.push(linea)
        } else {
          huboRotas = true
        }
      } catch {
        huboRotas = true
      }
    }
    if (huboRotas) await writeFile(ARCHIVO, validas.length > 0 ? `${validas.join('\n')}\n` : '', 'utf8')
    return ids
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Set()
    throw error
  }
}

async function leerProgresoAnterior(): Promise<{ inicio?: string }> {
  try {
    return JSON.parse(await readFile(PROGRESO, 'utf8')) as { inicio?: string }
  } catch {
    return {}
  }
}

async function escribirProgreso(datos: {
  total: number
  hechos: number
  inicio: string
  estado: 'corriendo' | 'completo'
  documentos: number
  medios: number
}) {
  const restantes = datos.total - datos.hechos
  await writeFile(
    PROGRESO,
    `${JSON.stringify(
      {
        modelo: '@cf/google/embeddinggemma-2',
        dimensiones: DIMENSIONES,
        ...datos,
        restantes,
        porcentaje: datos.total > 0 ? Math.round((datos.hechos / datos.total) * 1000) / 10 : 0,
        actualizado: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
    'utf8',
  )
}

async function embeberConReintentos(lote: Pendiente[]): Promise<number[][]> {
  const entradas = lote.map(({ fragmento, empresa }) => ({
    empresa,
    fuente: fragmento.fuente,
    seccion: fragmento.seccion,
    texto: fragmento.texto,
  }))

  let ultimoError: unknown
  for (let intento = 1; intento <= 4; intento += 1) {
    try {
      const vectores = await embeberFragmentos(entradas)
      if (vectores.length !== lote.length) throw new Error(`Se esperaban ${lote.length} vectores y llegaron ${vectores.length}`)
      for (const vector of vectores) {
        if (vector.length !== DIMENSIONES) throw new Error(`Vector de ${vector.length} dimensiones; se esperaban ${DIMENSIONES}`)
      }
      return vectores
    } catch (error) {
      ultimoError = error
      if (intento < 4) {
        console.warn(`  lote falló (intento ${intento}/4): ${error instanceof Error ? error.message : String(error)}`)
        await sleep(2_000 * intento)
      }
    }
  }
  throw ultimoError
}

function redondear(vector: number[]): number[] {
  return vector.map((valor) => Math.round(valor * 1_000_000) / 1_000_000)
}

async function escribirManifiesto(total: { documentos: number; medios: number; fuentes: Record<string, number> }) {
  const filas: Fila[] = []
  try {
    const contenido = await readFile(ARCHIVO, 'utf8')
    for (const linea of contenido.split('\n')) {
      if (!linea.trim()) continue
      try {
        filas.push(JSON.parse(linea) as Fila)
      } catch {
        // Ignorar una línea rota.
      }
    }
  } catch {
    // Sin archivo no hay manifiesto.
  }
  const tamano = await stat(ARCHIVO).then((s) => s.size).catch(() => 0)
  await writeFile(
    MANIFIESTO,
    `${JSON.stringify(
      {
        modelo: '@cf/google/embeddinggemma-2',
        dimensiones: DIMENSIONES,
        fragmentos: filas.length,
        documentos: total.documentos,
        medios: total.medios,
        fuentes: total.fuentes,
        generado: new Date().toISOString(),
        bytes: tamano,
        formato: 'title: {empresa} | {fuente} | {seccion} | text: {texto}',
        consultas: 'task: search result | query: {consulta}',
      },
      null,
      2,
    )}\n`,
    'utf8',
  )
}

async function main(): Promise<void> {
  const raw = process.argv.slice(2)
  const args = raw[0] === '--' ? raw.slice(1) : raw
  const { values } = parseArgs({
    args,
    options: {
      segundos: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
    },
  })

  if (values.force) await rm(SALIDA, { recursive: true, force: true })
  await mkdir(SALIDA, { recursive: true })

  const registros = await cargarRegistros()
  const todos = registros.flatMap(piezasDe)
  const documentos = todos.filter((p) => p.fragmento.tipo === 'documento').length
  const medios = todos.filter((p) => p.fragmento.tipo === 'medio').length
  const fuentes = todos.reduce<Record<string, number>>((acc, p) => {
    acc[p.fragmento.fuente] = (acc[p.fragmento.fuente] ?? 0) + 1
    return acc
  }, {})

  if (values['dry-run']) {
    console.log(`Registros: ${registros.length}`)
    console.log(`Fragmentos: ${todos.length} (${documentos} documentos, ${medios} medios)`)
    console.log('Fuentes:', fuentes)
    const porOrigen = todos.reduce<Record<string, number>>((acc, p) => {
      acc[p.origen] = (acc[p.origen] ?? 0) + 1
      return acc
    }, {})
    console.log('Por origen:', porOrigen)
    for (const tipo of ['documento', 'medio'] as const) {
      const muestra = todos.filter((p) => p.fragmento.tipo === tipo).slice(0, 3)
      console.log(`\nMuestras ${tipo}:`)
      for (const p of muestra) {
        console.log(`- [${p.fragmento.fuente} / ${p.fragmento.seccion}] ${p.fragmento.texto.slice(0, 220)}…`)
      }
    }
    return
  }

  const existentes = await leerExistentes()
  const pendientes = todos.filter((p) => !existentes.has(p.fragmento.id))
  const anterior = await leerProgresoAnterior()
  const inicio = anterior.inicio ?? new Date().toISOString()
  const hechosIniciales = todos.length - pendientes.length
  await escribirProgreso({ total: todos.length, hechos: hechosIniciales, inicio, estado: pendientes.length === 0 ? 'completo' : 'corriendo', documentos, medios })

  console.log(
    `[vector] ${todos.length} fragmentos (${documentos} documentos, ${medios} medios). ` +
      `Ya hechos: ${hechosIniciales}. Pendientes: ${pendientes.length}.`,
  )

  if (pendientes.length === 0) {
    await escribirManifiesto({ documentos, medios, fuentes })
    console.log('[vector] completo. manifiesto en data/vector/manifest.json')
    return
  }

  const presupuesto = values.segundos ? Math.max(0, Number(values.segundos)) * 1000 : Number.POSITIVE_INFINITY
  const comienzo = Date.now()
  let hechos = hechosIniciales

  for (let i = 0; i < pendientes.length; i += LOTE) {
    if (Date.now() - comienzo >= presupuesto) break
    const lote = pendientes.slice(i, i + LOTE)
    const vectores = await embeberConReintentos(lote)
    const filas = lote.map(({ fragmento }, indice) => ({ ...fragmento, vector: redondear(vectores[indice]) }))
    await appendFile(ARCHIVO, `${filas.map((fila) => JSON.stringify(fila)).join('\n')}\n`, 'utf8')
    hechos += lote.length
    await escribirProgreso({ total: todos.length, hechos, inicio, estado: 'corriendo', documentos, medios })
    const porcentaje = Math.round((hechos / todos.length) * 1000) / 10
    console.log(`[vector] ${hechos}/${todos.length} (${porcentaje}%) · faltan ${todos.length - hechos} · ${Math.round((Date.now() - comienzo) / 1000)}s`)
  }

  if (hechos < todos.length) {
    console.log(`[vector] tramo terminado. Faltan ${todos.length - hechos}; volvé a correr para seguir.`)
    return
  }

  await escribirProgreso({ total: todos.length, hechos, inicio, estado: 'completo', documentos, medios })
  await escribirManifiesto({ documentos, medios, fuentes })
  console.log('[vector] completo. Salida: apps/news/data/vector/fragmentos.jsonl')
}

await main()
