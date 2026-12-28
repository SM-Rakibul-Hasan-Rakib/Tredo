import Link from 'next/link'
import { requireReseller } from '@/lib/auth'
import { resellerCatalog, resellerSummary } from '@/lib/reseller-data'
import { tk } from '@/lib/format'
import { Kpi, PageHead } from '@/components/admin/ui'
import { ResellerOrders } from '@/components/admin/reseller-orders'
import { ResellerMonthly } from '@/components/admin/reseller-monthly'
import { shortDate } from '@/lib/format'

export default async function ResellerHome() {
  const me = await requireReseller()
  const [s, products] = await Promise.all([resellerSummary(me.resellerId), resellerCatalog()])
  return (
    <>
      <PageHead title={`Hi, ${s.reseller?.name ?? ''} 👋`} sub="Tomar sales, profit ar payout"><Link href="/reseller/new-order" className="btn bg-[#ff5a1f] text-white">+ Place Order</Link></PageHead>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi k="My orders" v={s.orders.length} /><Kpi k="My sales" v={tk(s.sales)} />
        <Kpi k="Earned (delivered)" v={tk(s.earned)} d={`+ ${tk(s.pending)} pending`} />{s.balance >= 1
          ? <Kpi k="Tumi TREDO ke dibe" v={<span className="text-blue-700">{tk(s.balance)}</span>} d={`Diyecho ${tk(s.received)}`} />
          : <Kpi k="Payout due" v={tk(Math.max(0, -s.balance))} d={`Paid so far ${tk(s.paid)}`} />}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 [&>*:first-child]:col-span-2 lg:[&>*:first-child]:col-span-1">
        <Kpi k="Cancel / Return" v={<span className="text-red-600">{s.orders.filter((o) => ['Cancelled', 'Returned'].includes(o.status)).length}</span>} />
        <Kpi k="Tumi TREDO ke diyecho" v={tk(s.received)} />
        <Kpi k="TREDO tomake diyeche" v={tk(s.paid)} />
      </div>
      <div className="card mb-4"><h3 className="mb-2 font-semibold">📅 Mash hishebe</h3>
        <ResellerMonthly view="reseller" payments={s.payouts} orders={s.orders.map((o) => ({ created_at: o.created_at, status: o.status, pairs: o.pairs, amount: o.goods }))} />
      </div>
      <div className="card mb-4"><h3 className="mb-2 font-semibold">💳 Payment history</h3>
        {s.payouts.length ? <ul className="divide-y divide-line text-sm">{s.payouts.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2"><span className="text-neutral-500">{shortDate(p.created_at)}{p.note ? ` • ${p.note}` : ''}</span>
            <b className={p.direction === 'in' ? 'text-blue-700' : 'text-green-600'}>{p.direction === 'in' ? 'Tumi dile ' : 'TREDO dilo '}{tk(p.amount)}</b></li>
        ))}</ul> : <p className="py-4 text-center text-sm text-neutral-500">Ekhono kono payment nai</p>}
      </div>
      <div className="card"><h3 className="mb-2 font-semibold">Recent orders</h3><ResellerOrders orders={s.orders.slice(0, 8)} products={products} /></div>
    </>
  )
}
