import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ExternalLink, FileText, Info, Lock, LogIn, LogOut, Newspaper, Stamp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api, entrarConIol, fmtFecha, fmtFechaHora, fmtNumero, fmtPct, recortar, type Cotizacion, type Fragmento } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Link, navegar, useRuta } from '@/lib/router'

const NAV = [
  { to: '/', label: 'Explorar' },
  { to: '/mis-canastas', label: 'Mis canastas' },
  { to: '/cartera', label: 'Mi cartera' },
]

function navActiva(ruta: string, to: string) {
  if (to === '/') return ruta === '/' || ruta === '' || ruta.startsWith('/activo/')
  if (to === '/mis-canastas') return ruta.startsWith('/mis-canastas') || ruta.startsWith('/canasta/')
  return ruta.startsWith(to)
}

export function Marca() {
  return (
    <Link to="/" className="group flex items-center gap-2.5 whitespace-nowrap">
      <span className="grid size-8 place-items-center rounded-md border-2 border-sello text-sello" aria-hidden>
        <Stamp className="size-4" strokeWidth={2.25} />
      </span>
      <span className="text-[15px] leading-none font-semibold tracking-tight">
        Sin prueba no hay orden
      </span>
    </Link>
  )
}

export function Header() {
  const ruta = useRuta()
  const [logueado, setLogueado] = useState<boolean | null>(null)
  const [datosDePrueba, setDatosDePrueba] = useState(false)
  const [saliendo, setSaliendo] = useState(false)

  useEffect(() => {
    let vigente = true
    api<{ logueado: boolean }>('/api/auth/yo')
      .then((r) => {
        if (vigente) setLogueado(r.logueado)
      })
      .catch(() => {
        if (vigente) setLogueado(false)
      })
    api<{ datos_de_prueba: boolean; iol_equipo: boolean }>('/api/estado')
      .then((r) => {
        if (vigente) setDatosDePrueba(r.datos_de_prueba)
      })
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [])

  const salir = async () => {
    setSaliendo(true)
    try {
      await api('/api/auth/salir', { method: 'POST' })
    } catch {
      // igual marcamos la salida en la pantalla
    }
    setLogueado(false)
    setSaliendo(false)
    const ruta = window.location.pathname
    if (ruta.startsWith('/mis-canastas') || ruta.startsWith('/cartera') || ruta.startsWith('/canasta/')) {
      navegar('/')
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      {datosDePrueba && (
        <div className="border-b border-aviso/20 bg-aviso-suave px-4 py-1.5 text-center text-xs font-medium text-aviso">
          <Info className="me-1.5 inline size-3.5 -translate-y-px" aria-hidden />
          Datos de prueba: empresas y documentos ficticios
        </div>
      )}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Marca />
        <nav className="order-3 -mx-1 flex w-full items-center gap-1 overflow-x-auto text-sm sm:order-none sm:w-auto">
          {NAV.map((n) => {
            const activa = navActiva(ruta, n.to)
            return (
              <Link
                key={n.to}
                to={n.to}
                className={cn(
                  'rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors',
                  activa ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {n.label}
              </Link>
            )
          })}
        </nav>
        <div className="ms-auto">
          {logueado === null ? (
            <span className="block h-7 w-24 animate-pulse rounded-md bg-muted" aria-hidden />
          ) : logueado ? (
            <Button variant="outline" size="sm" onClick={salir} disabled={saliendo}>
              <LogOut />
              Salir
            </Button>
          ) : (
            <Button size="sm" onClick={entrarConIol}>
              <LogIn />
              Entrar con IOL
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-prose">
          Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión.
        </p>
        <p>Precios y operaciones: IOL. Pruebas: documentos de cada emisor.</p>
      </div>
    </footer>
  )
}

/** Contenedor de página: mismo ancho y márgenes en todas. */
export function Pagina({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10', className)}>
      {children}
    </div>
  )
}

export function Volver({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" aria-hidden />
      {children}
    </Link>
  )
}

export function EstadoVacio({
  icono,
  titulo,
  children,
  className,
}: {
  icono?: ReactNode
  titulo: string
  children?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-2 rounded-lg border border-dashed bg-card/60 px-5 py-6 text-sm',
        className,
      )}
    >
      {icono && <span className="text-muted-foreground [&_svg]:size-5">{icono}</span>}
      <p className="font-medium">{titulo}</p>
      {children && <div className="max-w-prose text-muted-foreground">{children}</div>}
    </div>
  )
}

/** Marca fija para todo lo que viene de medios. */
export function MarcaContexto({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-dashed border-muted-foreground/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground',
        className,
      )}
    >
      <Newspaper className="size-3" aria-hidden />
      Contexto de medios, no es prueba
    </span>
  )
}

export function EncabezadoSeccion({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-semibold tracking-tight">{titulo}</h2>
      <p className="max-w-[70ch] text-sm text-muted-foreground">{texto}</p>
    </div>
  )
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border px-1.5 py-0.5 text-[11px] leading-none font-medium tabular-nums text-muted-foreground">
      {children}
    </span>
  )
}

export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground', className)}>
      {children}
    </div>
  )
}

export function LinkFuente({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-sello underline-offset-2 hover:underline"
    >
      {children}
      <ExternalLink className="size-3" aria-hidden />
    </a>
  )
}

export function ErrorVisible({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null
  return (
    <p
      className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"
      role="alert"
    >
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      {mensaje}
    </p>
  )
}

export function LoginNecesario({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border bg-card px-5 py-6 sm:flex-row sm:items-center">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
        <Lock className="size-4.5" aria-hidden />
      </span>
      <div className="flex-1 space-y-1">
        <p className="font-medium">{texto}</p>
        <p className="text-sm text-muted-foreground">
          Te lleva al login de IOL. Nosotros no vemos ni guardamos tu contraseña.
        </p>
      </div>
      <Button onClick={entrarConIol}>
        <LogIn />
        Entrar con IOL
      </Button>
    </div>
  )
}

export function FragmentoItem({
  fragmento,
  recortarA,
  conMarca = true,
}: {
  fragmento: Fragmento
  recortarA?: number
  /** false cuando el contenedor ya está marcado como contexto de medios */
  conMarca?: boolean
}) {
  const texto = recortarA ? recortar(fragmento.texto, recortarA) : fragmento.texto
  const esDocumento = fragmento.tipo === 'documento'
  return (
    <li className="space-y-1.5 border-b py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {esDocumento ? (
          <FileText className="size-3.5 shrink-0 text-sello" aria-hidden />
        ) : (
          <Newspaper className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        )}
        <span className="text-sm font-medium">{fragmento.titulo}</span>
        {fragmento.tipo === 'medio' && conMarca && <MarcaContexto />}
        {fragmento.tipo === 'ficha' && (
          <span className="text-[11px] text-muted-foreground">Resumen propio, no es prueba</span>
        )}
      </div>
      {texto && (
        <p
          className={
            esDocumento
              ? 'max-w-[70ch] font-serif text-[15px] leading-[1.6] text-foreground/90'
              : 'max-w-[70ch] text-sm leading-relaxed text-muted-foreground'
          }
        >
          {texto}
        </p>
      )}
      <Meta>
        <span className="font-medium text-foreground/70">{fragmento.fuente}</span>
        {fragmento.seccion && <span>{fragmento.seccion}</span>}
        <time dateTime={fragmento.fecha}>{fmtFecha(fragmento.fecha)}</time>
        {fragmento.link ? (
          <LinkFuente href={fragmento.link}>{esDocumento ? 'Abrir documento' : 'Abrir nota'}</LinkFuente>
        ) : null}
      </Meta>
    </li>
  )
}

export function Variacion({ valor }: { valor: number | null }) {
  if (valor === null) return <span>—</span>
  return (
    <span className={valor < 0 ? 'text-contra' : valor > 0 ? 'text-favor' : undefined}>
      {valor > 0 ? '+' : ''}
      {fmtPct(valor)}
    </span>
  )
}

export function CotizacionTabla({ cotizaciones }: { cotizaciones: Cotizacion[] }) {
  if (cotizaciones.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin cotizaciones para mostrar.</p>
  }
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table className="tabular-nums">
        <TableHeader className="bg-secondary/60">
          <TableRow>
            <TableHead>Símbolo</TableHead>
            <TableHead>Mercado</TableHead>
            <TableHead className="text-right">Precio</TableHead>
            <TableHead>Moneda</TableHead>
            <TableHead className="text-right">Variación del día</TableHead>
            <TableHead className="text-right">Máx.</TableHead>
            <TableHead className="text-right">Mín.</TableHead>
            <TableHead className="text-right">Punta compradora</TableHead>
            <TableHead className="text-right">Punta vendedora</TableHead>
            <TableHead>Hora</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cotizaciones.map((c, i) =>
            'error' in c ? (
              <TableRow key={`${c.simbolo}-${c.mercado}-${i}`}>
                <TableCell className="font-medium">{c.simbolo}</TableCell>
                <TableCell>{c.mercado}</TableCell>
                <TableCell colSpan={8} className="text-destructive">
                  {c.error}
                </TableCell>
              </TableRow>
            ) : (
              <TableRow key={`${c.simbolo}-${c.mercado}-${i}`}>
                <TableCell className="font-medium">{c.simbolo}</TableCell>
                <TableCell className="text-muted-foreground">{c.mercado}</TableCell>
                <TableCell className="text-right font-medium">{fmtNumero(c.precio)}</TableCell>
                <TableCell className="text-muted-foreground">{c.moneda ?? '—'}</TableCell>
                <TableCell className="text-right">
                  <Variacion valor={c.variacion_dia_pct} />
                </TableCell>
                <TableCell className="text-right">{fmtNumero(c.maximo)}</TableCell>
                <TableCell className="text-right">{fmtNumero(c.minimo)}</TableCell>
                <TableCell className="text-right">{fmtNumero(c.mejor_compra)}</TableCell>
                <TableCell className="text-right">{fmtNumero(c.mejor_venta)}</TableCell>
                <TableCell className="text-muted-foreground">{fmtFechaHora(c.hora)}</TableCell>
              </TableRow>
            ),
          )}
        </TableBody>
      </Table>
    </div>
  )
}
