'use server'
import { requireReseller } from '@/lib/auth'
import { createOrder } from '@/lib/orders'
import { photos } from '@/lib/photos'
import type { Zone } from '@/lib/format'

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
