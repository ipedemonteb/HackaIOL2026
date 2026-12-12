// Embeddings por API (Cloudflare Workers AI). Carga, documentos nuevos y preguntas usan este mismo modelo:
// si cambia el modelo o el formato del encabezado, hay que rehacer la base. Detalle en docs/deploy.md.
const MODELO = '@cf/google/embeddinggemma-2'
const LOTE = 100
export const DIMENSIONES = 768

/**
 * Puntaje mínimo (similitud coseno) para considerar que hay evidencia. Medido con los datos reales:
 * los temas ajenos llegan a 0,63 en documentos y 0,57 en fichas; los presentes pasan de 0,69 y 0,60.
 */
export const PUNTAJE_MINIMO = { documento: 0.68, ficha: 0.6 }

type Respuesta = { result?: { data: { index: number; embedding: number[] }[] }; errors?: { message: string }[] }

async function embeber(textos: string[]): Promise<number[][]> {
  const { CLOUDFLARE_ACCOUNT_ID: cuenta, CLOUDFLARE_API_TOKEN: token } = process.env
  if (!cuenta || !token) throw new Error('Faltan CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN')
  const vectores: number[][] = []
  for (let i = 0; i < textos.length; i += LOTE) {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cuenta}/ai/run/${MODELO}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input: textos.slice(i, i + LOTE) }),
      signal: AbortSignal.timeout(30_000),
    })
    const { result, errors } = (await res.json()) as Respuesta
    if (!res.ok || !result) throw new Error(`Embeddings ${res.status}: ${errors?.map((e) => e.message).join(' ')}`)
    vectores.push(...result.data.sort((a, b) => a.index - b.index).map((d) => d.embedding))
  }
  return vectores
}

export const embeberConsultas = (consultas: string[]) => embeber(consultas.map((q) => `task: search result | query: ${q}`))

/** El encabezado da contexto al modelo; lo que se guarda para citar es solo el texto. */
export const embeberFragmentos = (fragmentos: { empresa: string; fuente: string; seccion: string; texto: string }[]) =>
  embeber(fragmentos.map((f) => `title: ${f.empresa} | ${f.fuente} | ${f.seccion} | text: ${f.texto}`))
