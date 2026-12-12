// Base vectorial: tabla `fragmentos` en Postgres con pgvector. La crea y la llena cargar.ts.
import postgres from 'postgres'
import { embeberConsultas, PUNTAJE_MINIMO } from './embeddings.ts'

export const DATOS_DE_PRUEBA: boolean = false

/** Fila de la tabla `fragmentos` (docs/base-vectorial.md), sin el vector */
export type Fragmento = {
  id: string
  tickers: string[]
  /** Solo `documento` vale como prueba. `ficha` es el resumen que escribimos nosotros */
  tipo: 'documento' | 'medio' | 'ficha'
  fuente: string
  seccion: 'negocio' | 'riesgos' | 'resultados' | 'emision' | 'aviso' | 'noticia' | 'ficha'
  /** AAAA-MM-DD */
  fecha: string
  link: string
  titulo: string
  texto: string
}

/** Período de un balance (AAAA-MM-DD), al final del título. Los demás documentos no tienen */
export const periodoDe = (titulo: string) => titulo.match(/Estados Contables (\d{4}-\d{2}-\d{2})$/)?.[1]

export type Filtros = { tickers?: string[]; desde?: string; hasta?: string }

let conexion: postgres.Sql | undefined
/** En Render usa la base del servicio. En local, VECTOR_DATABASE_URL, para no tocar las sesiones de producción */
export function base(): postgres.Sql {
  const url = process.env.VECTOR_DATABASE_URL || process.env.DATABASE_URL
  if (!url) throw new Error('Falta VECTOR_DATABASE_URL: es la base con los documentos (docs/deploy.md)')
  // Desde afuera, Render exige SSL
  // Si la red bloquea el 5432: VECTOR_TUNEL=127.0.0.1:55432, la punta local de un túnel SSH
  const real = new URL(url)
  const destino = new URL(url)
  if (process.env.VECTOR_TUNEL) destino.host = process.env.VECTOR_TUNEL
  const ssl = !real.hostname.endsWith('.render.com') ? undefined
    : process.env.VECTOR_TUNEL ? { rejectUnauthorized: false, servername: real.hostname } : 'require'
  return (conexion ??= postgres(destino.toString(), { max: 3, ssl, onnotice: () => {} }))
}

const columnas = (sql: postgres.Sql) => sql`id, tickers, tipo, fuente, seccion, fecha, link, titulo, texto`
const cumple = (sql: postgres.Sql, tipo: Fragmento['tipo'], { tickers, desde, hasta }: Filtros) => sql`
  tipo = ${tipo}
  ${tickers ? sql`and tickers && ${tickers}::text[]` : sql``}
  ${desde ? sql`and fecha >= ${desde}` : sql``}
  ${hasta ? sql`and fecha <= ${hasta}` : sql``}`

// Fichas y documentos se buscan a la vez con las mismas consultas: se embeben una sola vez
const recientes = new Map<string, Promise<string[]>>()
function vectorizar(consultas: string[]): Promise<string[]> {
  const clave = JSON.stringify(consultas)
  let v = recientes.get(clave)
  if (!v) {
    v = embeberConsultas(consultas).then((vs) => vs.map((x) => JSON.stringify(x)))
    v.catch(() => recientes.delete(clave))
    recientes.set(clave, v)
    if (recientes.size > 100) recientes.delete(recientes.keys().next().value!)
  }
  return v
}

/**
 * Búsqueda por significado en un tipo de fragmento, del más al menos parecido a alguna consulta.
 * Como mucho `porTicker` de cada uno: si no, un solo balance ocupa todos los lugares.
 */
export async function buscar(
  tipo: 'documento' | 'ficha',
  consultas: string[],
  filtros: Filtros = {},
  porTicker = 3,
): Promise<Fragmento[]> {
  const sql = base()
  const vectores = await vectorizar(consultas)
  return sql<Fragmento[]>`
    with consultas as materialized ( -- sin esto convierte el texto a vector en cada fila: 4,7 s en vez de 13 ms
      select q::vector as v from unnest(${vectores}::text[]) q
    ), puntuados as (
      select id, tickers, (select max(1 - (f.vector <=> v)) from consultas) as puntaje
      from fragmentos f
      where vector is not null and ${cumple(sql, tipo, filtros)}
    ), mejores as (
      select id, puntaje, row_number() over (partition by tickers order by puntaje desc) as n
      from puntuados where puntaje >= ${PUNTAJE_MINIMO[tipo]}
    )
    select ${columnas(sql)} from mejores join fragmentos using (id)
    where n <= ${porTicker} order by puntaje desc`
}

/** Lo más reciente primero, con un solo fragmento por link: el primero del documento */
export async function novedades(tipo: 'documento' | 'medio', filtros: Filtros = {}, limite = 8): Promise<Fragmento[]> {
  const sql = base()
  return sql<Fragmento[]>`
    select ${columnas(sql)} from (
      select distinct on (link) * from fragmentos where ${cumple(sql, tipo, filtros)} order by link, orden
    ) f order by fecha desc, orden limit ${limite}`
}

export async function obtener(id: string): Promise<Fragmento | undefined> {
  const sql = base()
  return (await sql<Fragmento[]>`select ${columnas(sql)} from fragmentos where id = ${id}`)[0]
}

export type Posterior = { aviso: string; titulo: string; link: string }

/** Si un texto sale de un balance y la empresa tiene uno posterior, lo agrega como `posterior`. Avisa, no bloquea. */
export async function conPosterior<T extends { titulo: string } & ({ ticker: string } | { tickers: string[] })>(
  items: T[],
): Promise<(T & { posterior?: Posterior })[]> {
  const tickerDe = (x: T) => ('ticker' in x ? x.ticker : x.tickers[0]!)
  const tickers = [...new Set(items.filter((x) => periodoDe(x.titulo)).map(tickerDe))]
  if (!tickers.length) return items
  const sql = base()
  const balances = await sql<{ ticker: string; titulo: string; link: string }[]>`
    select distinct on (tickers[1]) tickers[1] as ticker, titulo, link from fragmentos
    where tipo = 'documento' and tickers && ${tickers}::text[] and titulo ~ 'Estados Contables [0-9-]{10}$'
    order by tickers[1], right(titulo, 10) desc, fecha desc`
  const ultimos = new Map(balances.map((b) => [b.ticker, b]))
  return items.map((x) => {
    const ultimo = ultimos.get(tickerDe(x))
    const [suyo, nuevo] = [periodoDe(x.titulo), ultimo && periodoDe(ultimo.titulo)]
    if (!suyo || !nuevo || nuevo <= suyo) return x
    const dia = (p: string) => p.split('-').reverse().join('/')
    const aviso = `Es del balance al ${dia(suyo)}. Hay uno posterior, al ${dia(nuevo)}.`
    return { ...x, posterior: { aviso, titulo: ultimo!.titulo, link: ultimo!.link } }
  })
}
