import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ChevronRight, RefreshCw, ShoppingBasket } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EstadoVacio, ErrorVisible, LoginNecesario, Pagina } from '@/components/piezas'
import { api, ErrorApi, fmtFechaHora } from '@/lib/api'
import { Link } from '@/lib/router'

type CanastaResumen = {
  id: string
  idea: string | null
  creada: string
  actualizada: string
  pruebas: number
}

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

  return (
    <Pagina className="max-w-4xl gap-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Mis canastas</h1>
        <p className="text-sm text-muted-foreground">
          Cada canasta junta las citas que tu IA verificó para una idea. Se arman desde la conversación con tu IA.
        </p>
      </div>

      {cargando && (
        <div className="space-y-2">
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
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
        <EstadoVacio icono={<ShoppingBasket />} titulo="Todavía no abriste ninguna canasta">
          Pedile a tu IA que arme una y abrí el link que te da.
        </EstadoVacio>
      )}

      {!cargando && canastas !== null && canastas.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {canastas.map((c) => (
            <li key={c.id}>
              <Link
                to={`/canasta/${encodeURIComponent(c.id)}`}
                className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className={c.idea ? 'font-medium' : 'font-medium text-muted-foreground'}>
                    {c.idea ?? 'Sin idea anotada'}
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    <span className="tabular-nums">{c.pruebas === 1 ? '1 prueba' : `${c.pruebas} pruebas`}</span>
                    <span>Actualizada el {fmtFechaHora(c.actualizada)}</span>
                  </p>
                </div>
                <span className="flex items-center gap-1 text-sm font-medium text-sello">
                  Ver canasta
                  <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  )
}
