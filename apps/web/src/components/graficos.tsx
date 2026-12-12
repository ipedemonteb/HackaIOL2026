import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { apiCache, fmtNumero, fmtPct, type Cotizacion } from '@/lib/api'
import { cn } from '@/lib/utils'

type Punto = { fecha: string; cierre: number; volumen: number }

const RANGOS = [
  { dias: 30, label: '1M' },
  { dias: 90, label: '3M' },
  { dias: 365, label: '1A' },
] as const

const diaMes = (f: string) => {
  const [, m, d] = f.split('-')
  return `${d}/${m}`
}
const fechaLarga = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })

const configPrecio = { cierre: { label: 'Cierre', color: 'var(--sello)' } } satisfies ChartConfig

export function GraficoPrecio({ simbolo, mercado = 'BCBA', alto = 'h-64' }: { simbolo: string; mercado?: string; alto?: string }) {
  const [dias, setDias] = useState(90)
  const [barras, setBarras] = useState<Punto[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    setBarras(null)
    setError(null)
    const qs = new URLSearchParams({ simbolo, mercado, dias: String(dias) })
    apiCache<{ barras: Punto[] }>(`/api/historico?${qs.toString()}`, 300_000)
      .then((r) => vigente && setBarras(r.barras))
      .catch((e: unknown) => vigente && setError(e instanceof Error ? e.message : 'No se pudo traer el histórico.'))
    return () => {
      vigente = false
    }
  }, [simbolo, mercado, dias])

  const primero = barras?.[0]?.cierre
  const ultimo = barras?.at(-1)?.cierre
  const cambio = primero && ultimo ? ((ultimo - primero) / primero) * 100 : null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm tabular-nums">
          {cambio !== null && (
            <>
              <span className={cn('font-semibold', cambio < 0 ? 'text-contra' : 'text-favor')}>
                {cambio > 0 ? '+' : ''}
                {fmtPct(cambio)}
              </span>{' '}
              <span className="text-muted-foreground">en el período</span>
            </>
          )}
        </p>
        <div className="flex rounded-md border p-0.5" role="group" aria-label="Período">
          {RANGOS.map((r) => (
            <button
              key={r.dias}
              type="button"
              onClick={() => setDias(r.dias)}
              aria-pressed={dias === r.dias}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                dias === r.dias ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : barras === null ? (
        <Skeleton className={cn('w-full', alto)} />
      ) : barras.length === 0 ? (
        <p className="text-sm text-muted-foreground">IOL no tiene precios de {simbolo} en este período.</p>
      ) : (
        <ChartContainer config={configPrecio} className={cn('aspect-auto w-full', alto)}>
          <AreaChart data={barras} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="relleno-precio" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-cierre)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--color-cierre)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="fecha" tickFormatter={diaMes} tickLine={false} axisLine={false} minTickGap={32} />
            <YAxis
              domain={['auto', 'auto']}
              tickFormatter={(v: number) => fmtNumero(v, 0)}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <ChartTooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Punto | undefined) : undefined
                if (!p) return null
                return (
                  <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md tabular-nums">
                    <p className="text-muted-foreground">{fechaLarga(p.fecha)}</p>
                    <p className="mt-0.5 font-semibold">{fmtNumero(p.cierre)}</p>
                    <p className="text-muted-foreground">Vol. {fmtNumero(p.volumen, 0)}</p>
                  </div>
                )
              }}
            />
            <Area
              dataKey="cierre"
              type="monotone"
              stroke="var(--color-cierre)"
              strokeWidth={2}
              fill="url(#relleno-precio)"
              activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      )}
    </div>
  )
}

type Fila = { simbolo: string; variacion: number; precio: number | null }

/** Variación del día de varios símbolos, ordenada. Un clic elige el símbolo. */
export function GraficoVariaciones({
  cotizaciones,
  elegido,
  onElegir,
}: {
  cotizaciones: Cotizacion[]
  elegido?: string
  onElegir?: (simbolo: string) => void
}) {
  const filas: Fila[] = cotizaciones
    .flatMap((c) => ('error' in c || c.variacion_dia_pct === null ? [] : [{ simbolo: c.simbolo, variacion: c.variacion_dia_pct, precio: c.precio }]))
    .sort((a, b) => b.variacion - a.variacion)
  if (filas.length === 0) return <p className="text-sm text-muted-foreground">Sin cotizaciones del día.</p>
  const pct = new Map(filas.map((f) => [f.simbolo, `${f.variacion > 0 ? '+' : ''}${fmtPct(f.variacion)}`]))
  const tope = Math.max(...filas.map((f) => Math.abs(f.variacion)), 0.5)

  return (
    <ChartContainer config={{ variacion: { label: 'Variación' } }} className="aspect-auto w-full" style={{ height: filas.length * 22 + 8 }}>
      <BarChart data={filas} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap={3}>
        <XAxis type="number" hide domain={[-tope, tope]} />
        <YAxis
          type="category"
          dataKey="simbolo"
          tickLine={false}
          axisLine={false}
          width={110}
          interval={0}
          tick={({ x, y, payload }: { x: number | string; y: number | string; payload: { value: string } }) => (
            <text x={Number(x) - 4} y={y} dy={4} textAnchor="end" fontSize={11} className="fill-foreground tabular-nums">
              <tspan fontWeight={600}>{payload.value}</tspan>
              <tspan dx={6} className="fill-muted-foreground">
                {pct.get(payload.value)}
              </tspan>
            </text>
          )}
        />
        <ReferenceLine x={0} stroke="var(--border)" />
        <ChartTooltip
          cursor={{ fill: 'var(--secondary)' }}
          content={({ active, payload }) => {
            const f = active ? (payload?.[0]?.payload as Fila | undefined) : undefined
            if (!f) return null
            return (
              <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md tabular-nums">
                <p className="font-semibold">{f.simbolo}</p>
                <p>Precio {fmtNumero(f.precio)}</p>
                <p className="text-muted-foreground">Clic para ver el histórico</p>
              </div>
            )
          }}
        />
        <Bar
          dataKey="variacion"
          radius={4}
          isAnimationActive={false}
          onClick={(d: { payload?: Fila }) => d.payload && onElegir?.(d.payload.simbolo)}
          className="cursor-pointer"
        >
          {filas.map((f) => (
            <Cell
              key={f.simbolo}
              fill={f.variacion < 0 ? 'var(--contra)' : 'var(--favor)'}
              fillOpacity={!elegido || elegido === f.simbolo ? 1 : 0.55}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
