import { lazy, Suspense, useEffect } from 'react'
import { SearchX } from 'lucide-react'
import { EstadoVacio, Footer, Header, Pagina } from '@/components/piezas'
import { Spinner } from '@/components/ui/spinner'
import Inicio from '@/pages/Inicio'
// El resto de las páginas se baja recién cuando se visita
const Activo = lazy(() => import('@/pages/Activo'))
const Canasta = lazy(() => import('@/pages/Canasta'))
const Cartera = lazy(() => import('@/pages/Cartera'))
const MisCanastas = lazy(() => import('@/pages/MisCanastas'))
import { Link, useRuta } from '@/lib/router'

export default function App() {
  const ruta = useRuta()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [ruta])

  let pagina: React.ReactNode
  const matchActivo = ruta.match(/^\/activo\/([^/]+)\/?$/)
  const matchCanasta = ruta.match(/^\/canasta\/([^/]+)\/?$/)

  if (ruta === '/' || ruta === '') {
    pagina = <Inicio />
  } else if (matchActivo) {
    pagina = <Activo key={matchActivo[1]} ticker={decodeURIComponent(matchActivo[1])} />
  } else if (matchCanasta) {
    pagina = <Canasta key={matchCanasta[1]} id={decodeURIComponent(matchCanasta[1])} />
  } else if (ruta === '/mis-canastas') {
    pagina = <MisCanastas />
  } else if (ruta === '/cartera') {
    pagina = <Cartera />
  } else {
    pagina = (
      <Pagina className="max-w-3xl gap-6">
        <EstadoVacio icono={<SearchX />} titulo="Página no encontrada">
          <Link to="/" className="font-medium text-sello underline-offset-4 hover:underline">
            Volver al inicio
          </Link>
        </EstadoVacio>
      </Pagina>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<Spinner className="mx-auto mt-16 size-6 text-muted-foreground" />}>{pagina}</Suspense>
      </main>
      <Footer />
    </div>
  )
}
