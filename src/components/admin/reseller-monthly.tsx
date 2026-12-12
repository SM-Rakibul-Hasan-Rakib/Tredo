import { tk } from '@/lib/format'

type Row = { created_at: string; status: string; pairs: number; amount: number }
type Pay = { created_at: string; amount: number; direction?: 'in' | 'out' | null }

/** Mash hishebe: koto order, koita pair nise, koita cancel/return, taka koto ashlo/gelo */
export function ResellerMonthly({ orders, payments, view }: { orders: Row[]; payments: Pay[]; view: 'admin' | 'reseller' }) {
  const keys = new Set([...orders.map((o) => o.created_at.slice(0, 7)), ...payments.map((p) => p.created_at.slice(0, 7))])
  const months = [...keys].sort().reverse().slice(0, 12)
  if (!months.length) return <p className="p-6 text-center text-sm text-neutral-500">Ekhono kono data nai</p>
  const label = (mo: string) => new Date(mo + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
  const sum = (ps: Pay[]) => ps.reduce((a, p) => a + Number(p.amount), 0)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px]">
        <thead><tr>
          <th className="th">Month</th><th className="th text-right">Orders</th><th className="th text-right">Pairs nise</th><th className="th text-right">Cancel / Return</th><th className="th text-right">Sales</th>
          <th className="th text-right">{view === 'admin' ? 'Peyechi (in)' : 'Tumi dile'}</th><th className="th text-right">{view === 'admin' ? 'Diyechi (out)' : 'TREDO dilo'}</th>
        </tr></thead>
        <tbody>{months.map((mo) => {
          const os = orders.filter((o) => o.created_at.slice(0, 7) === mo)
          const ok = os.filter((o) => !['Cancelled', 'Returned'].includes(o.status))
          const ps = payments.filter((p) => p.created_at.slice(0, 7) === mo)
          const bad = os.length - ok.length
          return (
            <tr key={mo}>
              <td className="td font-semibold whitespace-nowrap">{label(mo)}</td>
              <td className="td text-right">{os.length}</td>
              <td className="td text-right">{ok.reduce((a, o) => a + o.pairs, 0)}</td>
              <td className={`td text-right ${bad ? 'font-semibold text-red-600' : 'text-neutral-400'}`}>{bad}</td>
              <td className="td text-right">{tk(ok.reduce((a, o) => a + o.amount, 0))}</td>
              <td className="td text-right text-blue-700">{tk(sum(ps.filter((p) => p.direction === 'in')))}</td>
              <td className="td text-right text-green-600">{tk(sum(ps.filter((p) => p.direction !== 'in')))}</td>
            </tr>
          )
        })}</tbody>
      </table>
    </div>
  )
}
