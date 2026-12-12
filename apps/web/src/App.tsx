import { useEffect } from 'react'
import { SearchX } from 'lucide-react'
import { EstadoVacio, Footer, Header, Pagina } from '@/components/piezas'
import Activo from '@/pages/Activo'
import Canasta from '@/pages/Canasta'
import Cartera from '@/pages/Cartera'
import Inicio from '@/pages/Inicio'
import MisCanastas from '@/pages/MisCanastas'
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
      <main className="flex-1">{pagina}</main>
      <Footer />
    </div>
  )
}
