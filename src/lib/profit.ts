import type { Order, Payout } from './types'

/**
 * Every number for one order. Buy price, courier, packaging, reseller commission are subtracted.
 * Reseller orders have 4 systems (reseller_mode):
 *   commission              → COD tumi pao, reseller commission pay (resellerCommission)
 *   reseller_price          → reseller tomake reseller price × qty dey (receivable)
 *   reseller_price_delivery → reseller price × qty + delivery charge dey (receivable)
 *   full_cod                → reseller customer er puro COD tomake dey (receivable)
 */
export function orderMoney(o: Order) {
  const items = o.order_items || []
  const goods = items.reduce((a, i) => a + i.unit_price * i.qty, 0)
  const cogs = items.reduce((a, i) => a + i.unit_buy_price * i.qty, 0)
  const resGoods = items.reduce((a, i) => a + Number(i.unit_reseller_price ?? i.unit_price) * i.qty, 0)
  const revenue = goods - Number(o.discount) + Number(o.delivery_charge) // what customer pays (COD + advance)
  const mode = orderMode(o)

  let resellerCommission = 0 // ami reseller ke dibo
  let receivable = 0 // reseller amake dibe
  let income = revenue // amar haate ashe
  if (mode === 'commission') {
    resellerCommission = items.reduce((a, i) => a + Math.max(0, (i.unit_price - (i.unit_reseller_price ?? i.unit_price)) * i.qty), 0)
  } else if (mode === 'reseller_price') {
    receivable = resGoods
    income = resGoods
  } else if (mode === 'reseller_price_delivery') {
    receivable = resGoods + Number(o.delivery_charge)
    income = receivable
  } else if (mode === 'full_cod') {
    receivable = revenue
  }
  const profit = income - cogs - Number(o.courier_cost) - Number(o.packaging_cost) - resellerCommission
  const cod = revenue - Number(o.advance)
  return { goods, cogs, resellerCommission, receivable, revenue, profit, cod, pairs: items.reduce((a, i) => a + i.qty, 0) }
}

/** reseller order hole tar system, na hole null */
export const orderMode = (o: Pick<Order, 'reseller_id' | 'reseller_mode'>) => (o.reseller_id ? (o.reseller_mode ?? 'commission') : null)

export const counts = (o: Pick<Order, 'status'>) => !['Cancelled', 'Returned'].includes(o.status)

/**
 * Reseller er sathe puro hishab.
 *  pabo  = reseller amake dibe (receivable, active order)  − reseller je taka diyeche (in)
 *  dibo  = commission (delivered order)                     − ami je taka diyechi (out)
 *  balance > 0 → reseller amake dibe,  < 0 → ami reseller ke dibo
 */
export function resellerLedger(orders: Order[], payments: Payout[]) {
  const ms = orders.filter(counts).map(orderMoney)
  const receivable = ms.reduce((a, m) => a + m.receivable, 0)
  const earned = orders.filter((o) => o.status === 'Delivered').reduce((a, o) => a + orderMoney(o).resellerCommission, 0)
  const received = payments.filter((p) => p.direction === 'in').reduce((a, p) => a + Number(p.amount), 0)
  const paidOut = payments.filter((p) => p.direction !== 'in').reduce((a, p) => a + Number(p.amount), 0)
  const pabo = receivable - received
  const dibo = earned - paidOut
  return { receivable, received, earned, paidOut, pabo, dibo, balance: pabo - dibo }
}
