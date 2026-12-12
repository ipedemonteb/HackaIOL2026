// Lo que tiene que sobrevivir a un reinicio: sesiones, canastas y órdenes confirmadas.
// Se carga entero al arrancar, se lee de memoria y cada cambio se escribe en Postgres (deploy)
// o en data/almacen.json (local). Va cifrado con TEAM_KEY, porque guarda accesos a IOL.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import postgres from 'postgres'

const ARCHIVO = resolve(import.meta.dirname, '../../../data/almacen.json')
const CLAVE = createHash('sha256').update(`almacen:${process.env.TEAM_KEY || 'local'}`).digest()

export function cifrar(valor: unknown): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', CLAVE, iv)
  const datos = Buffer.concat([c.update(JSON.stringify(valor), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), datos]).toString('base64url')
}

/** undefined si está alterado o se cifró con otra clave */
export function descifrar<T>(texto: string): T | undefined {
  try {
    const b = Buffer.from(texto, 'base64url')
    const d = createDecipheriv('aes-256-gcm', CLAVE, b.subarray(0, 12), { authTagLength: 16 })
    d.setAuthTag(b.subarray(12, 28))
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) as T
  } catch {
    return undefined
  }
}

const url = process.env.DATABASE_URL
const sql = url ? postgres(url, { max: 1, onnotice: () => {} }) : undefined
const filas = new Map<string, string>()

if (sql) {
  await sql`create table if not exists almacen (clave text primary key, valor text not null)`
  for (const f of await sql<{ clave: string; valor: string }[]>`select clave, valor from almacen`) filas.set(f.clave, f.valor)
} else {
  try {
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(ARCHIVO, 'utf8')) as Record<string, string>)) filas.set(k, v)
  } catch {}
}

// Las escrituras van en fila, así la última siempre gana
let cola: Promise<unknown> = Promise.resolve()
function persistir(clave: string, valor: string | undefined) {
  if (!sql) {
    mkdirSync(dirname(ARCHIVO), { recursive: true })
    writeFileSync(ARCHIVO, JSON.stringify(Object.fromEntries(filas)), { mode: 0o600 })
    return
  }
  cola = cola
    .then(() =>
      valor === undefined
        ? sql`delete from almacen where clave = ${clave}`
        : sql`insert into almacen (clave, valor) values (${clave}, ${valor}) on conflict (clave) do update set valor = excluded.valor`,
    )
    .catch((err) => console.error('No se pudo guardar:', (err as Error).message))
}

export function leer<T>(clave: string): T | undefined {
  const v = filas.get(clave)
  return v === undefined ? undefined : descifrar<T>(v)
}

export const leerTodos = <T>(prefijo: string): T[] =>
  [...filas.keys()].filter((k) => k.startsWith(prefijo)).map((k) => leer<T>(k)).filter((v) => v !== undefined)

export function guardar(clave: string, valor: unknown) {
  const v = cifrar(valor)
  filas.set(clave, v)
  persistir(clave, v)
}

export function borrar(clave: string) {
  if (filas.delete(clave)) persistir(clave, undefined)
}
