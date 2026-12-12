import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'

export function navegar(to: string) {
  if (window.location.pathname + window.location.search === to) return
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function useRuta(): string {
  const [ruta, setRuta] = useState(() => window.location.pathname)
  useEffect(() => {
    const alCambiar = () => setRuta(window.location.pathname)
    window.addEventListener('popstate', alCambiar)
    return () => window.removeEventListener('popstate', alCambiar)
  }, [])
  return ruta
}

export function Link({
  to,
  children,
  className,
  title,
}: {
  to: string
  children: ReactNode
  className?: string
  title?: string
}) {
  const alClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    navegar(to)
  }
  return (
    <a href={to} onClick={alClick} className={className} title={title}>
      {children}
    </a>
  )
}
