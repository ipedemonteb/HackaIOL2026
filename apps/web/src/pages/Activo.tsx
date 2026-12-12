import { useCallback, useEffect, useState } from 'react'
import { FileText, Newspaper, RefreshCw, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { GraficoPrecio } from '@/components/graficos'
import { Chip, EstadoVacio, ErrorVisible, FragmentoItem, MarcaContexto, Pagina, Variacion, Volver } from '@/components/piezas'
import {
  api,
  apiCache,
  CLASE_LABEL,
  ErrorApi,
  fmtFechaHora,
  fmtNumero,
  type Cotizacion,
  type Fragmento,
  type Instrumento,
} from '@/lib/api'

type Detalle = {
  instrumento: Instrumento
  documentos: Fragmento[]
  medios: Fragmento[]
}

export default function Activo({ ticker }: { ticker: string }) {
  const [datos, setDatos] = useState<Detalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  // La cotización viene aparte para no frenar la página esperando a IOL
  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null)
  const [refrescando, setRefrescando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    setStatus(null)
    try {
      setDatos(await apiCache<Detalle>(`/api/instrumentos/${encodeURIComponent(ticker)}`, 60_000))
    } catch (e) {
      if (e instanceof ErrorApi) setStatus(e.status)
      setError(e instanceof Error ? e.message : 'No se pudo cargar este activo.')
      setDatos(null)
    } finally {
      setCargando(false)
    }
  }, [ticker])

  const conPrecio = datos?.instrumento.simbolo && datos.instrumento.clase !== 'fondo' ? datos.instrumento : null
  const simbolo = conPrecio?.simbolo ?? null
  const mercado = conPrecio?.mercado ?? 'BCBA'

  const cotizar = useCallback(
    async (esRefresco = false) => {
      if (!simbolo) return
      setRefrescando(true)
      const qs = new URLSearchParams({ simbolos: simbolo, mercado })
      const path = `/api/cotizaciones?${qs.toString()}`
      try {
        const r = esRefresco ? await api<{ cotizaciones: Cotizacion[] }>(path) : await apiCache<{ cotizaciones: Cotizacion[] }>(path)
        setCotizacion(r.cotizaciones[0] ?? null)
      } catch (e) {
        setCotizacion({ simbolo, mercado, error: e instanceof Error ? e.message : 'No se pudo cotizar.' })
      } finally {
        setRefrescando(false)
      }
    },
    [simbolo, mercado],
  )

  useEffect(() => {
    void cargar()
  }, [cargar])

  useEffect(() => {
    void cotizar()
  }, [cotizar])

  if (cargando) {
    return (
      <Pagina className="gap-8">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-1/2" />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
          <Skeleton className="h-56 w-full" />
        </div>
      </Pagina>
    )
  }

  if (!datos) {
    return (
      <Pagina className="max-w-3xl gap-6">
        <Volver to="/">Explorar</Volver>
        {status === 404 ? (
          <EstadoVacio icono={<SearchX />} titulo="No existe este activo">
            No encontramos “{ticker}” entre los activos cargados.
          </EstadoVacio>
        ) : (
          <div className="space-y-3">
            <p className="font-medium">No se pudo mostrar este activo.</p>
            <ErrorVisible mensaje={error} />
            <Button variant="outline" size="sm" className="w-fit" onClick={() => void cargar()}>
              <RefreshCw />
              Reintentar
            </Button>
          </div>
        )}
      </Pagina>
    )
  }

  const { instrumento, documentos, medios } = datos

  return (
    <Pagina className="gap-8">
      <Volver to="/">Explorar</Volver>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <Chip>{instrumento.ticker}</Chip>
          <span>{CLASE_LABEL[instrumento.clase] ?? instrumento.clase}</span>
          {instrumento.rubros.map((r) => (
            <span key={r} className="first-letter:uppercase">
              {r}
            </span>
          ))}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{instrumento.nombre}</h1>
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-10">
          {instrumento.ficha && (
            <div className="rounded-lg bg-secondary/70 px-5 py-4">
              <p className="max-w-[70ch] text-sm leading-relaxed">{instrumento.ficha}</p>
              <p className="mt-2 text-xs text-muted-foreground">Resumen propio, no es prueba</p>
            </div>
          )}

          {instrumento.simbolo && instrumento.clase !== 'fondo' && (
            <section className="space-y-4">
              <h2 className="text-lg font-semibold tracking-tight">Precio</h2>
              <div className="rounded-lg border bg-card p-4">
                <GraficoPrecio simbolo={instrumento.simbolo} mercado={instrumento.mercado ?? 'BCBA'} />
              </div>
            </section>
          )}

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <FileText className="size-4.5 text-sello" aria-hidden />
              Documentos oficiales
            </h2>
            {documentos.length === 0 ? (
              <EstadoVacio titulo="Sin documentos oficiales cargados" />
            ) : (
              <div className="rounded-lg border bg-card px-5 py-4">
                <ul>
                  {documentos.map((f) => (
                    <FragmentoItem key={f.id} fragmento={f} />
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
              <Newspaper className="size-4.5 text-muted-foreground" aria-hidden />
              Medios
              <MarcaContexto />
            </h2>
            {medios.length === 0 ? (
              <p className="rounded-lg border border-dashed px-5 py-4 text-sm text-muted-foreground">
                Sin novedades de medios.
              </p>
            ) : (
              <div className="rounded-lg border border-dashed bg-card/50 px-5 py-4">
                <ul>
                  {medios.map((f) => (
                    <FragmentoItem key={f.id} fragmento={f} conMarca={false} />
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <aside className="rounded-lg border bg-card lg:sticky lg:top-24" aria-labelledby="titulo-cotizacion">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <h2 id="titulo-cotizacion" className="text-sm font-semibold">
              Cotización
            </h2>
            <Button variant="ghost" size="sm" onClick={() => void cotizar(true)} disabled={refrescando || !conPrecio}>
              {refrescando ? <Spinner /> : <RefreshCw />}
              Actualizar
            </Button>
          </div>
          <div className="px-5 py-4">
            {!conPrecio ? (
              <p className="text-sm text-muted-foreground">Sin cotización de mercado para este activo.</p>
            ) : cotizacion === null ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <PanelCotizacion cotizacion={cotizacion} />
            )}
          </div>
        </aside>
      </div>
    </Pagina>
  )
}

function PanelCotizacion({ cotizacion: c }: { cotizacion: Cotizacion }) {
  if ('error' in c) {
    return (
      <div className="space-y-1 text-sm">
        <p className="font-medium">
          {c.simbolo} <span className="font-normal text-muted-foreground">{c.mercado}</span>
        </p>
        <p className="text-destructive">{c.error}</p>
      </div>
    )
  }
  if (c.precio === null) {
    return <p className="text-sm text-muted-foreground">IOL no tiene precio de {c.simbolo} hoy.</p>
  }
  const filas: [string, string][] = [
    ['Punta compradora', fmtNumero(c.mejor_compra)],
    ['Punta vendedora', fmtNumero(c.mejor_venta)],
    ['Máximo', fmtNumero(c.maximo)],
    ['Mínimo', fmtNumero(c.minimo)],
    ['Cierre anterior', fmtNumero(c.cierre_anterior)],
    ['Volumen', fmtNumero(c.volumen, 0)],
  ]
  return (
    <div className="space-y-4 tabular-nums">
      <div>
        <p className="text-xs text-muted-foreground">
          {c.simbolo} en {c.mercado}
        </p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl font-semibold tracking-tight">{fmtNumero(c.precio)}</span>
          <span className="text-sm text-muted-foreground">{c.moneda ?? ''}</span>
        </p>
        <p className="mt-0.5 text-sm">
          <Variacion valor={c.variacion_dia_pct} /> <span className="text-muted-foreground">en el día</span>
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t pt-4 text-sm">
        {filas.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Dato de IOL, {fmtFechaHora(c.hora)}</p>
    </div>
  )
}
