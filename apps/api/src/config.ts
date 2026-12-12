// Direcciones públicas y clave del equipo. Detalle en docs/deploy.md.
import { createHash, timingSafeEqual } from 'node:crypto'

// Render define RENDER_EXTERNAL_URL solo; en local quedan los puertos de desarrollo
const deploy = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL
export const PUBLIC_URL = deploy || `http://localhost:${process.env.PORT || 3001}`
export const WEB_URL = process.env.WEB_URL || deploy || 'http://localhost:5173'

const TEAM_KEY = process.env.TEAM_KEY
if (deploy && !TEAM_KEY) throw new Error('Falta TEAM_KEY: sin clave, cualquiera podría operar con la cuenta de IOL')

const hash = (s: string) => createHash('sha256').update(s).digest()

/** En local, sin TEAM_KEY configurada, todo queda abierto. */
export const claveValida = (clave: string | undefined) =>
  !TEAM_KEY || (clave !== undefined && timingSafeEqual(hash(clave), hash(TEAM_KEY)))
