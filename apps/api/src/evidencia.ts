// Contrato con la base vectorial. Para conectar LanceDB alcanza con reescribir
// buscar, novedades y obtener con la misma firma, y poner DATOS_DE_PRUEBA en false.
import { fragmentosPrueba } from './fragmentos-prueba.ts'
import { instrumentos } from './instrumentos.ts'

export const DATOS_DE_PRUEBA: boolean = true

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

export type Filtros = { tickers?: string[]; desde?: string; hasta?: string }

// Al cargar la base real, las fichas se agregan igual: una fila por instrumento
const tabla: Fragmento[] = [
  ...fragmentosPrueba,
  ...instrumentos.map(
    (i): Fragmento => ({
      id: `ficha-${i.ticker}`, tickers: [i.ticker], tipo: 'ficha', fuente: 'Ficha propia', seccion: 'ficha',
      fecha: '', link: '', titulo: i.nombre, texto: i.ficha,
    }),
  ),
]

const cumple = (f: Fragmento, { tickers, desde, hasta }: Filtros) =>
  (!tickers || f.tickers.some((t) => tickers.includes(t))) &&
  (!desde || f.fecha >= desde) &&
  (!hasta || f.fecha <= hasta)

const palabras = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? [])

/**
 * Búsqueda por significado en un tipo de fragmento, del más al menos parecido a alguna consulta.
 * - Filtrar por ticker ANTES de buscar por vectores.
 * - Como mucho `porTicker` de cada uno: si no, un solo balance ocupa todos los lugares.
 * - No devolver los que no llegan al puntaje mínimo (a calibrar con datos reales).
 */
export async function buscar(
  tipo: 'documento' | 'ficha',
  consultas: string[],
  filtros: Filtros = {},
  porTicker = 3,
): Promise<Fragmento[]> {
  // Simulación: proporción de palabras de la consulta que aparecen en el texto
  const puntaje = (f: Fragmento) => {
    const texto = palabras(f.texto)
    return Math.max(
      ...consultas.map((c) => {
        const q = [...palabras(c)]
        return q.filter((p) => texto.has(p)).length / (q.length || 1)
      }),
    )
  }
  const usados = new Map<string, number>()
  return tabla
    .filter((f) => f.tipo === tipo && cumple(f, filtros))
    .map((f) => ({ f, p: puntaje(f) }))
    .filter(({ p }) => p >= 0.3)
    .sort((a, b) => b.p - a.p)
    .map(({ f }) => f)
    .filter((f) => {
      const entra = f.tickers.some((t) => (usados.get(t) ?? 0) < porTicker)
      if (entra) for (const t of f.tickers) usados.set(t, (usados.get(t) ?? 0) + 1)
      return entra
    })
}

/** Lo más reciente primero, con un solo fragmento por link */
export async function novedades(tipo: 'documento' | 'medio', filtros: Filtros = {}, limite = 8): Promise<Fragmento[]> {
  const porLink = new Map<string, Fragmento>()
  for (const f of tabla) {
    if (f.tipo === tipo && cumple(f, filtros) && !porLink.has(f.link)) porLink.set(f.link, f)
  }
  return [...porLink.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, limite)
}

export async function obtener(id: string): Promise<Fragmento | undefined> {
  return tabla.find((f) => f.id === id)
}
