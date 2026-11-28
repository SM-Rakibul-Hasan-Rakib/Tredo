import { requireAdmin } from '@/lib/auth'
import { listOrders, listPayouts, listResellers } from '@/lib/admin-data'
import { counts, orderMoney, resellerLedger } from '@/lib/profit'
import { tk } from '@/lib/format'
import { Kpi, PageHead } from '@/components/admin/ui'
import Link from 'next/link'
import { BarChart3, Pencil } from 'lucide-react'
import { HBars } from '@/components/admin/charts'
import { AddResellerForm, EditResellerForm, PayButton } from '@/components/admin/reseller-forms'
import { DeleteButton } from '@/components/admin/delete-button'
import { deletePayout, deleteReseller } from '@/app/actions/admin'
import { db } from '@/lib/supabase/admin'

export default async function Resellers({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin()
  const { edit } = await searchParams
  const [rs, orders, payouts] = await Promise.all([listResellers(), listOrders(), listPayouts()])
  const ed = rs.find((r) => r.id === Number(edit))
  const edEmail = ed?.user_id ? (await db().auth.admin.getUserById(ed.user_id)).data.user?.email ?? '' : ''
  const edPayouts = ed ? payouts.filter((p) => p.reseller_id === ed.id) : []
  const stats = rs.map((r) => {
    const os = orders.filter((o) => o.reseller_id === r.id)
    const L = resellerLedger(os, payouts.filter((p) => p.reseller_id === r.id))
    return { r, os, L, sales: os.filter(counts).reduce((a, o) => a + orderMoney(o).goods, 0), mine: os.filter(counts).reduce((a, o) => a + orderMoney(o).profit, 0), pairs: os.filter(counts).reduce((a, o) => a + orderMoney(o).pairs, 0) }
  })
  return (
    <>
      <PageHead title="Resellers" sub="Ke koita order dise, koto taka pabe / dibe — naam e click korle puro details & chart" />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi k="Resellers" v={rs.length} d={`${stats.reduce((a, s) => a + s.os.length, 0)} orders • ${stats.reduce((a, s) => a + s.pairs, 0)} pairs`} />
        <Kpi k="Reseller sales" v={tk(stats.reduce((a, s) => a + s.sales, 0))} />
        <Kpi k="🔵 Reseller ra tomake dibe" v={<span className="text-blue-700">{tk(stats.reduce((a, s) => a + Math.max(0, s.L.balance), 0))}</span>} d={`${stats.filter((s) => s.L.balance >= 1).length} jon er kache due`} />
        <Kpi k="🔴 Tumi reseller der dibe" v={<span className="text-red-600">{tk(stats.reduce((a, s) => a + Math.max(0, -s.L.balance), 0))}</span>} d="commission baki" />
      </div>
      {stats.length > 0 && (
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <div className="card">
            <h3 className="mb-3 font-semibold">Ke koto becheche (sales)</h3>
            <HBars rows={[...stats].sort((a, b) => b.sales - a.sales).slice(0, 10).map((s) => ({ label: <Link href={`/admin/resellers/${s.r.id}`} className="hover:text-[#ff5a1f]">{s.r.name}</Link>, value: s.sales, sub: `${s.pairs} pairs` }))} />
          </div>
          <div className="card">
            <h3 className="mb-3 font-semibold">Ke koita pair nise</h3>
            <HBars fmt={(n) => `${n} pairs`} rows={[...stats].sort((a, b) => b.pairs - a.pairs).slice(0, 10).map((s) => ({ label: <Link href={`/admin/resellers/${s.r.id}`} className="hover:text-[#ff5a1f]">{s.r.name}</Link>, value: s.pairs, color: '#7c3aed' }))} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Reseller</th><th className="th text-right">Orders</th><th className="th text-right">Pairs</th><th className="th text-right">Sales</th><th className="th text-right">Your profit</th><th className="th text-right">Pabo (total)</th><th className="th text-right">Peyechi</th><th className="th text-right">Balance</th><th className="th text-right">Actions</th></tr></thead>
            <tbody>{stats.map((s) => (
              <tr key={s.r.id} className={ed?.id === s.r.id ? 'bg-blue-50' : ''}>
                <td className="td"><Link href={`/admin/resellers/${s.r.id}`} className="font-semibold hover:text-[#ff5a1f] hover:underline">{s.r.name}</Link><div className="text-xs text-neutral-500">{s.r.phone} • {s.r.payment_info}</div></td>
                <td className="td text-right">{s.os.length}</td><td className="td text-right">{s.pairs}</td><td className="td text-right">{tk(s.sales)}</td><td className="td text-right text-green-600">{tk(s.mine)}</td>
                <td className="td text-right">{tk(s.L.receivable)}</td><td className="td text-right">{tk(s.L.received)}</td>
                <td className="td whitespace-nowrap text-right font-bold">{Math.abs(s.L.balance) < 1 ? <span className="text-green-600">Settled</span> : s.L.balance > 0 ? <span className="text-blue-700">Pabo {tk(s.L.balance)}</span> : <span className="text-red-600">Dibo {tk(-s.L.balance)}</span>}</td>
                <td className="td"><div className="flex items-center justify-end gap-1.5">
                  <PayButton id={s.r.id} balance={s.L.balance} />
                  <Link href={`/admin/resellers/${s.r.id}`} title="Details & chart" className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 text-xs font-semibold hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"><BarChart3 size={15} />Details</Link>
                  <Link href={`/admin/resellers?edit=${s.r.id}`} scroll={false} aria-label="Edit" title="Edit" className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><Pencil size={15} /></Link>
                  <DeleteButton action={deleteReseller.bind(null, s.r.id)} redirectTo={ed?.id === s.r.id ? '/admin/resellers' : undefined}
                    confirmText={`"${s.r.name}" reseller delete korbe?\n• Login bondho hoye jabe\n• ${s.os.length} ta order thakbe, kintu reseller chara\n• Payment history muche jabe${Math.abs(s.L.balance) >= 1 ? `\n⚠️ Ekhono ${s.L.balance > 0 ? `${tk(s.L.balance)} pabe` : `${tk(-s.L.balance)} dite hobe`}!` : ''}`} />
                </div></td>
              </tr>
            ))}</tbody>
          </table>
          {!rs.length && <p className="p-8 text-center text-neutral-500">No resellers yet</p>}
        </div>
        {ed ? (
          <div className="grid gap-4 lg:sticky lg:top-6">
            <EditResellerForm key={ed.id} r={ed} email={edEmail} />
            <div className="card">
              <h3 className="mb-2 font-semibold">Payment history — {ed.name}</h3>
              {edPayouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 border-b border-dashed border-line py-2 text-sm last:border-0">
                  <span>{p.direction === 'in' ? '⬇️ Pelam' : '⬆️ Dilam'} • {new Date(p.created_at).toLocaleDateString('en-GB')}{p.note && <span className="text-neutral-500"> • {p.note}</span>}</span>
                  <span className="flex items-center gap-2"><b>{tk(p.amount)}</b><DeleteButton action={deletePayout.bind(null, p.id)} confirmText={`${tk(p.amount)} payment entry delete korbe?\nBalance abar ager moto hoye jabe.`} /></span>
                </div>
              ))}
              {!edPayouts.length && <p className="text-sm text-neutral-500">Ekhono kono payout nai</p>}
            </div>
          </div>
        ) : (
          <AddResellerForm />
        )}
      </div>
    </>
  )
}
