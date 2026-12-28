import 'server-only'
import { db } from './supabase/admin'
import { photos } from './photos'
import { listOrders, listPayouts } from './admin-data'
import { counts, orderMoney, resellerLedger } from './profit'

/** Products for resellers — NO buy price */
export async function resellerCatalog() {
  const { data } = await db().from('products').select('id,name,sell_price,reseller_price,stock,images').eq('is_active', true).order('created_at', { ascending: false })
  return (data ?? []) as { id: number; name: string; sell_price: number; reseller_price: number | null; stock: Record<string, number>; images: string[] }[]
}

export async function resellerSummary(resellerId: number) {
  const [orders, payouts, r] = await Promise.all([listOrders({ resellerId }), listPayouts(resellerId), db().from('resellers').select('*').eq('id', resellerId).single()])
  const L = resellerLedger(orders, payouts)
  const earned = L.earned
  const pending = orders.filter((o) => ['Pending', 'Confirmed', 'Shipped'].includes(o.status)).reduce((a, o) => a + orderMoney(o).resellerCommission, 0)
  const paid = L.paidOut
  const sales = orders.filter(counts).reduce((a, o) => a + orderMoney(o).goods, 0)
  // strip hidden numbers before sending to the page
  const safe = orders.map((o) => ({
    id: o.id, created_at: o.created_at, status: o.status, customer_name: o.customer_name, phone: o.phone,
    photos: photos(o.image_url),
    items: o.order_items.map((i) => ({ id: i.id, name: i.product_name, size: i.size, qty: i.qty, img: i.product?.images?.[0] ?? null })),
    cod: orderMoney(o).cod, goods: orderMoney(o).goods, pairs: orderMoney(o).pairs, commission: orderMoney(o).resellerCommission, owe: orderMoney(o).receivable,
  }))
  return { reseller: r.data, orders: safe, earned, pending, paid, due: earned - paid, sales, payouts, balance: L.balance, owe: L.pabo, received: L.received }
}
