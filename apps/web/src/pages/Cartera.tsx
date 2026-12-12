import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, RefreshCw, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Chip, ErrorVisible, LoginNecesario, Pagina, Variacion } from '@/components/piezas'
import { Historial } from '@/components/historial'
import { api, ErrorApi, fmtNumero, fmtPct } from '@/lib/api'
import { cn } from '@/lib/utils'

// Forma de get_portfolio del MCP de IOL (solo los campos que usamos)
type Plazos = { t0: number; t1: number; t2: number; t3: number }
type Saldo = { totals: Plazos; available: Plazos; committed: Plazos } | null
type Posicion = {
  quantity: number
  daily_change_pct: number | null
  lot_price: number | null
  asset: { symbol: string; description: string; market: string; type: string; currency: string }
  valuation: number | null
  gain_amount: number | null
  gain_pct: number | null
  weight_pct: number | null
}
type Cartera = {
  currency: string
  available_balance: number
  portfolio_valuation: number
  portfolio_gain_amount: number | null
  portfolio_gain_pct: number | null
  total_valuation: number
  balances: { arg_ars: Saldo; arg_usd: Saldo }
  positions: Posicion[]
}

const MONEDAS = [
  { valor: 'ARS', label: 'Pesos' },
  { valor: 'USD_MEP', label: 'Dólar MEP' },
]

const TIPO: Record<string, string> = {
  ACCIONES: 'Acciones',
  CEDEARS: 'CEDEARs',
  'Obligaciones Negociables': 'ONs',
  'TIT. PUBLICOS': 'Bonos',
  'TITULOS PUBLICOS': 'Bonos',
  Letras: 'Letras',
  FCI: 'Fondos',
}
const tipo = (t: string) => TIPO[t] ?? t.charAt(0) + t.slice(1).toLowerCase()

type Orden = 'activo' | 'valuation' | 'daily_change_pct' | 'gain_pct' | 'weight_pct'
const POR_PAGINA = 15
const MAX_TIPOS = 5 // más tipos que esto se juntan en "Otros"

const suma = (p: Plazos | undefined) => (p ? p.t0 + p.t1 + p.t2 + p.t3 : 0)

export default function Cartera() {
  const [moneda, setMoneda] = useState('ARS')
  const [intento, setIntento] = useState(0)
  const [datos, setDatos] = useState<Cartera | null>(null)
  const [cargando, setCargando] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [orden, setOrden] = useState<{ campo: Orden; desc: boolean }>({ campo: 'valuation', desc: true })
  const [todas, setTodas] = useState(false)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError(null)
    setStatus(null)
    api<Cartera>(`/api/cartera?moneda=${encodeURIComponent(moneda)}`)
      .then((r) => vigente && setDatos(r))
      .catch((e: unknown) => {
        if (!vigente) return
        if (e instanceof ErrorApi) setStatus(e.status)
        setError(e instanceof Error ? e.message : 'No se pudo cargar tu cartera.')
        setDatos(null)
      })
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [moneda, intento])

  const encabezado = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold tracking-tight">Mi cartera</h1>
      <div className="flex rounded-md border bg-card p-0.5" role="group" aria-label="Moneda">
        {MONEDAS.map((m) => (
          <button
            key={m.valor}
            type="button"
            onClick={() => setMoneda(m.valor)}
            aria-pressed={moneda === m.valor}
            className={cn(
              'rounded px-3 py-1.5 text-sm font-medium transition-colors',
              moneda === m.valor ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  )

  if (cargando) {
    return (
      <Pagina className="gap-8">
        {encabezado}
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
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
        {encabezado}
        <ErrorVisible mensaje={error} />
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setIntento((n) => n + 1)}>
          <RefreshCw />
          Reintentar
        </Button>
      </Pagina>
    )
  }

  const m = datos.currency === 'ARS' ? '$' : 'US$'
  const posiciones = datos.positions ?? []

  // Composición: efectivo + invertido por tipo de activo; los tipos chicos van a "Otros"
  const porTipo = new Map<string, number>()
  for (const p of posiciones) porTipo.set(tipo(p.asset.type), (porTipo.get(tipo(p.asset.type)) ?? 0) + (p.valuation ?? 0))
  const tipos = [...porTipo].map(([nombre, valor]) => ({ nombre, valor })).sort((a, b) => b.valor - a.valor)
  const otros = tipos.slice(MAX_TIPOS).reduce((s, t) => s + t.valor, 0)
  const composicion = [
    { nombre: 'Efectivo', valor: datos.available_balance },
    ...tipos.slice(0, MAX_TIPOS),
    ...(otros > 0 ? [{ nombre: 'Otros', valor: otros }] : []),
  ]
  const total = composicion.reduce((s, c) => s + c.valor, 0) || 1

  // Tenencias: filtro por tipo y texto, orden por columna, y paginado
  const conteo = new Map<string, number>()
  for (const p of posiciones) conteo.set(tipo(p.asset.type), (conteo.get(tipo(p.asset.type)) ?? 0) + 1)
  const q = texto.trim().toLowerCase()
  const filtradas = posiciones
    .filter((p) => !filtroTipo || tipo(p.asset.type) === filtroTipo)
    .filter((p) => !q || p.asset.symbol.toLowerCase().includes(q) || p.asset.description.toLowerCase().includes(q))
    .sort((a, b) => {
      const r =
        orden.campo === 'activo'
          ? a.asset.symbol.localeCompare(b.asset.symbol)
          : (a[orden.campo] ?? -Infinity) - (b[orden.campo] ?? -Infinity)
      return orden.desc ? -r : r
    })
  const visibles = todas ? filtradas : filtradas.slice(0, POR_PAGINA)
  const pesoMax = Math.max(...posiciones.map((p) => p.weight_pct ?? 0), 1)
  const ordenarPor = (campo: Orden) =>
    setOrden((o) => (o.campo === campo ? { campo, desc: !o.desc } : { campo, desc: campo !== 'activo' }))
  const columna = (campo: Orden, children: ReactNode, derecha = true) => (
    <TableHead key={campo} className={cn(derecha && 'text-right')} aria-sort={orden.campo === campo ? (orden.desc ? 'descending' : 'ascending') : undefined}>
      <button
        type="button"
        onClick={() => ordenarPor(campo)}
        className={cn('inline-flex items-center gap-1 hover:text-foreground', orden.campo === campo && 'text-foreground')}
      >
        {children}
        {orden.campo === campo && (orden.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </TableHead>
  )

  const ars = datos.balances?.arg_ars
  const usd = datos.balances?.arg_usd

  return (
    <Pagina className="gap-8">
      {encabezado}

      <div className="grid gap-3 sm:grid-cols-3">
        <Dato titulo="Valuación total" valor={`${m} ${fmtNumero(datos.total_valuation)}`} />
        <Dato titulo="Invertido" valor={`${m} ${fmtNumero(datos.portfolio_valuation)}`}>
          {datos.portfolio_gain_amount !== null && (
            <>
              <Variacion valor={datos.portfolio_gain_pct} />{' '}
              <span className="text-muted-foreground">
                ({datos.portfolio_gain_amount > 0 ? '+' : ''}
                {fmtNumero(datos.portfolio_gain_amount)})
              </span>
            </>
          )}
        </Dato>
        <Dato titulo="Disponible para operar" valor={`${m} ${fmtNumero(datos.available_balance)}`} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Composición</h2>
          <ul className="space-y-3">
            {composicion.map((c) => {
              const pct = (c.valor / total) * 100
              return (
                <li key={c.nombre} className="grid grid-cols-[6.5rem_minmax(0,1fr)_7.5rem] items-center gap-3 text-sm tabular-nums">
                  <span className="font-medium">{c.nombre}</span>
                  <span className="h-2.5 rounded-full bg-secondary">
                    <span
                      className={cn('block h-full rounded-full', c.nombre === 'Efectivo' ? 'bg-muted-foreground/50' : 'bg-sello')}
                      style={{ width: `${Math.max(pct, 0.8)}%` }}
                    />
                  </span>
                  <span className="text-right">
                    {fmtPct(pct)} <span className="text-xs text-muted-foreground">{fmtNumero(c.valor, 0)}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Saldos en cuenta</h2>
          <dl className="space-y-4 text-sm tabular-nums">
            {[
              { nombre: 'Pesos', signo: '$', s: ars },
              { nombre: 'Dólares', signo: 'US$', s: usd },
            ].map(({ nombre, signo, s }) => (
              <div key={nombre}>
                <dt className="text-xs text-muted-foreground">{nombre}</dt>
                <dd className="text-lg font-semibold">
                  {signo} {fmtNumero(suma(s?.totals))}
                </dd>
                {s && suma(s.committed) > 0 && (
                  <dd className="text-xs text-muted-foreground">
                    {fmtNumero(suma(s.available))} disponible · {fmtNumero(suma(s.committed))} comprometido
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold tracking-tight">
            Tenencias <span className="text-sm font-normal text-muted-foreground tabular-nums">{posiciones.length}</span>
          </h2>
          {posiciones.length > 0 && (
            <div className="relative ms-auto">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar activo"
                className="h-8 w-48 ps-8"
                aria-label="Buscar activo"
              />
            </div>
          )}
        </div>
        {conteo.size > 1 && (
          <div className="flex flex-wrap gap-1.5 text-sm">
            {[['Todos', posiciones.length] as const, ...[...conteo].sort((x, y) => y[1] - x[1])].map(([nombre, n]) => {
              const activo = nombre === 'Todos' ? filtroTipo === null : filtroTipo === nombre
              return (
                <button
                  key={nombre}
                  type="button"
                  onClick={() => setFiltroTipo(nombre === 'Todos' ? null : nombre)}
                  aria-pressed={activo}
                  className={cn(
                    'rounded-full border px-3 py-1 transition-colors',
                    activo ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-sello/40',
                  )}
                >
                  {nombre} <span className="tabular-nums opacity-70">{n}</span>
                </button>
              )
            })}
          </div>
        )}
        {posiciones.length === 0 ? (
          <p className="rounded-lg border border-dashed px-5 py-4 text-sm text-muted-foreground">Sin tenencias</p>
        ) : filtradas.length === 0 ? (
          <p className="rounded-lg border border-dashed px-5 py-4 text-sm text-muted-foreground">Ninguna tenencia coincide.</p>
        ) : (
          <div className={cn('overflow-auto rounded-lg border bg-card', todas && 'max-h-[75vh]')}>
            <Table className="tabular-nums">
              <TableHeader className="sticky top-0 z-10 bg-secondary">
                <TableRow>
                  {columna('activo', 'Activo', false)}
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  {columna('daily_change_pct', 'Día')}
                  {columna('valuation', 'Valuación')}
                  {columna('gain_pct', 'Resultado')}
                  {columna('weight_pct', 'Peso', false)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((p) => (
                  <TableRow key={`${p.asset.symbol}-${p.asset.market}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{p.asset.symbol}</span>
                        <Chip>{tipo(p.asset.type)}</Chip>
                      </div>
                      <p className="max-w-[28ch] truncate text-xs text-muted-foreground" title={p.asset.description}>
                        {p.asset.description}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">{fmtNumero(p.quantity, 0)}</TableCell>
                    <TableCell className="text-right">{fmtNumero(p.lot_price)}</TableCell>
                    <TableCell className="text-right">
                      <Variacion valor={p.daily_change_pct} />
                    </TableCell>
                    <TableCell className="text-right font-medium">{fmtNumero(p.valuation)}</TableCell>
                    <TableCell className="text-right">
                      <Variacion valor={p.gain_pct} />
                      <p className="text-xs text-muted-foreground">{fmtNumero(p.gain_amount)}</p>
                    </TableCell>
                    <TableCell className="min-w-36">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 flex-1 rounded-full bg-secondary">
                          <span
                            className="block h-full rounded-full bg-sello"
                            style={{ width: `${((p.weight_pct ?? 0) / pesoMax) * 100}%` }}
                          />
                        </span>
                        <span className="w-12 text-right text-xs">{fmtPct(p.weight_pct)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>Peso: sobre lo invertido, sin contar el efectivo.</p>
          {filtradas.length > POR_PAGINA && (
            <Button variant="outline" size="sm" onClick={() => setTodas((t) => !t)}>
              {todas ? `Mostrar las primeras ${POR_PAGINA}` : `Mostrar las ${filtradas.length}`}
            </Button>
          )}
        </div>
      </section>

      <Historial />
    </Pagina>
  )
}

function Dato({ titulo, valor, children }: { titulo: string; valor: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border bg-card px-5 py-4">
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{valor}</p>
      {children && <p className="mt-1 text-sm tabular-nums">{children}</p>}
    </div>
  )
}
