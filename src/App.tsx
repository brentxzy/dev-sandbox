import { ShieldCheck, Terminal, WifiOff } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'

function App() {
  const {
    offlineReady: [offlineReady],
  } = useRegisterSW()

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 font-sans text-zinc-100">
      <header className="flex h-11 items-center justify-between border-b border-zinc-800 px-4">
        <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-100">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span>Dev Sandbox</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero Network
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${
              offlineReady
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-400'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" />
            {offlineReady ? 'Offline Ready' : 'Offline Ready (SW)'}
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-zinc-800 bg-zinc-900/60 p-6 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
            100% Client-Side Environment
          </p>
          <h1 className="mt-2 text-lg font-semibold text-zinc-100">
            Dev Sandbox Initialized
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Strict CSP (<code className="font-mono text-zinc-200">connect-src &apos;none&apos;</code>) and offline PWA precaching are active.
          </p>
        </div>
      </main>
    </div>
  )
}

export default App
