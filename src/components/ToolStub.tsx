import type { LucideIcon } from 'lucide-react'
import { Cpu } from 'lucide-react'

interface ToolStubProps {
  name: string
  category: string
  description: string
  icon: LucideIcon
  workerPlanned?: boolean
  plannedFeatures: string[]
}

/**
 * Shared placeholder view for tools awaiting full implementation.
 */
export function ToolStub({
  name,
  category,
  description,
  icon: Icon,
  workerPlanned = false,
  plannedFeatures,
}: ToolStubProps) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-emerald-400">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-100">{name}</h2>
                <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                  {category}
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">{description}</p>
            </div>
          </div>
          {workerPlanned && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-amber-500/25 bg-amber-500/10 px-2 py-1 font-mono text-[11px] text-amber-300">
              <Cpu className="h-3.5 w-3.5" />
              Web Worker Ready
            </span>
          )}
        </div>

        <div className="mt-5 border-t border-zinc-800/80 pt-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            Planned Capabilities
          </p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {plannedFeatures.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-2 rounded border border-zinc-800/60 bg-zinc-950/60 px-2.5 py-1.5 font-mono text-xs text-zinc-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
