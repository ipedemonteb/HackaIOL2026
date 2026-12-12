import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('conectando...')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setStatus(r.ok ? 'ok' : `error ${r.status}`))
      .catch(() => setStatus('sin conexión'))
  }, [])

  return (
    <main className="grid min-h-screen place-items-center">
      <p>API: {status}</p>
    </main>
  )
}
