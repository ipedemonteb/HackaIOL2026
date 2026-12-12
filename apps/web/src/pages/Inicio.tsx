import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { FileText, Newspaper, Search, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  Chip,
  EstadoVacio,
  ErrorVisible,
  FragmentoItem,
  LinkFuente,
  MarcaContexto,
  Pagina,
} from '@/components/piezas'
import {
  api,
  apiCache,
  CLASE_LABEL,
  fmtFecha,
  type Fragmento,
  type Instrumento,
} from '@/lib/api'
import { Link } from '@/lib/router'
import { cn } from '@/lib/utils'

type ResultadoBusqueda = { instrumento: Instrumento; documentos: Fragmento[] }

const EJEMPLOS = [
  'La IA va a necesitar muchísima energía',
  'Demanda de electricidad de data centers',
  'Exportación de petróleo',
  'Gasto en publicidad',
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

  useEffect(() => {
    let vigente = true
    apiCache<{ rubros: string[]; instrumentos: Instrumento[] }>('/api/instrumentos', 300_000)
      .then((r) => {
        if (!vigente) return
        setRubros(r.rubros ?? [])
        setInstrumentos(r.instrumentos ?? [])
      })
      .catch((e: unknown) => {
        if (vigente) setErrorTemas(e instanceof Error ? e.message : 'No se pudieron cargar los temas.')
      })
    apiCache<{ novedades: Fragmento[] }>('/api/novedades?tipo=documento', 60_000)
      .then((r) => {
        if (vigente) setDocsOficiales(r.novedades ?? [])
      })
      .catch((e: unknown) => {
        if (vigente) setErrorNovedades(e instanceof Error ? e.message : 'No se pudieron cargar las novedades.')
      })
    apiCache<{ novedades: Fragmento[] }>('/api/novedades?tipo=medio', 60_000)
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

  return (
    <Pagina className="gap-16">
      {/* Buscador por idea */}
      <section className="pt-2 lg:pt-6">
        <div className="max-w-3xl space-y-6">
          <div className="space-y-3">
            <h1 className="max-w-[20ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              Buscá por idea en los documentos de cada emisor
            </h1>
            <p className="max-w-[60ch] text-muted-foreground">
              Cada resultado cita un documento oficial, con fecha y link. Las notas de medios son contexto, no prueba.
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
                {resultados.length > 0 && (
                  <p className="text-xs text-muted-foreground">Ordenado por relación con tu búsqueda</p>
                )}
              </div>
              {resultados.length === 0 ? (
                <EstadoVacio icono={<SearchX />} titulo="No encontramos esto en los documentos cargados">
                  Buscamos solo en los documentos de los emisores que tenemos. Probá con otras palabras.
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
        <h2 className="text-xl font-semibold tracking-tight">Temas</h2>
        <ErrorVisible mensaje={errorTemas} />
        {instrumentos === null && !errorTemas && <Skeleton className="h-48 w-full" />}
        {instrumentos !== null && rubros.length > 0 && (
          <div className="divide-y rounded-lg border bg-card">
            {rubros.map((rubro) => {
              const delRubro = instrumentos.filter((i) => i.rubros.includes(rubro))
              if (delRubro.length === 0) return null
              return (
                <div key={rubro} className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <h3 className="pt-1.5 text-sm font-semibold first-letter:uppercase">{rubro}</h3>
                  <ul className="flex flex-wrap gap-2">
                    {delRubro.map((inst) => (
                      <li key={inst.ticker}>
                        <Link
                          to={`/activo/${encodeURIComponent(inst.ticker)}`}
                          title={CLASE_LABEL[inst.clase] ?? inst.clase}
                          className="inline-flex items-baseline gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors hover:border-sello/40 hover:bg-sello-suave/50"
                        >
                          <span className="font-medium">{inst.nombre}</span>
                          <span className="text-xs text-muted-foreground">
                            {inst.ticker} · {CLASE_LABEL[inst.clase] ?? inst.clase}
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
        <h2 className="text-xl font-semibold tracking-tight">Novedades</h2>
        <ErrorVisible mensaje={errorNovedades} />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <ColumnaNovedades
            titulo="Documentos oficiales"
            icono={<FileText className="size-4 text-sello" aria-hidden />}
            items={docsOficiales}
            error={!!errorNovedades}
            vacio="Sin documentos oficiales recientes."
          />
          <ColumnaNovedades
            titulo="Medios"
            icono={<Newspaper className="size-4 text-muted-foreground" aria-hidden />}
            extra={<MarcaContexto />}
            items={medios}
            error={!!errorNovedades}
            vacio="Sin novedades de medios recientes."
            punteada
          />
        </div>
      </section>
    </Pagina>
  )
}


const POR_PAGINA = 5

function ColumnaNovedades({
  titulo,
  icono,
  extra,
  items,
  error,
  vacio,
  punteada = false,
}: {
  titulo: string
  icono: ReactNode
  extra?: ReactNode
  items: Fragmento[] | null
  error: boolean
  vacio: string
  punteada?: boolean
}) {
  const [todos, setTodos] = useState(false)
  const visibles = items && !todos ? items.slice(0, POR_PAGINA) : items
  return (
    <div className={cn('rounded-lg border bg-card', punteada && 'border-dashed bg-card/50')}>
      <div className={cn('flex flex-wrap items-center gap-2 border-b px-5 py-3.5', punteada && 'border-dashed')}>
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          {icono}
          {titulo}
        </h3>
        {items && items.length > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">{items.length}</span>
        )}
        {extra && <span className="ms-auto">{extra}</span>}
      </div>
      <div className="px-5">
        {items === null ? (
          !error && (
            <div className="space-y-3 py-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          )
        ) : items.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">{vacio}</p>
        ) : (
          <ul className={cn('divide-y', punteada && 'divide-dashed')}>
            {visibles!.map((f) => (
              <NovedadItem key={f.id} fragmento={f} />
            ))}
          </ul>
        )}
      </div>
      {items && items.length > POR_PAGINA && (
        <div className={cn('border-t px-5 py-2', punteada && 'border-dashed')}>
          <Button variant="ghost" size="sm" className="-ms-2.5" onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver las ${items.length}`}
          </Button>
        </div>
      )}
    </div>
  )
}

/** Títulos de CNV/BYMA vienen en mayúsculas: los pasamos a oración. */
function tituloLegible(t: string) {
  if (t !== t.toUpperCase() || !/\p{Lu}/u.test(t)) return t
  const bajo = t.toLowerCase()
  return bajo.charAt(0).toUpperCase() + bajo.slice(1)
}

function NovedadItem({ fragmento: f }: { fragmento: Fragmento }) {
  const esDocumento = f.tipo === 'documento'
  return (
    <li className="space-y-2 py-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground/80">{f.fuente}</span>
        {f.seccion && <span className="first-letter:uppercase">{f.seccion}</span>}
        <span aria-hidden>·</span>
        <time dateTime={f.fecha}>{fmtFecha(f.fecha)}</time>
        {f.tickers.length > 0 && (
          <span className="ms-auto flex flex-wrap gap-1">
            {f.tickers.map((t) => (
              <Link
                key={t}
                to={`/activo/${encodeURIComponent(t)}`}
                className="rounded border px-1.5 py-0.5 text-[11px] leading-none font-medium text-foreground/80 transition-colors hover:border-sello/40 hover:text-sello"
              >
                {t}
              </Link>
            ))}
          </span>
        )}
      </div>
      <h4 className="line-clamp-2 text-[15px] leading-snug font-semibold text-balance">{tituloLegible(f.titulo)}</h4>
      {f.texto && (
        <p
          className={cn(
            'line-clamp-3',
            esDocumento
              ? 'border-s-2 border-sello/30 ps-3 font-serif text-[14.5px] leading-[1.55] text-foreground/80'
              : 'text-sm leading-relaxed text-muted-foreground',
          )}
        >
          {f.texto}
        </p>
      )}
      {f.link && (
        <div className="text-xs">
          <LinkFuente href={f.link}>{esDocumento ? 'Abrir documento' : 'Abrir nota'}</LinkFuente>
        </div>
      )}
    </li>
  )
}
