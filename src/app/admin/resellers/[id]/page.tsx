import Link from 'next/link'
import { photos } from '@/lib/photos'
import { notFound } from 'next/navigation'
import { Pencil, Phone } from 'lucide-react'
import { requireAdmin } from '@/lib/auth'
import { listOrders, listPayouts, listResellers } from '@/lib/admin-data'
import { db } from '@/lib/supabase/admin'
import { counts, orderMoney, orderMode, resellerLedger } from '@/lib/profit'
import { lastDays, orderNo, shortDate, tk } from '@/lib/format'
import { modeLabel } from '@/lib/types'
import { addPayoutForm, deletePayout, deleteReseller } from '@/app/actions/admin'
import { ResellerMonthly } from '@/components/admin/reseller-monthly'
import { Kpi, PageHead, StatusBadge, Thumb, itemImg } from '@/components/admin/ui'
import { BarChart, Donut } from '@/components/admin/charts'
import { DeleteButton } from '@/components/admin/delete-button'
import { ActionForm } from '@/components/admin/action-form'
import { PayButton } from '@/components/admin/reseller-forms'

const RANGES = [['30', '30 days'], ['90', '3 months'], ['all', 'All time']] as const

export default async function ResellerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ r?: string }> }) {
  await requireAdmin()
  const id = Number((await params).id)
  const { r = 'all' } = await searchParams
  const days = r === 'all' ? undefined : Number(r)
  const [rs, allOrders, payments] = await Promise.all([listResellers(), listOrders({ resellerId: id }), listPayouts(id)])
  const me = rs.find((x) => x.id === id)
  if (!me) notFound()
  const email = me.user_id ? (await db().auth.admin.getUserById(me.user_id)).data.user?.email ?? '' : ''

  // ---- all-time balance (always all-time) ----
  const L = resellerLedger(allOrders, payments)
  const owesMe = L.balance >= 1, iOwe = L.balance <= -1

  // ---- selected range ----
  const from = days ? lastDays(days)[0] : '2000-01-01'
  const orders = allOrders.filter((o) => o.created_at.slice(0, 10) >= from)
  const ok = orders.filter(counts)
  const m = ok.map(orderMoney)
  const pairs = m.reduce((a, x) => a + x.pairs, 0)
  const sales = m.reduce((a, x) => a + x.goods, 0)
  const pabo = m.reduce((a, x) => a + x.receivable, 0)
  const commission = m.reduce((a, x) => a + x.resellerCommission, 0)
  const myProfit = m.reduce((a, x) => a + x.profit, 0)
  const rangePay = payments.filter((p) => p.created_at.slice(0, 10) >= from)
  const gotInRange = rangePay.filter((p) => p.direction === 'in').reduce((a, p) => a + Number(p.amount), 0)
  const gaveInRange = rangePay.filter((p) => p.direction !== 'in').reduce((a, p) => a + Number(p.amount), 0)
  const st = (s: string) => orders.filter((o) => o.status === s).length
  const delivered = st('Delivered'), returned = st('Returned') + st('Cancelled')

  // ---- monthly charts (last 6 months) ----
  const months = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toISOString().slice(0, 7) })
  const mLabel = (mo: string) => new Date(mo + '-01').toLocaleDateString('en-GB', { month: 'short' })
  const salesChart = months.map((mo) => {
    const os = allOrders.filter((o) => counts(o) && o.created_at.slice(0, 7) === mo).map(orderMoney)
    return { label: mLabel(mo), a: os.reduce((x, y) => x + y.goods, 0), b: os.reduce((x, y) => x + y.profit, 0), note: `${os.length} orders, ${os.reduce((x, y) => x + y.pairs, 0)} pairs` }
  })
  const moneyChart = months.map((mo) => {
    const due = allOrders.filter((o) => counts(o) && o.created_at.slice(0, 7) === mo).reduce((a, o) => a + orderMoney(o).receivable, 0)
    const got = payments.filter((p) => p.direction === 'in' && p.created_at.slice(0, 7) === mo).reduce((a, p) => a + Number(p.amount), 0)
    return { label: mLabel(mo), a: due, b: got }
  })

  // ---- product-wise ----
  const byProd = new Map<string, { name: string; img: string | null; pairs: number; sales: number; pabo: number }>()
  for (const o of ok) {
    const mode = orderMode(o)
    for (const i of o.order_items) {
      const k = String(i.product_id ?? i.product_name)
      const row = byProd.get(k) ?? { name: i.product_name, img: itemImg(i), pairs: 0, sales: 0, pabo: 0 }
      row.pairs += i.qty
      row.sales += i.unit_price * i.qty
      if (mode && mode !== 'commission') row.pabo += Number(mode === 'full_cod' ? i.unit_price : i.unit_reseller_price ?? i.unit_price) * i.qty
      byProd.set(k, row)
    }
  }
  const prodRows = [...byProd.values()].sort((a, b) => b.pairs - a.pairs)

  return (
    <>
      <PageHead title={me.name} sub={`Reseller #${me.id} • default: ${modeLabel(me.default_mode)}${me.created_at ? ` • joined ${new Date(me.created_at).toLocaleDateString('en-GB')}` : ''}`}>
        <Link href="/admin/resellers" className="btn-light">← All resellers</Link>
        <Link href={`/admin/resellers?edit=${me.id}`} className="btn-light"><Pencil size={14} /> Edit</Link>
        <DeleteButton action={deleteReseller.bind(null, me.id)} redirectTo="/admin/resellers" label="Delete"
          confirmText={`"${me.name}" reseller delete korbe?\n• Login bondho hoye jabe\n• ${allOrders.length} ta order thakbe, kintu reseller chara\n• Payment history muche jabe${owesMe ? `\n⚠️ Ekhono ${tk(L.balance)} pabe!` : iOwe ? `\n⚠️ Ekhono ${tk(-L.balance)} dite hobe!` : ''}`} />
      </PageHead>

      {/* BIG BALANCE */}
      <div className={`mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 ${owesMe ? 'border-blue-200 bg-blue-50' : iOwe ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}>
        <div>
          <p className="text-sm font-semibold text-neutral-600">{owesMe ? `🔵 ${me.name} tomake dibe` : iOwe ? `🔴 Tumi ${me.name} ke dibe` : '✅ Hishab clear'}</p>
          <p className={`text-4xl font-bold tracking-tight ${owesMe ? 'text-blue-700' : iOwe ? 'text-red-600' : 'text-green-600'}`}>{tk(Math.abs(L.balance))}</p>
          <p className="mt-1 text-xs text-neutral-600">
            Pabo {tk(L.receivable)} − Peyechi {tk(L.received)}{(L.earned > 0 || L.paidOut > 0) && <> • Commission {tk(L.earned)} − Diyechi {tk(L.paidOut)}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {me.phone && <a href={`tel:${me.phone}`} className="btn-light"><Phone size={14} />{me.phone}</a>}
          <PayButton id={me.id} balance={L.balance} />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-neutral-600">
          {me.payment_info && <span>💳 {me.payment_info}</span>}
          {email && <span>🔑 {email}</span>}
        </div>
        <div className="flex gap-2">
          {RANGES.map(([v, l]) => (
            <Link key={v} href={`/admin/resellers/${me.id}?r=${v}`} className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${r === v ? 'border-[#ff5a1f] bg-orange-50 text-orange-700' : 'border-line bg-white'}`}>{l}</Link>
          ))}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi k="Orders dise" v={orders.length} d={`${delivered} delivered • ${returned} return/cancel`} />
        <Kpi k="Pairs nise" v={pairs} d={`${prodRows.length} ta alada product`} />
        <Kpi k="Product er dam (pabo)" v={<span className="text-blue-700">{tk(pabo)}</span>} d={commission ? `+ commission order ${tk(commission)}` : 'ei shomoy er order theke'} />
        <Kpi k="Taka diyeche (peyechi)" v={<span className="text-green-600">{tk(gotInRange)}</span>} d={gaveInRange ? `Tumi diyecho ${tk(gaveInRange)}` : `${rangePay.filter((p) => p.direction === 'in').length} bar payment`} />
        <Kpi k="Customer sales" v={tk(sales)} d="customer price e" />
        <Kpi k="Tomar profit" v={<span className={myProfit >= 0 ? 'text-green-600' : 'text-red-600'}>{tk(myProfit)}</span>} d="shob cost bad diye" />
        <Kpi k="Avg order" v={tk(ok.length ? sales / ok.length : 0)} d={`${ok.length ? (pairs / ok.length).toFixed(1) : 0} pair / order`} />
        <Kpi k="Return rate" v={`${orders.length ? Math.round((returned / orders.length) * 100) : 0}%`} d={`${returned} of ${orders.length}`} />
      </div>

      <div className="mb-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-semibold">💰 Pabo vs Peyechi (last 6 months)</h3>
          <BarChart data={moneyChart} labelA="Pabo (order er dam)" labelB="Peyechi (payment)" colorA="#bfdbfe" colorB="#2563eb" />
        </div>
        <div className="card">
          <h3 className="mb-3 font-semibold">📦 Sales vs tomar profit (last 6 months)</h3>
          <BarChart data={salesChart} labelA="Sales" labelB="Profit" />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-x-auto">
          <h3 className="mb-2 font-semibold">Kon product koita nise</h3>
          <table className="w-full">
            <thead><tr><th className="th">Product</th><th className="th text-right">Pairs</th><th className="th text-right">Sales</th><th className="th text-right">Pabo</th></tr></thead>
            <tbody>{prodRows.map((p) => (
              <tr key={p.name}><td className="td"><div className="flex items-center gap-2"><Thumb src={p.img} /><span className="font-semibold">{p.name}</span></div></td>
                <td className="td text-right font-bold">{p.pairs}</td><td className="td text-right">{tk(p.sales)}</td><td className="td text-right text-blue-700">{p.pabo ? tk(p.pabo) : '—'}</td></tr>
            ))}</tbody>
          </table>
          {!prodRows.length && <p className="p-6 text-center text-neutral-500">Ei shomoy e kono product nai</p>}
        </div>

        <div className="grid gap-4">
          <div className="card">
            <h3 className="mb-3 font-semibold">Order status</h3>
            <Donut size={130}
              center={<div><b className="text-2xl">{orders.length}</b><div className="text-xs text-neutral-500">orders</div></div>}
              parts={[
                { label: 'Delivered', value: delivered, color: '#16a34a' },
                { label: 'Shipped', value: st('Shipped'), color: '#7c3aed' },
                { label: 'Confirmed', value: st('Confirmed'), color: '#2563eb' },
                { label: 'Pending', value: st('Pending'), color: '#f59e0b' },
                { label: 'Returned', value: st('Returned'), color: '#dc2626' },
                { label: 'Cancelled', value: st('Cancelled'), color: '#9ca3af' },
              ]}
            />
          </div>
          <div className="card">
            <h3 className="mb-2 font-semibold">💳 Payments</h3>
            <ActionForm action={addPayoutForm.bind(null, me.id)} success="Payment saved!" className="mb-3 grid gap-2 rounded-xl bg-neutral-50 p-3">
              <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white p-2.5 has-checked:border-blue-500 has-checked:bg-blue-50"><input type="radio" name="direction" value="in" defaultChecked={!iOwe} className="accent-blue-600" />⬇️ Reseller dilo</label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white p-2.5 has-checked:border-red-400 has-checked:bg-red-50"><input type="radio" name="direction" value="out" defaultChecked={iOwe} className="accent-red-600" />⬆️ Ami dilam</label>
              </div>
              <div className="grid grid-cols-[1fr_1.4fr] gap-2">
                <label className="label">Amount (৳)<input name="amount" type="number" min={1} defaultValue={Math.abs(L.balance) >= 1 ? Math.round(Math.abs(L.balance)) : ''} required className="input" /></label>
                <label className="label">Note<input name="note" className="input" placeholder="bKash TrxID / cash" /></label>
              </div>
              <button className="btn-dark">+ Save payment</button>
            </ActionForm>
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 border-b border-dashed border-line py-2 text-sm last:border-0">
                <span>
                  <span className={`mr-1 rounded-full px-2 py-0.5 text-xs font-semibold ${p.direction === 'in' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>{p.direction === 'in' ? '⬇️ Pelam' : '⬆️ Dilam'}</span>
                  {new Date(p.created_at).toLocaleDateString('en-GB')}{p.note && <span className="text-neutral-500"> • {p.note}</span>}
                </span>
                <span className="flex items-center gap-2"><b>{tk(p.amount)}</b><DeleteButton action={deletePayout.bind(null, p.id)} confirmText={`${tk(p.amount)} payment delete korbe?\nBalance abar ager moto hoye jabe.`} /></span>
              </div>
            ))}
            {!payments.length && <p className="text-sm text-neutral-500">Ekhono kono payment nai</p>}
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <h3 className="mb-2 font-semibold">📅 Mash hishebe (orders, cancel, taka)</h3>
        <ResellerMonthly view="admin" payments={payments} orders={allOrders.map((o) => { const x = orderMoney(o); return { created_at: o.created_at, status: o.status, pairs: x.pairs, amount: x.goods } })} />
      </div>
      <div className="card overflow-x-auto">
        <h3 className="mb-2 font-semibold">Shob order ({orders.length})</h3>
        <table className="w-full">
          <thead><tr><th className="th">Order</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Products</th><th className="th">System</th><th className="th text-right">COD</th><th className="th text-right">Pabo / Commission</th><th className="th text-right">Tomar profit</th><th className="th">Status</th></tr></thead>
          <tbody>{orders.map((o) => {
            const mm = orderMoney(o)
            const mode = orderMode(o)
            return (
              <tr key={o.id} className="hover:bg-neutral-50">
                <td className="td font-semibold"><Link href={`/admin/orders/${o.id}`} className="hover:text-[#ff5a1f]">{orderNo(o.id)}</Link></td>
                <td className="td whitespace-nowrap text-neutral-500">{shortDate(o.created_at)}</td>
                <td className="td">{o.customer_name}<div className="text-xs text-neutral-500">{o.phone}</div></td>
                <td className="td text-xs"><div className="grid gap-1.5">{o.order_items.map((i) => <div key={i.id} className="flex items-center gap-2"><Thumb src={photos(o.image_url)[0] || itemImg(i)} size={34} /><span>{i.product_name} ({i.size}×{i.qty})</span></div>)}</div></td>
                <td className="td text-xs text-neutral-600">{modeLabel(mode)}</td>
                <td className="td text-right">{tk(mm.cod)}</td>
                <td className="td whitespace-nowrap text-right font-semibold">{!counts(o) ? '—' : mode === 'commission' ? <span className="text-red-600">dibo {tk(mm.resellerCommission)}</span> : <span className="text-blue-700">pabo {tk(mm.receivable)}</span>}</td>
                <td className={`td text-right font-semibold ${mm.profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>{counts(o) ? tk(mm.profit) : '—'}</td>
                <td className="td"><StatusBadge s={o.status} /></td>
              </tr>
            )
          })}</tbody>
        </table>
        {!orders.length && <p className="p-8 text-center text-neutral-500">Ei shomoy e kono order nai</p>}
      </div>
    </>
  )
}
