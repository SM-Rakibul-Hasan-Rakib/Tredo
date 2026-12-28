'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { cancelResellerOrder, editResellerOrder } from '@/app/actions/reseller'
import { orderNo, shortDate, tk, type Zone } from '@/lib/format'
import type { OrderStatus } from '@/lib/types'
import { askConfirm, notify } from './swal'
import { StatusBadge, Thumb } from './ui'

type Product = { id: number; name: string; sell_price: number; reseller_price: number | null; stock: Record<string, number>; category_name: string }
type Item = { id: number; productId: number | null; unitPrice: number; name: string; size: string; qty: number; img: string | null }
type O = {
  id: number; created_at: string; status: OrderStatus; customer_name: string; phone: string
  address: string; zone: Zone; note: string; photos: string[]; items: Item[]
  cod: number; commission: number; owe: number
}

export function ResellerOrders({ orders, products }: { orders: O[]; products: Product[] }) {
  if (!orders.length) return <p className="p-8 text-center text-neutral-500">Ekhono kono order nai</p>
  return (
    <div className="overflow-x-auto"><table className="w-full">
      <thead><tr><th className="th">ID</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Product</th><th className="th text-right">COD</th><th className="th text-right">My profit / Dibo</th><th className="th">Status</th><th className="th">Action</th></tr></thead>
      <tbody>{orders.map((o) => (
        <tr key={o.id}><td className="td font-semibold">{orderNo(o.id)}</td><td className="td whitespace-nowrap text-neutral-500">{shortDate(o.created_at)}</td>
          <td className="td">{o.customer_name}<div className="text-xs text-neutral-500">{o.phone}</div></td>
          <td className="td text-xs"><div className="grid gap-1.5">{o.items.map((i) => <div key={i.id} className="flex items-center gap-2"><Thumb src={i.img} /><span>{i.name} ({i.size}×{i.qty})</span></div>)}{o.photos.length > 0 && <div className="flex flex-wrap gap-1">{o.photos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><Thumb src={u} /></a>)}</div>}</div></td>
          <td className="td text-right">{tk(o.cod)}</td><td className="td text-right font-semibold text-green-600">{['Cancelled', 'Returned'].includes(o.status) ? '—' : o.owe ? <span className="text-blue-700">dibo {tk(o.owe)}</span> : tk(o.commission)}</td><td className="td"><StatusBadge s={o.status} /></td>
          <td className="td"><OrderControls order={o} products={products} /></td>
        </tr>
      ))}</tbody>
    </table></div>
  )
}

function OrderControls({ order, products }: { order: O; products: Product[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const item = order.items[0]
  const canEdit = order.status === 'Pending' && !!item?.productId
  const [productId, setProductId] = useState(item?.productId ?? products[0]?.id ?? 0)
  const [size, setSize] = useState(item?.size ?? '')
  const product = products.find((p) => p.id === productId)
  const sizes = product ? Object.entries(product.stock).filter(([candidate, qty]) => qty > 0 || (product.id === item?.productId && candidate === item.size)).map(([candidate]) => candidate) : []

  const cancel = async () => {
    if (!(await askConfirm({ title: 'Order cancel korben?', text: 'Cancel hole stock abar catalog e ferot jabe.' }))) return
    start(async () => {
      try {
        const result = await cancelResellerOrder(order.id)
        if (!result.ok) { notify('Cancel hoy nai', { type: 'error', text: result.error }); return }
        notify('Order cancelled')
        router.refresh()
      } catch (error) {
        notify('Cancel hoy nai', { type: 'error', text: error instanceof Error ? error.message : 'Abar try korun' })
      }
    })
  }

  if (order.status !== 'Pending') return <span className="text-xs text-neutral-400">—</span>
  return (
    <>
      <div className="flex flex-col gap-1.5">
        {canEdit && <button type="button" onClick={() => setOpen(true)} className="btn-light px-3 py-1.5 text-xs">Edit</button>}
        <button type="button" disabled={pending} onClick={cancel} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 disabled:opacity-50">{pending ? 'Please wait…' : 'Cancel'}</button>
      </div>
      {open && item && (
        <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/50 p-4" onClick={() => setOpen(false)}>
          <form
            className="my-auto grid w-full max-w-xl grid-cols-2 gap-3 rounded-2xl bg-white p-5"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault()
              if (!product) return
              const fd = new FormData(event.currentTarget)
              start(async () => {
                try {
                  const result = await editResellerOrder({
                    id: order.id,
                    name: String(fd.get('name') ?? ''),
                    phone: String(fd.get('phone') ?? ''),
                    address: String(fd.get('address') ?? ''),
                    zone: String(fd.get('zone')) as Zone,
                    note: String(fd.get('note') ?? ''),
                    productId,
                    size,
                    qty: Number(fd.get('qty')),
                    sellPrice: Number(fd.get('sellPrice')),
                  })
                  if (!result.ok) { notify('Save hoy nai', { type: 'error', text: result.error }); return }
                  notify('Order updated')
                  setOpen(false)
                  router.refresh()
                } catch (error) {
                  notify('Save hoy nai', { type: 'error', text: error instanceof Error ? error.message : 'Abar try korun' })
                }
              })
            }}
          >
            <h2 className="col-span-2 text-lg font-bold">Edit {orderNo(order.id)}</h2>
            <label className="label">Customer name<input name="name" required defaultValue={order.customer_name} className="input" /></label>
            <label className="label">Phone<input name="phone" required defaultValue={order.phone} className="input" /></label>
            <label className="label col-span-2">Address<input name="address" defaultValue={order.address} className="input" /></label>
            <label className="label">Zone<select name="zone" defaultValue={order.zone} className="input"><option>Inside Dhaka</option><option>Outside Dhaka</option></select></label>
            <label className="label">Product<select value={productId} onChange={(event) => {
              const nextId = Number(event.target.value)
              setProductId(nextId)
              const nextProduct = products.find((p) => p.id === nextId)
              setSize(nextProduct ? Object.entries(nextProduct.stock).find(([, qty]) => qty > 0)?.[0] ?? '' : '')
            }} className="input">{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="label">Size<select value={size} onChange={(event) => setSize(event.target.value)} className="input">{sizes.map((candidate) => <option key={candidate}>{candidate}</option>)}</select></label>
            <label className="label">Quantity<input name="qty" type="number" min={1} max={10} required defaultValue={item.qty} className="input" /></label>
            <label className="label">Selling price / pair<input name="sellPrice" type="number" min={1} step="any" required defaultValue={item.unitPrice} className="input" /></label>
            <label className="label col-span-2">Note<input name="note" defaultValue={order.note} className="input" /></label>
            <p className="col-span-2 text-xs text-neutral-500">Shudhu Pending order edit/cancel kora jabe. Product/size/quantity change hole stock update hobe.</p>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} className="btn-light justify-center">Close</button>
            <button disabled={pending || !size} className="btn-dark justify-center">{pending ? 'Saving…' : 'Save changes'}</button>
          </form>
        </div>
      )}
    </>
  )
}
