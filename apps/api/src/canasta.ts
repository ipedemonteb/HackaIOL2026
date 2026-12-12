import { randomBytes } from 'node:crypto'
import { buscarInstrumento } from './instrumentos.ts'
import { obtener, type Fragmento } from './evidencia.ts'

/** Error esperable, con un motivo que la IA le puede contar al usuario */
export class Rechazo extends Error {}

export type Relacion = 'a favor' | 'en contra'
export type Prueba = Pick<Fragmento, 'titulo' | 'fuente' | 'fecha' | 'link'> & {
  ticker: string
  nombre: string
  relacion: Relacion
  cita: string
}
export type Canasta = { id: string; pruebas: Prueba[] }

// En memoria: se pierde al reiniciar el servidor
const canastas = new Map<string, Canasta>()

const MINIMO_CITA = 40
const normalizar = (s: string) =>
  s.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()

/** Regla central del producto: sin cita literal de un documento oficial del emisor, no entra. */
export function verificarCita(fragmento: Fragmento | undefined, ticker: string, cita: string): void {
  if (!fragmento) throw new Rechazo('Ese fragmento no existe en la base.')
  if (fragmento.tipo !== 'documento') {
    const origen = fragmento.tipo === 'medio' ? 'un medio' : 'una ficha escrita por nosotros'
    throw new Rechazo(`La cita viene de ${origen}. Es contexto: solo vale un documento oficial de quien emite.`)
  }
  if (!fragmento.tickers.includes(ticker)) throw new Rechazo(`Ese documento no es de ${ticker}.`)
  const limpia = normalizar(cita)
  if (limpia.length < MINIMO_CITA) throw new Rechazo(`La cita es muy corta: mínimo ${MINIMO_CITA} caracteres.`)
  if (!normalizar(fragmento.texto).includes(limpia)) {
    throw new Rechazo('La cita no aparece en el documento. Tiene que ser textual, en el idioma original.')
  }
}

export function verCanasta(id: string): Canasta {
  const canasta = canastas.get(id)
  if (!canasta) throw new Rechazo('Esa canasta no existe. Agregá algo con su cita para crear una.')
  return canasta
}

export async function agregar(datos: {
  canastaId?: string
  ticker: string
  relacion: Relacion
  fragmentoId: string
  cita: string
}): Promise<Canasta> {
  const instrumento = buscarInstrumento(datos.ticker)
  if (!instrumento) throw new Rechazo(`${datos.ticker} no está cargado.`)
  const { ticker, nombre } = instrumento
  const fragmento = await obtener(datos.fragmentoId)
  verificarCita(fragmento, ticker, datos.cita)
  const { titulo, fuente, fecha, link } = fragmento!

  const canasta = datos.canastaId
    ? verCanasta(datos.canastaId)
    : { id: randomBytes(6).toString('base64url'), pruebas: [] }
  const cita = normalizar(datos.cita)
  canasta.pruebas = canasta.pruebas.filter((p) => !(p.ticker === ticker && p.link === link && p.cita === cita))
  canasta.pruebas.push({ ticker, nombre, relacion: datos.relacion, cita, titulo, fuente, fecha, link })
  canastas.set(canasta.id, canasta)
  return canasta
}
