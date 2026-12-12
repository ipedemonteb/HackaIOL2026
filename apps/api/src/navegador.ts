// Cookies de la web: la sesión de cada persona y la marca de que un login empezó en este navegador.
import type { Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { PUBLIC_URL } from './config.ts'
import { sesionDeToken, type SesionIol } from './iol-mcp.ts'

const SEGURA = PUBLIC_URL.startsWith('https://')

/** Los accesos de la web no sirven en el MCP, ni los de una IA en la web: así una IA no puede confirmar órdenes */
export const PREFIJO_WEB = 'web_'

export const sesionDe = (c: Context): SesionIol | undefined => {
  const sid = getCookie(c, 'sid')
  return sid?.startsWith(PREFIJO_WEB) ? sesionDeToken(sid) : undefined
}

export const guardarSesion = (c: Context, token: string) =>
  setCookie(c, 'sid', token, { httpOnly: true, sameSite: 'Lax', secure: SEGURA, path: '/', maxAge: 60 * 60 * 24 * 7 })

/** Manda al login de IOL y deja una marca: sin ella, alguien podría pasarle su link a otro y quedarse con su cuenta */
export function irAlLogin(c: Context, url: URL) {
  setCookie(c, `login_${url.searchParams.get('state')}`, '1', {
    httpOnly: true, sameSite: 'Lax', secure: SEGURA, path: '/api/iol/callback', maxAge: 15 * 60,
  })
  return c.redirect(url.href)
}

export const empezoAca = (c: Context, state: string | undefined) => !!state && getCookie(c, `login_${state}`) === '1'
