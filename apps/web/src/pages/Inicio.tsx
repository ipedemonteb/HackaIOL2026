import { useEffect, useState, type FormEvent } from 'react'
import { FileText, Newspaper, Search, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  Chip,
  CotizacionTabla,
  EncabezadoSeccion,
  EstadoVacio,
  ErrorVisible,
  FragmentoItem,
  MarcaContexto,
  Pagina,
} from '@/components/piezas'
import {
  api,
  CLASE_LABEL,
  fmtFecha,
  type Cotizacion,
  type Fragmento,
  type Instrumento,
} from '@/lib/api'
import { Link } from '@/lib/router'

type ResultadoBusqueda = { instrumento: Instrumento; documentos: Fragmento[] }

const EJEMPLOS = [
  'La IA va a necesitar muchísima energía',
  'Demanda de electricidad de data centers',
  'Exportación de petróleo',
  'Gasto en publicidad',
]

const PASOS = [
  'Tu IA propone un activo y una cita del emisor.',
  'Buscamos esa cita, palabra por palabra, en el documento oficial.',
  'Si no está, no entra a la canasta y no se prepara la orden.',
]

export default function Inicio() {
  // Buscador por idea
  const [idea, setIdea] = useState('')
  const [consulta, setConsulta] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null)
  const [resultados, setResultados] = useState<ResultadoBusqueda[] | null>(null)

  // Temas
  const [instrumentos, setInstrumentos] = useState<Instrumento[] | null>(null)
  const [rubros, setRubros] = useState<string[]>([])
  const [errorTemas, setErrorTemas] = useState<string | null>(null)

  // Novedades
  const [docsOficiales, setDocsOficiales] = useState<Fragmento[] | null>(null)
  const [medios, setMedios] = useState<Fragmento[] | null>(null)
  const [errorNovedades, setErrorNovedades] = useState<string | null>(null)

  // Cotizar
  const [simbolos, setSimbolos] = useState('')
  const [mercado, setMercado] = useState('BCBA')
  const [cotizando, setCotizando] = useState(false)
  const [errorCotiza, setErrorCotiza] = useState<string | null>(null)
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[] | null>(null)

  useEffect(() => {
    let vigente = true
    api<{ rubros: string[]; instrumentos: Instrumento[] }>('/api/instrumentos')
      .then((r) => {
        if (!vigente) return
        setRubros(r.rubros ?? [])
        setInstrumentos(r.instrumentos ?? [])
      })
      .catch((e: unknown) => {
        if (vigente) setErrorTemas(e instanceof Error ? e.message : 'No se pudieron cargar los temas.')
      })
    api<{ novedades: Fragmento[] }>('/api/novedades?tipo=documento')
      .then((r) => {
        if (vigente) setDocsOficiales(r.novedades ?? [])
      })
      .catch((e: unknown) => {
        if (vigente) setErrorNovedades(e instanceof Error ? e.message : 'No se pudieron cargar las novedades.')
      })
    api<{ novedades: Fragmento[] }>('/api/novedades?tipo=medio')
      .then((r) => {
        if (vigente) setMedios(r.novedades ?? [])
      })
      .catch((e: unknown) => {
        if (vigente) setErrorNovedades(e instanceof Error ? e.message : 'No se pudieron cargar las novedades.')
      })
    return () => {
      vigente = false
    }
  }, [])

  const buscarTexto = async (texto: string) => {
    const q = texto.trim()
    if (q.length < 3) return
    setConsulta(q)
    setBuscando(true)
    setErrorBusqueda(null)
    try {
      const r = await api<{ resultados: ResultadoBusqueda[] }>(`/api/buscar?q=${encodeURIComponent(q)}`)
      setResultados(r.resultados ?? [])
    } catch (err) {
      setResultados(null)
      setErrorBusqueda(err instanceof Error ? err.message : 'No se pudo hacer la búsqueda.')
    } finally {
      setBuscando(false)
    }
  }

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    void buscarTexto(idea)
  }

  const cotizar = async (e: FormEvent) => {
    e.preventDefault()
    const lista = simbolos
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (lista.length === 0) {
      setErrorCotiza('Escribí al menos un símbolo.')
      setCotizaciones(null)
      return
    }
    setCotizando(true)
    setErrorCotiza(null)
    try {
      const qs = new URLSearchParams({ simbolos: lista.join(','), mercado })
      const r = await api<{ cotizaciones: Cotizacion[] }>(`/api/cotizaciones?${qs.toString()}`)
      setCotizaciones(r.cotizaciones ?? [])
    } catch (err) {
      setCotizaciones(null)
      setErrorCotiza(err instanceof Error ? err.message : 'No se pudieron traer las cotizaciones.')
    } finally {
      setCotizando(false)
    }
  }

  return (
    <Pagina className="gap-16">
      {/* Buscador por idea */}
      <section className="grid gap-10 pt-2 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-14 lg:pt-6">
        <div className="space-y-6">
          <div className="space-y-4">
            <h1 className="max-w-[20ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              Escribí una idea y mirá qué dicen los documentos de cada empresa.
            </h1>
            <p className="max-w-[60ch] text-base leading-relaxed text-muted-foreground">
              Buscamos en balances, avisos y prospectos de lo que opera IOL: acciones, CEDEARs, bonos, ONs y fondos.
              Las noticias de medios van aparte, como contexto.
            </p>
          </div>

          <form onSubmit={buscar} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Ej.: la IA va a necesitar muchísima energía"
                className="h-12 bg-card ps-10 text-base shadow-xs md:text-base"
                aria-label="Tu idea"
              />
            </div>
            <Button type="submit" className="h-12 px-6 text-base" disabled={buscando || idea.trim().length < 3}>
              {buscando ? <Spinner /> : null}
              Buscar
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Probá con</span>
            {EJEMPLOS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setIdea(t)
                  void buscarTexto(t)
                }}
                className="rounded-full border bg-card px-3 py-1 text-foreground/80 transition-colors hover:border-sello/40 hover:text-sello focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <aside className="self-start rounded-lg border bg-card p-5" aria-labelledby="titulo-regla">
          <h2 id="titulo-regla" className="text-sm font-semibold">
            La regla: sin prueba no hay orden
          </h2>
          <ol className="mt-4 space-y-4">
            {PASOS.map((paso, i) => (
              <li key={paso} className="flex gap-3 text-sm leading-snug">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-sello text-xs font-semibold text-sello tabular-nums">
                  {i + 1}
                </span>
                <span className="pt-0.5">{paso}</span>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
            Las notas de medios y nuestros resúmenes nunca cuentan como prueba.
          </p>
        </aside>
      </section>

      {/* Resultados */}
      {(buscando || errorBusqueda || resultados !== null) && (
        <section className="-mt-6 space-y-4" aria-live="polite">
          <ErrorVisible mensaje={errorBusqueda} />
          {buscando && (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
          {resultados !== null && !buscando && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-3">
                <h2 className="text-lg font-semibold tracking-tight">
                  {resultados.length === 0 ? 'Sin resultados' : `Relacionado con “${consulta}”`}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ordenado por parecido con tu búsqueda, no es un ranking
                </p>
              </div>
              {resultados.length === 0 ? (
                <EstadoVacio icono={<SearchX />} titulo="No encontramos documentos sobre eso">
                  Probá con otras palabras o con un rubro, por ejemplo “energía” o “petróleo”.
                </EstadoVacio>
              ) : (
                <div className="space-y-4">
                  {resultados.map(({ instrumento, documentos }) => (
                    <article key={instrumento.ticker} className="rounded-lg border bg-card">
                      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-5 py-3.5">
                        <h3 className="text-base font-semibold">
                          <Link
                            to={`/activo/${encodeURIComponent(instrumento.ticker)}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {instrumento.nombre}
                          </Link>
                        </h3>
                        <Chip>{instrumento.ticker}</Chip>
                        <span className="text-xs text-muted-foreground">
                          {CLASE_LABEL[instrumento.clase] ?? instrumento.clase}
                        </span>
                        {instrumento.rubros.map((r) => (
                          <span key={r} className="text-xs text-muted-foreground first-letter:uppercase">
                            {r}
                          </span>
                        ))}
                      </header>
                      <div className="px-5 py-4">
                        {documentos.length === 0 ? (
                          <p className="text-sm text-muted-foreground">Sin documentos para esta búsqueda.</p>
                        ) : (
                          <ul>
                            {documentos.map((f) => (
                              <FragmentoItem key={f.id} fragmento={f} recortarA={300} />
                            ))}
                          </ul>
                        )}
                      </div>
                      <footer className="border-t px-5 py-2.5 text-sm">
                        <Link
                          to={`/activo/${encodeURIComponent(instrumento.ticker)}`}
                          className="font-medium text-sello underline-offset-4 hover:underline"
                        >
                          Ver detalle de {instrumento.ticker}
                        </Link>
                      </footer>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Temas */}
      <section className="space-y-5">
        <EncabezadoSeccion
          titulo="Temas"
          texto="Lo que opera IOL agrupado por rubro. Tocá un activo para ver sus documentos y su precio."
        />
        <ErrorVisible mensaje={errorTemas} />
        {instrumentos === null && !errorTemas && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        )}
        {instrumentos !== null && rubros.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {rubros.map((rubro) => {
              const delRubro = instrumentos.filter((i) => i.rubros.includes(rubro))
              if (delRubro.length === 0) return null
              return (
                <div key={rubro} className="rounded-lg border bg-card">
                  <h3 className="flex items-baseline justify-between border-b px-4 py-3 text-sm font-semibold">
                    <span className="first-letter:uppercase">{rubro}</span>
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                      {delRubro.length === 1 ? '1 activo' : `${delRubro.length} activos`}
                    </span>
                  </h3>
                  <ul className="divide-y">
                    {delRubro.map((inst) => (
                      <li key={inst.ticker}>
                        <Link
                          to={`/activo/${encodeURIComponent(inst.ticker)}`}
                          className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 px-4 py-2.5 text-sm transition-colors hover:bg-secondary/60"
                        >
                          <span className="font-medium">{inst.nombre}</span>
                          <Chip>{inst.ticker}</Chip>
                          <span className="ms-auto text-xs text-muted-foreground">
                            {CLASE_LABEL[inst.clase] ?? inst.clase}
                            {inst.clase === 'licitacion' && inst.cierre && `, cierra el ${fmtFecha(inst.cierre)}`}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
        {instrumentos !== null && rubros.length === 0 && (
          <EstadoVacio titulo="Todavía no hay temas cargados" />
        )}
      </section>

      {/* Novedades */}
      <section className="space-y-5">
        <EncabezadoSeccion titulo="Novedades" texto="Lo más reciente primero. Documentos y medios, siempre por separado." />
        <ErrorVisible mensaje={errorNovedades} />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="rounded-lg border bg-card">
            <div className="space-y-1 border-b px-5 py-3.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="size-4 text-sello" aria-hidden />
                Documentos oficiales
              </h3>
              <p className="text-xs text-muted-foreground">Lo que informó cada emisor. Esto es lo que cuenta como prueba.</p>
            </div>
            <div className="px-5 py-4">
              {docsOficiales === null ? (
                !errorNovedades && <Skeleton className="h-32 w-full" />
              ) : docsOficiales.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin documentos oficiales recientes.</p>
              ) : (
                <ul>
                  {docsOficiales.map((f) => (
                    <FragmentoItem key={f.id} fragmento={f} />
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-dashed bg-card/50">
            <div className="space-y-1.5 border-b border-dashed px-5 py-3.5">
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Newspaper className="size-4 text-muted-foreground" aria-hidden />
                Medios
                <MarcaContexto />
              </h3>
              <p className="text-xs text-muted-foreground">Qué se está diciendo. Sirve para orientarse, nunca habilita una orden.</p>
            </div>
            <div className="px-5 py-4">
              {medios === null ? (
                !errorNovedades && <Skeleton className="h-32 w-full" />
              ) : medios.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin novedades de medios recientes.</p>
              ) : (
                <ul>
                  {medios.map((f) => (
                    <FragmentoItem key={f.id} fragmento={f} conMarca={false} />
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Cotizar */}
      <section className="space-y-5">
        <EncabezadoSeccion titulo="Cotizar" texto="Precio y puntas de uno o varios activos, en vivo desde IOL." />
        <form onSubmit={cotizar} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
          <div className="flex min-w-56 flex-1 flex-col gap-1.5">
            <Label htmlFor="cotiza-simbolos">Símbolos (separados por coma)</Label>
            <Input
              id="cotiza-simbolos"
              value={simbolos}
              onChange={(e) => setSimbolos(e.target.value)}
              placeholder="GGAL, YPFD"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Mercado</Label>
            <Select value={mercado} onValueChange={(v) => v && setMercado(String(v))}>
              <SelectTrigger className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BCBA">BCBA</SelectItem>
                <SelectItem value="NYSE">NYSE</SelectItem>
                <SelectItem value="NASDAQ">NASDAQ</SelectItem>
                <SelectItem value="AMEX">AMEX</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={cotizando || !simbolos.trim()}>
            {cotizando ? <Spinner /> : null}
            Cotizar
          </Button>
        </form>
        <ErrorVisible mensaje={errorCotiza} />
        {cotizando && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> Buscando cotizaciones…
          </p>
        )}
        {cotizaciones !== null && !cotizando && <CotizacionTabla cotizaciones={cotizaciones} />}
      </section>
    </Pagina>
  )
}

