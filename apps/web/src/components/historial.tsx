import { useEffect, useState } from 'react'
import { RefreshCw, ShoppingBasket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ErrorVisible } from '@/components/piezas'
import { api, fmtFechaHora, fmtNumero } from '@/lib/api'
import { Link } from '@/lib/router'
import { cn } from '@/lib/utils'

type Operacion = {
  id: number
  fecha: string
  tipo: string
  estado: string
  simbolo: string
  descripcion: string
  mercado: string
  moneda: string
  cantidad: number | null
  precio: number | null
  monto: number | null
  liquidacion: string | null
  origen: 'canasta' | 'manual'
  canasta_id: string | null
  canasta_idea: string | null
}

const RANGOS = [30, 90, 365] as const
const FILTROS = ['Todas', 'Compra', 'Venta'] as const
const POR_PAGINA = 15

const signo = (moneda: string) => (moneda.startsWith('US') ? 'US$' : '$')

/** Compras y ventas de la cuenta de IOL de quien está logueado. */
export function Historial() {
  const [dias, setDias] = useState<(typeof RANGOS)[number]>(30)
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Todas')
  const [intento, setIntento] = useState(0)
  const [ops, setOps] = useState<Operacion[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [todas, setTodas] = useState(false)

  useEffect(() => {
    let vigente = true
    setOps(null)
    setError(null)
    api<{ operaciones: Operacion[] }>(`/api/historial?dias=${dias}`)
      .then((r) => vigente && setOps(r.operaciones))
      .catch((e: unknown) => vigente && setError(e instanceof Error ? e.message : 'No se pudo traer el historial.'))
    return () => {
      vigente = false
    }
  }, [dias, intento])

  const filtradas = (ops ?? []).filter((o) => filtro === 'Todas' || o.tipo === filtro)
  const visibles = todas ? filtradas : filtradas.slice(0, POR_PAGINA)
  const cuenta = (t: string) => (ops ?? []).filter((o) => t === 'Todas' || o.tipo === t).length

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          Historial de operaciones{' '}
          {ops && <span className="text-sm font-normal text-muted-foreground tabular-nums">{ops.length}</span>}
        </h2>
        <div className="ms-auto flex rounded-md border bg-card p-0.5" role="group" aria-label="Período">
          {RANGOS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDias(d)}
              aria-pressed={dias === d}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                dias === d ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {d === 365 ? '1 año' : `${d} días`}
            </button>
          ))}
        </div>
      </div>

      {ops && ops.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-sm">
          {FILTROS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFiltro(f)}
              aria-pressed={filtro === f}
              className={cn(
                'rounded-full border px-3 py-1 transition-colors',
                filtro === f ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-sello/40',
              )}
            >
              {f === 'Todas' ? 'Todas' : `${f}s`} <span className="tabular-nums opacity-70">{cuenta(f)}</span>
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div className="space-y-3">
          <ErrorVisible mensaje={error} />
          <Button variant="outline" size="sm" onClick={() => setIntento((n) => n + 1)}>
            <RefreshCw />
            Reintentar
          </Button>
        </div>
      ) : !ops ? (
        <Skeleton className="h-48 w-full" />
      ) : filtradas.length === 0 ? (
        <p className="rounded-lg border border-dashed px-5 py-4 text-sm text-muted-foreground">
          {ops.length === 0 ? 'Sin operaciones en este período.' : 'Ninguna operación de este tipo.'}
        </p>
      ) : (
        <div className={cn('overflow-auto rounded-lg border bg-card', todas && 'max-h-[75vh]')}>
          <Table className="tabular-nums">
            <TableHeader className="sticky top-0 z-10 bg-secondary">
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Operación</TableHead>
                <TableHead>Activo</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Precio</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="text-xs whitespace-nowrap">{fmtFechaHora(o.fecha)}</TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-xs font-medium',
                        o.tipo === 'Compra' && 'bg-favor-suave text-favor',
                        o.tipo === 'Venta' && 'bg-contra-suave text-contra',
                        o.tipo !== 'Compra' && o.tipo !== 'Venta' && 'bg-secondary text-muted-foreground',
                      )}
                    >
                      {o.tipo}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{o.simbolo}</span>
                    <p className="max-w-[28ch] truncate text-xs text-muted-foreground" title={o.descripcion}>
                      {o.descripcion}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">{fmtNumero(o.cantidad, 0)}</TableCell>
                  <TableCell className="text-right">{fmtNumero(o.precio)}</TableCell>
                  <TableCell className="text-right font-medium">
                    {o.monto === null ? '—' : `${signo(o.moneda)} ${fmtNumero(o.monto)}`}
                  </TableCell>
                  <TableCell>
                    <Origen op={o} />
                  </TableCell>
                  <TableCell className="text-xs">{o.estado}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {filtradas.length > POR_PAGINA && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => setTodas((t) => !t)}>
            {todas ? `Mostrar las primeras ${POR_PAGINA}` : `Mostrar las ${filtradas.length}`}
          </Button>
        </div>
      )}
    </section>
  )
}

function Origen({ op: o }: { op: Operacion }) {
  if (o.origen === 'manual') return <span className="text-xs text-muted-foreground">Manual</span>
  const sello = (
    <span className="inline-flex items-center gap-1 rounded-full border border-sello/30 bg-sello-suave px-2 py-0.5 text-[11px] font-medium text-sello">
      <ShoppingBasket className="size-3" aria-hidden />
      Canasta
    </span>
  )
  if (!o.canasta_id) return sello
  return (
    <Link to={`/canasta/${encodeURIComponent(o.canasta_id)}`} title={o.canasta_idea ?? 'Ver canasta'} className="hover:opacity-80">
      {sello}
    </Link>
  )
}
