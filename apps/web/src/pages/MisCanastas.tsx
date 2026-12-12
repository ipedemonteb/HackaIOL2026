import { useEffect, useState } from 'react'
import { Check, ChevronRight, Copy, FileCheck2, RefreshCw, ShoppingBasket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Chip, EstadoVacio, ErrorVisible, LoginNecesario, Pagina } from '@/components/piezas'
import { api, ErrorApi, fmtFechaHora } from '@/lib/api'
import { Link } from '@/lib/router'

type CanastaResumen = {
  id: string
  idea: string | null
  creada: string
  actualizada: string
  pruebas: number
  a_favor: number
  tickers: string[]
  ordenes: number
}

const EJEMPLO = 'Armame una canasta sobre la demanda de energía de los data centers, con citas de documentos oficiales.'
const MAX_TICKERS = 6

export default function MisCanastas() {
  const [canastas, setCanastas] = useState<CanastaResumen[] | null>(null)
  const [cargando, setCargando] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cargar = () => {
    setCargando(true)
    setError(null)
    setStatus(null)
    api<{ canastas: CanastaResumen[] }>('/api/canastas')
      .then((r) => setCanastas(r.canastas ?? []))
      .catch((e: unknown) => {
        if (e instanceof ErrorApi) setStatus(e.status)
        setError(e instanceof Error ? e.message : 'No se pudieron cargar tus canastas.')
        setCanastas(null)
      })
      .finally(() => setCargando(false))
  }

  useEffect(() => {
    cargar()
  }, [])

  const hay = !cargando && canastas !== null && canastas.length > 0

  return (
    <Pagina className="max-w-5xl gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Mis canastas</h1>
          <p className="max-w-prose text-sm text-muted-foreground">
            Cada canasta junta una idea tuya con citas verificadas en documentos de los emisores. Las arma tu IA; acá las
            seguís.
          </p>
        </div>
        {hay && (
          <Button variant="ghost" size="sm" onClick={cargar}>
            <RefreshCw />
            Actualizar
          </Button>
        )}
      </header>

      {cargando && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      )}

      {!cargando && status === 401 && (
        <LoginNecesario texto="Tenés que entrar con tu cuenta de IOL para ver tus canastas." />
      )}

      {!cargando && status !== 401 && error && (
        <div className="space-y-3">
          <ErrorVisible mensaje={error} />
          <Button variant="outline" size="sm" onClick={cargar}>
            <RefreshCw />
            Reintentar
          </Button>
        </div>
      )}

      {!cargando && canastas !== null && canastas.length === 0 && (
        <EstadoVacio icono={<ShoppingBasket />} titulo="Todavía no tenés canastas">
          <p>Conectá tu IA al MCP y pedile una a partir de una idea, por ejemplo:</p>
          <Ejemplo texto={EJEMPLO} />
        </EstadoVacio>
      )}

      {hay && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {canastas.map((c) => (
            <li key={c.id}>
              <Tarjeta canasta={c} />
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  )
}

function Tarjeta({ canasta: c }: { canasta: CanastaResumen }) {
  const enContra = c.pruebas - c.a_favor
  const resto = c.tickers.length - MAX_TICKERS
  return (
    <Link
      to={`/canasta/${encodeURIComponent(c.id)}`}
      className="group flex h-full flex-col gap-4 rounded-lg border bg-card p-5 transition-colors hover:border-sello/40 hover:bg-secondary/40"
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={
            c.idea
              ? 'line-clamp-3 text-lg leading-snug font-semibold text-balance'
              : 'text-lg font-semibold text-muted-foreground'
          }
        >
          {c.idea ?? 'Sin idea anotada'}
        </p>
        {c.ordenes > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sello/30 bg-sello-suave px-2 py-0.5 text-[11px] font-medium text-sello">
            <FileCheck2 className="size-3" aria-hidden />
            {c.ordenes === 1 ? 'Orden preparada' : `${c.ordenes} órdenes preparadas`}
          </span>
        )}
      </div>

      {c.tickers.length > 0 ? (
        <div className="flex flex-wrap gap-1.5" aria-label="Activos">
          {c.tickers.slice(0, MAX_TICKERS).map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
          {resto > 0 && <Chip>+{resto}</Chip>}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sin citas todavía.</p>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span>
            <span className="font-semibold text-foreground">{c.pruebas}</span> {c.pruebas === 1 ? 'cita' : 'citas'}
          </span>
          {c.pruebas > 0 && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-favor" aria-hidden />
                {c.a_favor} a favor
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-contra" aria-hidden />
                {enContra} en contra
              </span>
            </>
          )}
          <span>Actualizada el {fmtFechaHora(c.actualizada)}</span>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-sello transition-transform group-hover:translate-x-0.5"
          aria-label="Ver canasta"
        />
      </div>
    </Link>
  )
}

function Ejemplo({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = () => {
    void navigator.clipboard.writeText(texto).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }
  return (
    <div className="mt-3 flex items-start gap-2 rounded-md border bg-background px-3 py-2">
      <p className="flex-1 text-foreground italic">“{texto}”</p>
      <Button variant="ghost" size="icon-sm" onClick={copiar} aria-label={copiado ? 'Copiado' : 'Copiar ejemplo'}>
        {copiado ? <Check /> : <Copy />}
      </Button>
    </div>
  )
}
