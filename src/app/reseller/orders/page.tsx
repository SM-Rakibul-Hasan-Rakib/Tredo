import { requireReseller } from '@/lib/auth'
import { resellerSummary } from '@/lib/reseller-data'
import { tk } from '@/lib/format'
import { PageHead } from '@/components/admin/ui'
import { ResellerOrders } from '@/components/admin/reseller-orders'
import { resellerCatalog } from '@/lib/reseller-data'

export default async function MyOrders() {
  const me = await requireReseller()
  const [s, products] = await Promise.all([resellerSummary(me.resellerId), resellerCatalog()])
  return (
    <>
      <PageHead title="My Orders" sub={`Payout due ${tk(Math.max(0, s.due))} • Paid ${tk(s.paid)}`} />
      <div className="card"><ResellerOrders orders={s.orders} products={products} /></div>
    </>
  )
}
