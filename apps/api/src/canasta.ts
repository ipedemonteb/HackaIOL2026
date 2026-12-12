import { randomBytes } from 'node:crypto'
import { borrar, guardar, leerTodos } from './almacen.ts'
import { buscarInstrumento } from './instrumentos.ts'
import { obtener, type Fragmento, type Posterior } from './evidencia.ts'

/** Error esperable, con un motivo que la IA le puede contar al usuario */
export class Rechazo extends Error {}

export type Relacion = 'a favor' | 'en contra'
export type Prueba = Pick<Fragmento, 'titulo' | 'fuente' | 'fecha' | 'link'> & {
  ticker: string
  nombre: string
  relacion: Relacion
  cita: string
  /** Se calcula al mostrar (conPosterior), no se guarda en la canasta: puede salir otro balance después */
  posterior?: Posterior
}
export type Evento = { hora: string; tipo: 'agregada' | 'quitada' | 'editada' | 'rechazada' | 'orden_preparada' | 'orden_enviada' | 'orden_vencida' | 'orden_sin_respuesta'; ticker: string | null; detalle: string }
export type Canasta = {
  id: string
  /** La idea del usuario, en sus palabras, si la IA la mandó */
  idea: string | null
  creada: string
  actualizada: string
  pruebas: Prueba[]
  eventos: Evento[]
  /** Cuenta de IOL (sub) de quien la creó. Sin login en el MCP (?clave=), el primero que la abre en la web */
  dueno?: string
}

/** La canasta existe pero es de otra persona */
export class Ajena extends Rechazo {}

const canastas = new Map(leerTodos<Canasta>('canasta:').map((c) => [c.id, c]))
/** Si la eliminaron mientras otro pedido la usaba, no se vuelve a guardar */
const persistir = (c: Canasta) => {
  if (canastas.get(c.id) === c) guardar(`canasta:${c.id}`, c)
}

const MINIMO_CITA = 40
const normalizar = (s: string) =>
  s.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()
/** Los PDF traen palabras partidas ("pu rchasing") y la IA las corrige al citar: se compara sin espacios */
const sinEspacios = (s: string) => normalizar(s).replace(/ /g, '')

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
  if (!sinEspacios(fragmento.texto).includes(sinEspacios(cita))) {
    throw new Rechazo('La cita no aparece en el documento. Tiene que ser textual, en el idioma original.')
  }
}

export function verCanasta(id: string): Canasta {
  const canasta = canastas.get(id)
  if (!canasta) throw new Rechazo('Esa canasta no existe. Agregá algo con su cita para crear una.')
  return canasta
}

export function anotar(canasta: Canasta, evento: Omit<Evento, 'hora'>) {
  canasta.actualizada = new Date().toISOString()
  canasta.eventos.push({ hora: canasta.actualizada, ...evento })
  persistir(canasta)
}

/** Controla que sea de quien la pide. Sin usuario (MCP con ?clave=) no se controla */
export function canastaDe(id: string, usuario: string | undefined): Canasta {
  const canasta = verCanasta(id)
  if (!usuario) return canasta
  if (!canasta.dueno) {
    canasta.dueno = usuario
    persistir(canasta)
  }
  if (canasta.dueno !== usuario) throw new Ajena('Esta canasta es de otra persona.')
  return canasta
}

/** Para gestionar: con ?clave= (sin usuario) solo alcanza a las que no tienen dueño */
export function canastaPropia(id: string, usuario: string | undefined): Canasta {
  if (!usuario && verCanasta(id).dueno) throw new Ajena('Esta canasta es de otra persona.')
  return canastaDe(id, usuario)
}

export function cambiarIdea(id: string, usuario: string | undefined, idea: string): Canasta {
  const canasta = canastaPropia(id, usuario)
  const anterior = canasta.idea
  canasta.idea = idea.trim()
  anotar(canasta, { tipo: 'editada', ticker: null, detalle: `Idea: "${canasta.idea}"${anterior ? ` (antes: "${anterior}")` : ''}` })
  return canasta
}

/** Saca una cita, o todas las de ese ticker si no se indica cuál */
export function quitar(id: string, usuario: string | undefined, ticker: string, cita?: string): Canasta {
  const canasta = canastaPropia(id, usuario)
  const t = ticker.trim().toUpperCase()
  const sale = (p: Prueba) => p.ticker.toUpperCase() === t && (cita === undefined || sinEspacios(p.cita) === sinEspacios(cita))
  const quedan = canasta.pruebas.filter((p) => !sale(p))
  const quitadas = canasta.pruebas.length - quedan.length
  if (!quitadas) throw new Rechazo(cita === undefined ? `${t} no está en la canasta.` : `Esa cita de ${t} no está en la canasta.`)
  canasta.pruebas = quedan
  anotar(canasta, { tipo: 'quitada', ticker: t, detalle: quitadas === 1 ? 'Se quitó 1 cita.' : `Se quitaron ${quitadas} citas.` })
  return canasta
}

/** Todas o ninguna: si una no existe o es de otra persona, no se elimina nada */
export function eliminar(ids: string[], usuario: string | undefined): Canasta[] {
  const lista = [...new Set(ids)].map((id) => canastaPropia(id, usuario))
  for (const { id } of lista) {
    canastas.delete(id)
    borrar(`canasta:${id}`)
  }
  return lista
}

/** Sin usuario (MCP con ?clave=), las que no tienen dueño */
export const canastasDe = (usuario: string | undefined) =>
  [...canastas.values()].filter((c) => c.dueno === usuario).sort((a, b) => b.actualizada.localeCompare(a.actualizada))

export async function agregar(datos: {
  usuario?: string
  canastaId?: string
  idea?: string
  ticker: string
  relacion: Relacion
  fragmentoId: string
  cita: string
}): Promise<Canasta> {
  const existente = datos.canastaId ? canastaDe(datos.canastaId, datos.usuario) : undefined
  let fragmento: Fragmento | undefined
  let instrumento
  try {
    instrumento = buscarInstrumento(datos.ticker)
    if (!instrumento) throw new Rechazo(`${datos.ticker} no está cargado.`)
    fragmento = await obtener(datos.fragmentoId)
    if (existente) verCanasta(existente.id) // la pudieron eliminar mientras tanto
    verificarCita(fragmento, instrumento.ticker, datos.cita)
  } catch (err) {
    if (existente && err instanceof Rechazo) {
      anotar(existente, { tipo: 'rechazada', ticker: datos.ticker.toUpperCase(), detalle: err.message })
    }
    throw err
  }
  const { ticker, nombre } = instrumento
  const { titulo, fuente, fecha, link } = fragmento!

  const ahora = new Date().toISOString()
  const canasta: Canasta = existente ?? {
    id: randomBytes(6).toString('base64url'), idea: null, creada: ahora, actualizada: ahora, pruebas: [], eventos: [], dueno: datos.usuario,
  }
  canastas.set(canasta.id, canasta)
  if (datos.idea?.trim()) canasta.idea = datos.idea.trim()
  const cita = normalizar(datos.cita)
  canasta.pruebas = canasta.pruebas.filter((p) => !(p.ticker === ticker && p.link === link && p.cita === cita))
  canasta.pruebas.push({ ticker, nombre, relacion: datos.relacion, cita, titulo, fuente, fecha, link })
  anotar(canasta, { tipo: 'agregada', ticker, detalle: `${datos.relacion}: "${cita.slice(0, 120)}${cita.length > 120 ? '…' : ''}" (${titulo})` })
  return canasta
}
