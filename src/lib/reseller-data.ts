import 'server-only'
import { db } from './supabase/admin'
import { photos } from './photos'
import { listOrders, listPayouts } from './admin-data'
import { counts, orderMoney, resellerLedger } from './profit'
import type { Zone } from './format'

/** Products for resellers — NO buy price */
export async function resellerCatalog() {
  const supa = db()
  const [{ data: products, error: productsError }, { data: categories, error: categoriesError }] = await Promise.all([
    supa.from('products').select('id,name,category_id,sell_price,reseller_price,stock,images').eq('is_active', true).order('created_at', { ascending: false }),
    supa.from('categories').select('id,name').order('sort_order'),
  ])
  if (productsError) throw new Error(`Catalog load failed: ${productsError.message}`)
  if (categoriesError) throw new Error(`Catalog categories load failed: ${categoriesError.message}`)
  const categoryNames = new Map((categories ?? []).map((category) => [category.id, category.name]))
  return (products ?? []).map((product) => ({
    ...product,
    category_name: categoryNames.get(product.category_id ?? -1) ?? 'Other products',
  })) as { id: number; name: string; category_id: number | null; category_name: string; sell_price: number; reseller_price: number | null; stock: Record<string, number>; images: string[] }[]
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
    address: o.address ?? '', zone: (o.zone === 'Outside Dhaka' ? 'Outside Dhaka' : 'Inside Dhaka') as Zone, note: o.note ?? '',
    items: o.order_items.map((i) => ({ id: i.id, productId: i.product_id, unitPrice: i.unit_price, name: i.product_name, size: i.size, qty: i.qty, img: i.product?.images?.[0] ?? null })),
    cod: orderMoney(o).cod, goods: orderMoney(o).goods, pairs: orderMoney(o).pairs, commission: orderMoney(o).resellerCommission, owe: orderMoney(o).receivable,
  }))
  return { reseller: r.data, orders: safe, earned, pending, paid, due: earned - paid, sales, payouts, balance: L.balance, owe: L.pabo, received: L.received }
}
