import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { RefreshCw } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ErrorVisible, LoginNecesario, Pagina } from '@/components/piezas'
import { api, ErrorApi, fmtNumero } from '@/lib/api'

type Registro = Record<string, unknown>

function comoRegistro(v: unknown): Registro | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Registro) : null
}

function comoNumero(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null
}

function valorCelda(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'number') return fmtNumero(v)
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (typeof v === 'string') return v
  const s = JSON.stringify(v)
  return s.length > 80 ? s.slice(0, 80) + '…' : s
}

export default function Cartera() {
  const [moneda, setMoneda] = useState('ARS')
  const [intento, setIntento] = useState(0)
  const [datos, setDatos] = useState<Registro | null>(null)
  const [cargando, setCargando] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError(null)
    setStatus(null)
    api<Registro>(`/api/cartera?moneda=${encodeURIComponent(moneda)}`)
      .then((r) => {
        if (vigente) setDatos(r)
      })
      .catch((e: unknown) => {
        if (!vigente) return
        if (e instanceof ErrorApi) setStatus(e.status)
        setError(e instanceof Error ? e.message : 'No se pudo cargar tu cartera.')
        setDatos(null)
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [moneda, intento])

  if (cargando) {
    return (
      <Pagina className="gap-6">
        <Skeleton className="h-9 w-1/3" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
      </Pagina>
    )
  }

  if (status === 401) {
    return (
      <Pagina className="max-w-4xl gap-6">
        <h1 className="text-3xl font-semibold tracking-tight">Mi cartera</h1>
        <LoginNecesario texto="Entrá con tu cuenta de IOL para ver tu cartera." />
      </Pagina>
    )
  }

  if (!datos) {
    return (
      <Pagina className="max-w-4xl gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Mi cartera</h1>
        <ErrorVisible mensaje={error} />
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setIntento((n) => n + 1)}>
          <RefreshCw />
          Reintentar
        </Button>
      </Pagina>
    )
  }

  const balances = comoRegistro(datos.balances)
  const argArs = comoRegistro(balances?.arg_ars)
  const argUsd = comoRegistro(balances?.arg_usd)
  const totalesArs = comoRegistro(argArs?.totals)
  const totalesUsd = comoRegistro(argUsd?.totals)

  const positionsRaw = Array.isArray(datos.positions) ? datos.positions : []
  const primera: Registro | null =
    positionsRaw.length > 0 ? comoRegistro(positionsRaw[0]) : null
  const columnas = primera ? Object.keys(primera) : []

  const plazos = ['t0', 't1', 't2', 't3'] as const

  return (
    <Pagina className="gap-8">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">Mi cartera</h1>
          <p className="text-sm text-muted-foreground">Tu cuenta de IOL, tal como la informa IOL.</p>
        </div>
        <div className="ms-auto flex flex-col gap-1.5">
          <Label>Moneda</Label>
          <Select
            items={[{ value: 'ARS', label: 'ARS' }, { value: 'USD_MEP', label: 'USD MEP' }]}
            value={moneda}
            onValueChange={(v) => v && setMoneda(String(v))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ARS">ARS</SelectItem>
              <SelectItem value="USD_MEP">USD MEP</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border bg-card px-5 py-4">
          <p className="text-sm text-muted-foreground">Valuación total</p>
          <p className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight">{fmtNumero(comoNumero(datos.total_valuation))}</span>
            {typeof datos.currency === 'string' && (
              <span className="text-sm text-muted-foreground">{datos.currency}</span>
            )}
          </p>
        </div>
        <div className="rounded-lg border bg-card px-5 py-4">
          <p className="text-sm text-muted-foreground">Saldo disponible</p>
          <p className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight">{fmtNumero(comoNumero(datos.available_balance))}</span>
            {typeof datos.currency === 'string' && (
              <span className="text-sm text-muted-foreground">{datos.currency}</span>
            )}
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Saldos por plazo</h2>
        <div className="overflow-hidden rounded-lg border bg-card">
        <Table className="tabular-nums">
          <TableHeader className="bg-secondary/60">
            <TableRow>
              <TableHead>Cuenta</TableHead>
              {plazos.map((p) => (
                <TableHead key={p} className="text-right">
                  {p.toUpperCase()}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-medium">Pesos (arg_ars)</TableCell>
              {plazos.map((p) => (
                <TableCell key={p} className="text-right">
                  {fmtNumero(comoNumero(totalesArs?.[p]))}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Dólares (arg_usd)</TableCell>
              {plazos.map((p) => (
                <TableCell key={p} className="text-right">
                  {fmtNumero(comoNumero(totalesUsd?.[p]))}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
        </div>
        {balances?.eeuu_usd === null && (
          <p className="text-xs text-muted-foreground">Cuenta de EE. UU. sin saldo informado.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Tenencias</h2>
        {positionsRaw.length === 0 || !primera ? (
          <p className="rounded-lg border border-dashed px-5 py-4 text-sm text-muted-foreground">Sin tenencias</p>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-card">
          <Table className="tabular-nums">
            <TableHeader className="bg-secondary/60">
              <TableRow>
                {columnas.map((c) => (
                  <TableHead key={c}>{c}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {positionsRaw.map((pos, i) => {
                const reg = comoRegistro(pos)
                return (
                  <TableRow key={i}>
                    {columnas.map((c) => (
                      <TableCell key={c}>{reg ? valorCelda(reg[c]) : valorCelda(pos)}</TableCell>
                    ))}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          </div>
        )}
      </section>
    </Pagina>
  )
}
