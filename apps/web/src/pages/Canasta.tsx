import { useCallback, useEffect, useRef, useState } from 'react'
import { Ban, BadgeCheck, Check, ClipboardCheck, FileText, Minus, Pencil, Plus, Quote, RefreshCw, SearchX, Send, TimerOff, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Chip, EstadoVacio, ErrorVisible, LinkFuente, LoginNecesario, Meta, Pagina, Volver } from '@/components/piezas'
import { api, ErrorApi, fmtFecha, fmtFechaHora, type Canasta as CanastaTipo, type Evento, type Prueba } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Link } from '@/lib/router'

const EVENTO_LABEL: Record<Evento['tipo'], string> = {
  agregada: 'Prueba agregada',
  quitada: 'Prueba quitada',
  editada: 'Idea cambiada',
  rechazada: 'Rechazada',
  orden_preparada: 'Orden preparada',
  orden_enviada: 'Orden enviada',
  orden_vencida: 'Enlace vencido',
  orden_sin_respuesta: 'Sin respuesta de IOL',
}

const claveP = (p: Prueba) => `p|${p.ticker}|${p.relacion}|${p.cita}`
const claveE = (e: Evento) => `e|${e.hora}|${e.tipo}|${e.ticker ?? ''}|${e.detalle}`

function hora(s: string) {
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? fmtFechaHora(s) : d.toLocaleTimeString('es-AR', { timeStyle: 'medium' })
}

export default function Canasta({ id }: { id: string }) {
  const [canasta, setCanasta] = useState<CanastaTipo | null>(null)
  const [cargando, setCargando] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ultimaActualizacion, setUltimaActualizacion] = useState<Date | null>(null)
  const terminalRef = useRef(false)
  // Lo que no estaba en la carga anterior se marca un instante al llegar.
  const previaRef = useRef<CanastaTipo | null>(null)
  const [nuevos, setNuevos] = useState<Set<string>>(() => new Set())

  const cargar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCargando(true)
      try {
        const r = await api<CanastaTipo>(`/api/canasta/${encodeURIComponent(id)}`)
        const previa = previaRef.current
        const antes = new Set(previa ? [...previa.pruebas.map(claveP), ...previa.eventos.map(claveE)] : [])
        setNuevos(
          previa
            ? new Set([...r.pruebas.map(claveP), ...r.eventos.map(claveE)].filter((k) => !antes.has(k)))
            : new Set(),
        )
        previaRef.current = r
        setCanasta(r)
        setStatus(null)
        setError(null)
        terminalRef.current = false
        setUltimaActualizacion(new Date())
      } catch (e) {
        const st = e instanceof ErrorApi ? e.status : null
        setStatus(st)
        setError(e instanceof Error ? e.message : 'No se pudo cargar la canasta.')
        if (st === 401 || st === 403 || st === 404) {
          terminalRef.current = true
          setCanasta(null)
        }
      } finally {
        if (!silencioso) setCargando(false)
      }
    },
    [id],
  )

  useEffect(() => {
    void cargar()
    const intervalo = window.setInterval(() => {
      if (!terminalRef.current) void cargar(true)
    }, 5000)
    return () => window.clearInterval(intervalo)
  }, [cargar])

  if (cargando && !canasta && status === null) {
    return (
      <Pagina className="gap-8">
        <Skeleton className="h-4 w-28" />
        <div className="space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-3">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </Pagina>
    )
  }

  if (status === 401) {
    return (
      <Pagina className="max-w-3xl gap-6">
        <Volver to="/">Inicio</Volver>
        <h1 className="text-2xl font-semibold tracking-tight">Esta canasta es privada</h1>
        <LoginNecesario texto="Entrá con tu cuenta de IOL para verla." />
      </Pagina>
    )
  }

  if (status === 403) {
    return (
      <Pagina className="max-w-3xl gap-6">
        <Volver to="/">Inicio</Volver>
        <EstadoVacio icono={<Users />} titulo="Esta canasta es de otra persona">
          Solo quien la abrió puede verla. Si te pasaron este link, pedile a esa persona que te lo comparta desde su
          cuenta.
        </EstadoVacio>
      </Pagina>
    )
  }

  if (status === 404) {
    return (
      <Pagina className="max-w-3xl gap-6">
        <Volver to="/">Inicio</Volver>
        <EstadoVacio icono={<SearchX />} titulo="No existe esta canasta">
          Revisá el link. Puede que la hayas eliminado desde tu IA.
        </EstadoVacio>
      </Pagina>
    )
  }

  if (!canasta) {
    return (
      <Pagina className="max-w-3xl gap-4">
        <p className="font-medium">No se pudo cargar la canasta.</p>
        <ErrorVisible mensaje={error} />
        <Button variant="outline" size="sm" className="w-fit" onClick={() => void cargar()}>
          <RefreshCw />
          Reintentar
        </Button>
      </Pagina>
    )
  }

  // Agrupar pruebas por ticker, conservando el orden de aparición.
  const porTicker = new Map<string, { nombre: string; pruebas: CanastaTipo['pruebas'] }>()
  for (const p of canasta.pruebas) {
    const grupo = porTicker.get(p.ticker) ?? { nombre: p.nombre, pruebas: [] }
    grupo.pruebas.push(p)
    porTicker.set(p.ticker, grupo)
  }
  const grupos = [...porTicker.entries()]

  const eventos = [...canasta.eventos].sort((a, b) => {
    const ta = new Date(a.hora).getTime()
    const tb = new Date(b.hora).getTime()
    if (Number.isNaN(ta) || Number.isNaN(tb)) return 0
    return tb - ta
  })

  const esNuevo = (clave: string) => nuevos.has(clave)
  const aFavor = canasta.pruebas.filter((p) => p.relacion === 'a favor').length
  const enContra = canasta.pruebas.length - aFavor
  const rechazos = canasta.eventos.filter((e) => e.tipo === 'rechazada').length
  const conectado = !error

  return (
    <Pagina className="gap-8">
      <Volver to="/mis-canastas">Mis canastas</Volver>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <span className="text-muted-foreground">Canasta</span>
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium',
              conectado ? 'border-sello/30 bg-sello-suave text-sello' : 'border-aviso/30 bg-aviso-suave text-aviso',
            )}
            aria-live="polite"
          >
            <span className="relative flex size-2" aria-hidden>
              {conectado && (
                <span className="absolute inline-flex size-full rounded-full bg-sello opacity-60 motion-safe:animate-ping" />
              )}
              <span className={cn('relative inline-flex size-2 rounded-full', conectado ? 'bg-sello' : 'bg-aviso')} />
            </span>
            {conectado ? 'En vivo' : 'Reconectando'}
            {ultimaActualizacion && (
              <span className="font-normal tabular-nums opacity-80">
                {ultimaActualizacion.toLocaleTimeString('es-AR', { timeStyle: 'medium' })}
              </span>
            )}
          </span>
          <Button variant="ghost" size="sm" onClick={() => void cargar(true)}>
            <RefreshCw />
            Actualizar ahora
          </Button>
        </div>

        {canasta.idea ? (
          <h1 className="max-w-[28ch] text-3xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-4xl">
            {canasta.idea}
          </h1>
        ) : (
          <h1 className="text-3xl font-semibold tracking-tight text-muted-foreground sm:text-4xl">Sin idea anotada</h1>
        )}

        <Meta>
          <span>Creada el {fmtFechaHora(canasta.creada)}</span>
          <span>Actualizada el {fmtFechaHora(canasta.actualizada)}</span>
        </Meta>

        <dl className="flex flex-wrap gap-x-8 gap-y-3 border-y py-3 text-sm">
          <div className="flex items-baseline gap-2">
            <dt className="text-muted-foreground">Citas verificadas</dt>
            <dd className="font-semibold tabular-nums">{canasta.pruebas.length}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-muted-foreground">A favor de la idea</dt>
            <dd className="font-semibold text-favor tabular-nums">{aFavor}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-muted-foreground">En contra de la idea</dt>
            <dd className="font-semibold text-contra tabular-nums">{enContra}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-muted-foreground">Rechazos</dt>
            <dd className="font-semibold text-aviso tabular-nums">{rechazos}</dd>
          </div>
        </dl>

        {error && status !== null && <ErrorVisible mensaje={error} />}
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="space-y-8" aria-labelledby="titulo-pruebas">
          <h2 id="titulo-pruebas" className="text-lg font-semibold tracking-tight">
            Pruebas
          </h2>

          {grupos.length === 0 ? (
            <EstadoVacio icono={<Quote />} titulo="Todavía no hay pruebas en esta canasta">
              Pedile a tu IA que busque evidencia sobre tu idea. Cada cita aparece acá apenas se verifica contra el
              documento del emisor. La página se actualiza sola.
            </EstadoVacio>
          ) : (
            grupos.map(([ticker, grupo]) => (
              <article key={ticker} className="space-y-3">
                <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-base font-semibold">
                    <Link to={`/activo/${encodeURIComponent(ticker)}`} className="hover:underline underline-offset-4">
                      {grupo.nombre}
                    </Link>
                  </h3>
<Chip>{ticker}</Chip>
                  <span className="text-xs text-muted-foreground">
                    {grupo.pruebas.length === 1 ? '1 cita' : `${grupo.pruebas.length} citas`}
                  </span>
                </header>
                <div className="space-y-3">
                  {grupo.pruebas.map((p, i) => (
                    <PruebaCita key={`${i}-${claveP(p)}`} prueba={p} nueva={esNuevo(claveP(p))} />
                  ))}
                </div>
              </article>
            ))
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24" aria-labelledby="titulo-bitacora">
          <div className="space-y-1">
            <h2 id="titulo-bitacora" className="text-lg font-semibold tracking-tight">
              Bitácora
            </h2>
            <p className="text-sm text-muted-foreground">Todo lo que pidió tu IA, lo último arriba.</p>
          </div>
          {eventos.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground">
              Sin eventos todavía.
            </p>
          ) : (
            <ol className="relative ms-3 border-s">
              {eventos.map((ev) => (
                <EventoItem key={claveE(ev)} evento={ev} nuevo={esNuevo(claveE(ev))} />
              ))}
            </ol>
          )}
        </aside>
      </div>
    </Pagina>
  )
}

function PruebaCita({ prueba: p, nueva }: { prueba: Prueba; nueva: boolean }) {
  const favor = p.relacion === 'a favor'
  return (
    <figure
      className={cn(
        'relative overflow-hidden rounded-lg border bg-card py-4 ps-6 pe-5',
        nueva && 'llegada motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2',
      )}
    >
      <span className={cn('absolute inset-y-0 start-0 w-1', favor ? 'bg-favor' : 'bg-contra')} aria-hidden />
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold',
            favor ? 'bg-favor-suave text-favor' : 'bg-contra-suave text-contra',
          )}
        >
          {favor ? <Plus className="size-3" strokeWidth={3} /> : <Minus className="size-3" strokeWidth={3} />}
          {favor ? 'A favor de la idea' : 'En contra de la idea'}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-sello">
          <BadgeCheck className="size-3.5" aria-hidden />
          Cita verificada en el documento
        </span>
      </div>
      <blockquote className="max-w-[68ch] font-serif text-[17px] leading-[1.6] text-foreground">
        “{p.cita}”
      </blockquote>
      <figcaption className="mt-3">
        <Meta>
          <span className="inline-flex items-center gap-1 font-medium text-foreground/75">
            <FileText className="size-3.5" aria-hidden />
            {p.titulo}
          </span>
          <span>{p.fuente}</span>
          <time dateTime={p.fecha}>{fmtFecha(p.fecha)}</time>
          {p.link ? <LinkFuente href={p.link}>Abrir documento</LinkFuente> : null}
        </Meta>
        {p.posterior ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-aviso">
            {p.posterior.aviso}
            <LinkFuente href={p.posterior.link}>Ver el posterior</LinkFuente>
          </p>
        ) : null}
      </figcaption>
    </figure>
  )
}

const EVENTO_ESTILO: Record<Evento['tipo'], { icono: React.ReactNode; punto: string; etiqueta: string }> = {
  agregada: { icono: <Check className="size-3" strokeWidth={3} />, punto: 'bg-sello text-white', etiqueta: 'text-sello' },
  quitada: { icono: <Minus className="size-3" strokeWidth={3} />, punto: 'bg-muted-foreground text-background', etiqueta: 'text-foreground' },
  editada: { icono: <Pencil className="size-3" strokeWidth={2.5} />, punto: 'bg-muted-foreground text-background', etiqueta: 'text-foreground' },
  rechazada: { icono: <Ban className="size-3" strokeWidth={2.5} />, punto: 'bg-aviso text-white', etiqueta: 'text-aviso' },
  orden_preparada: {
    icono: <ClipboardCheck className="size-3" strokeWidth={2.5} />,
    punto: 'bg-primary text-primary-foreground',
    etiqueta: 'text-foreground',
  },
  orden_enviada: { icono: <Send className="size-3" strokeWidth={2.5} />, punto: 'bg-favor text-white', etiqueta: 'text-favor' },
  orden_vencida: { icono: <TimerOff className="size-3" strokeWidth={2.5} />, punto: 'bg-aviso text-white', etiqueta: 'text-aviso' },
  orden_sin_respuesta: { icono: <TimerOff className="size-3" strokeWidth={2.5} />, punto: 'bg-aviso text-white', etiqueta: 'text-aviso' },
}

function EventoItem({ evento: ev, nuevo }: { evento: Evento; nuevo: boolean }) {
  const estilo = EVENTO_ESTILO[ev.tipo] ?? EVENTO_ESTILO.agregada
  const rechazo = ev.tipo === 'rechazada'
  return (
    <li className="relative ps-6 pb-5 last:pb-0">
      <span
        className={cn('absolute -start-3 top-0.5 grid size-6 place-items-center rounded-full ring-4 ring-background', estilo.punto)}
        aria-hidden
      >
        {estilo.icono}
      </span>
      <div
        className={cn(
          'rounded-md px-2.5 py-1.5 -mx-2.5 -my-1.5',
          rechazo && 'border border-aviso/25 bg-aviso-suave/70',
          nuevo && 'llegada motion-safe:animate-in motion-safe:fade-in',
        )}
      >
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={cn('text-sm font-semibold', estilo.etiqueta)}>{EVENTO_LABEL[ev.tipo] ?? ev.tipo}</span>
          {ev.ticker && <span className="text-xs font-medium text-muted-foreground">{ev.ticker}</span>}
          <time dateTime={ev.hora} className="ms-auto text-xs text-muted-foreground tabular-nums">
            {hora(ev.hora)}
          </time>
        </div>
        <p className={cn('mt-0.5 text-sm leading-snug', rechazo ? 'text-foreground' : 'text-muted-foreground')}>
          {ev.detalle}
        </p>
      </div>
    </li>
  )
}
