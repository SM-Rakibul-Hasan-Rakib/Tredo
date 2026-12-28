'use server'
import { requireReseller } from '@/lib/auth'
import { createOrder } from '@/lib/orders'
import { photos } from '@/lib/photos'
import { db } from '@/lib/supabase/admin'
import { DELIVERY, type Zone } from '@/lib/format'
import { counts } from '@/lib/profit'
import { revalidatePath, updateTag } from 'next/cache'

export async function resellerOrder(input: { name: string; phone: string; address: string; zone: Zone; productId: number; size: string; qty: number; sellPrice: number; note?: string; image_url?: string }) {
  const me = await requireReseller()
  // shudhu nijer storage er order photo link nibo
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '')}/storage/v1/object/public/products/orders/`
  const image_url = photos(input.image_url).filter((u) => u.startsWith(base)).join(' ')
  try {
    const id = await createOrder(
      { source: 'Reseller', reseller_id: me.resellerId, customer_name: input.name, phone: input.phone, address: input.address, zone: input.zone, note: input.note, image_url,
        items: [{ productId: input.productId, size: input.size, qty: Math.max(1, input.qty), unitPrice: input.sellPrice }] },
      { allowCustomPrice: true },
    )
    return { ok: true as const, id }
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : 'Error' }
  }
}

type ResellerOrderEdit = {
  id: number
  name: string
  phone: string
  address: string
  zone: Zone
  note: string
  productId: number
  size: string
  qty: number
  sellPrice: number
}

export async function editResellerOrder(input: ResellerOrderEdit) {
  const me = await requireReseller()
  const name = input.name.trim()
  const phone = input.phone.replace(/[^\d+]/g, '')
  const qty = Math.floor(Number(input.qty))
  const sellPrice = Number(input.sellPrice)
  if (!name || phone.replace(/\D/g, '').length < 11) return { ok: false, error: 'Customer name o valid phone din' }
  if (!Number.isInteger(input.productId) || !input.size || !Number.isInteger(qty) || qty < 1 || qty > 10 || !Number.isFinite(sellPrice) || sellPrice <= 0) {
    return { ok: false, error: 'Product, size, quantity, ba price thik kore din' }
  }
  if (!(input.zone in DELIVERY)) return { ok: false, error: 'Invalid delivery zone' }

  const supa = db()
  const { data: order, error: orderError } = await supa
    .from('orders')
    .select('id,status,reseller_id,order_items(id,product_id,product_name,size,qty,unit_price)')
    .eq('id', input.id)
    .eq('reseller_id', me.resellerId)
    .maybeSingle()
  if (orderError) return { ok: false, error: orderError.message }
  if (!order) return { ok: false, error: 'Order pawa jay nai' }
  if (order.status !== 'Pending') return { ok: false, error: 'Shudhu Pending order edit kora jabe' }
  const oldItems = order.order_items as { id: number; product_id: number | null; product_name: string; size: string; qty: number; unit_price: number }[]
  if (oldItems.length !== 1 || !oldItems[0].product_id) return { ok: false, error: 'Ei order edit kora jabe na; admin er sathe jogajog korun' }

  const old = oldItems[0]
  const { data: product, error: productError } = await supa
    .from('products')
    .select('id,name,buy_price,reseller_price,sell_price,stock,is_active')
    .eq('id', input.productId)
    .maybeSingle()
  if (productError) return { ok: false, error: productError.message }
  if (!product || !product.is_active) return { ok: false, error: 'Product available nai' }
  const resellerPrice = Number(product.reseller_price ?? product.sell_price)
  if (sellPrice < resellerPrice) return { ok: false, error: 'Selling price reseller price er cheye kom hote parbe na' }

  const stock = product.stock as Record<string, number>
  const oldReturned = old.product_id === product.id && old.size === input.size ? old.qty : 0
  const available = Number(stock?.[input.size] ?? 0) + oldReturned
  if (available < qty) return { ok: false, error: `${product.name} size ${input.size} e stock ache ${available} ta` }

  const { error: saveItemError } = await supa.from('order_items').update({
    product_id: product.id,
    product_name: product.name,
    size: input.size,
    qty,
    unit_price: sellPrice,
    unit_buy_price: Number(product.buy_price),
    unit_reseller_price: resellerPrice,
  }).eq('id', old.id).eq('order_id', input.id)
  if (saveItemError) return { ok: false, error: saveItemError.message }
  const { data: savedOrder, error: saveOrderError } = await supa.from('orders').update({
    customer_name: name,
    phone,
    address: input.address.trim() || null,
    zone: input.zone,
    delivery_charge: DELIVERY[input.zone].charge,
    note: input.note.trim() || null,
  }).eq('id', input.id).eq('reseller_id', me.resellerId).eq('status', 'Pending').select('id').maybeSingle()
  if (saveOrderError) return { ok: false, error: saveOrderError.message }
  if (!savedOrder) return { ok: false, error: 'Order status change hoyeche; abar refresh kore check korun' }

  if (counts(order)) {
    if (old.product_id) {
      const { error } = await supa.rpc('change_stock', { p_id: old.product_id, p_size: old.size, p_delta: old.qty })
      if (error) return { ok: false, error: `Order saved, old stock restore failed: ${error.message}` }
    }
    const { error } = await supa.rpc('change_stock', { p_id: product.id, p_size: input.size, p_delta: -qty })
    if (error) return { ok: false, error: `Order saved, new stock update failed: ${error.message}` }
  }

  updateTag('products')
  updateTag('orders-summary')
  revalidatePath('/reseller/orders')
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

export async function cancelResellerOrder(id: number) {
  const me = await requireReseller()
  const supa = db()
  const { data: order, error } = await supa.from('orders')
    .select('id,status,reseller_id,order_items(product_id,size,qty)')
    .eq('id', id)
    .eq('reseller_id', me.resellerId)
    .maybeSingle()
  if (error) return { ok: false, error: error.message }
  if (!order) return { ok: false, error: 'Order pawa jay nai' }
  if (order.status !== 'Pending') return { ok: false, error: 'Shudhu Pending order cancel kora jabe' }

  const { data: cancelled, error: updateError } = await supa.from('orders').update({ status: 'Cancelled' })
    .eq('id', id).eq('reseller_id', me.resellerId).eq('status', 'Pending').select('id').maybeSingle()
  if (updateError) return { ok: false, error: updateError.message }
  if (!cancelled) return { ok: false, error: 'Order status change hoyeche; abar refresh kore check korun' }
  for (const item of order.order_items as { product_id: number | null; size: string; qty: number }[]) {
    if (!item.product_id) continue
    const { error: stockError } = await supa.rpc('change_stock', { p_id: item.product_id, p_size: item.size, p_delta: item.qty })
    if (stockError) return { ok: false, error: `Order cancel hoyeche, stock restore failed: ${stockError.message}` }
  }
  updateTag('products')
  updateTag('orders-summary')
  revalidatePath('/reseller/orders')
  revalidatePath('/admin', 'layout')
  return { ok: true }
}
