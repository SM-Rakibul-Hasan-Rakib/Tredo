import { tk } from '@/lib/format'

/** Simple bar chart (no library). Each bar = big value (light) with a smaller value inside (dark). */
export function BarChart({ data, colorA = '#fdba74', colorB = '#ff5a1f', labelA, labelB, height = 200 }: {
  data: { label: string; a: number; b: number; note?: string }[]
  colorA?: string; colorB?: string; labelA: string; labelB: string; height?: number
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b)))
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colorA }} />{labelA}</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colorB }} />{labelB}</span>
      </div>
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="pointer-events-none absolute -top-1 z-10 hidden -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-[11px] text-white group-hover:block">
              {d.label}: {labelA} {tk(d.a)} • {labelB} {tk(d.b)}{d.note ? ` • ${d.note}` : ''}
            </span>
            <span className="text-[10px] font-semibold text-neutral-600">{d.a ? tk(d.a).replace('৳', '') : ''}</span>
            <div className="relative w-full max-w-12 overflow-hidden rounded-t-md" style={{ height: `${(d.a / max) * 100}%`, background: colorA, minHeight: d.a ? 3 : 0 }}>
              <div className="absolute inset-x-0 bottom-0" style={{ height: `${d.a ? Math.min(100, (d.b / d.a) * 100) : 0}%`, background: colorB }} />
            </div>
            <small className="truncate text-[10.5px] text-neutral-500">{d.label}</small>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Donut (status split) using CSS conic-gradient */
export function Donut({ parts, center, size = 150 }: { parts: { label: string; value: number; color: string }[]; center: React.ReactNode; size?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0)
  let acc = 0
  const stops = total
    ? parts.map((p) => { const s = (acc / total) * 360; acc += p.value; return `${p.color} ${s}deg ${(acc / total) * 360}deg` }).join(',')
    : '#eee 0deg 360deg'
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0 rounded-full" style={{ width: size, height: size, background: `conic-gradient(${stops})` }}>
        <div className="absolute inset-[18%] grid place-items-center rounded-full bg-white text-center">{center}</div>
      </div>
      <div className="grid gap-1.5 text-sm">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-full" style={{ background: p.color }} />{p.label}<b className="ml-auto pl-3">{p.value}</b></div>
        ))}
      </div>
    </div>
  )
}

/** Horizontal bars for ranking (e.g. reseller vs reseller) */
export function HBars({ rows, fmt = tk }: { rows: { label: React.ReactNode; value: number; sub?: string; color?: string }[]; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="grid gap-2.5">
      {rows.map((r, k) => (
        <div key={k} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate">{r.label}</span>
          <div className="h-3 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? '#ff5a1f' }} /></div>
          <span className="whitespace-nowrap text-right font-semibold">{fmt(r.value)}{r.sub && <span className="ml-1 text-xs font-normal text-neutral-500">{r.sub}</span>}</span>
        </div>
      ))}
    </div>
  )
}
