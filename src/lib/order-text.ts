import { orderMoney } from './profit'
import { photos } from './photos'
import { orderNo, shortDate, tk } from './format'
import type { Order } from './types'

/** WhatsApp group e share korar lekha (buy price / profit thake na) */
export function orderText(o: Order) {
  const m = orderMoney(o)
  return [
    `*Order ${orderNo(o.id)}* (${o.source}) - ${shortDate(o.created_at)}`,
    `Name: ${o.customer_name}`,
    `Phone: ${o.phone}`,
    `Address: ${o.address || '-'}`,
    `Area: ${o.zone}`,
    ...o.order_items.map((i) => `Product: ${i.product_name} | Size ${i.size} x ${i.qty}`),
    ...photos(o.image_url).map((u) => `Photo: ${u}`),
    `*COD: ${tk(m.cod)}*`,
    ...(o.note ? [`Note: ${o.note}`] : []),
  ].join('\n')
}
