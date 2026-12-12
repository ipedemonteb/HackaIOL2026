import type { NewsRecord } from '../types.ts'

type Secciones = NonNullable<NewsRecord['secciones']>
type Regla = [nombre: Secciones[number]['nombre'], inicio: RegExp, fin: RegExp]

const SEP = '[\\s.:–—-]*'
const item = (n: string, titulo = '') => `^\\s*item\\s*${n}${titulo ? `${SEP}${titulo}` : '\\b'}`
const re = (...partes: string[]) => new RegExp(partes.join('|'), 'gim')

const REGLAS: Record<string, Regla[]> = {
  '10-K': [
    ['negocio', re(item('1', '(?:description of )?(?:the |our )?business')), re(item('1a'))],
    ['riesgos', re(item('1a', 'risk factors')), re(item('1b'), item('1c'), item('2'))],
    ['resultados', re(item('7', 'management')), re(item('7a'), item('8'))],
  ],
  '10-Q': [['resultados', re(item('2', 'management')), re(item('3'), item('4'))]],
  '20-F': [
    ['negocio', re(item('4', 'information on')), re(item('4a'), item('5'))],
    ['riesgos', re(`^\\s*(?:item\\s*)?(?:3${SEP})?\\(?d?\\)?${SEP}risk factors\\s*$`), re(item('4'))],
    ['resultados', re(item('5', 'operating and financial')), re(item('6'))],
  ],
}

/** Separa por los títulos "Item N". Del índice y las menciones sueltas quedan tramos cortos: gana el más largo. */
export function seccionesSec(form: string, texto: string): Secciones {
  return (REGLAS[form] ?? []).flatMap(([nombre, inicio, fin]) => {
    const fines = [...texto.matchAll(fin)].map((m) => m.index)
    let mejor = ''
    for (const m of texto.matchAll(inicio)) {
      const desde = m.index + m[0].length
      const hasta = fines.find((f) => f >= desde)
      if (hasta !== undefined && hasta - desde > mejor.length) mejor = texto.slice(desde, hasta)
    }
    return mejor.length > 3_000 ? [{ nombre, texto: mejor.trim() }] : []
  })
}
