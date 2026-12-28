'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { resellerOrder } from '@/app/actions/reseller'
import { DELIVERY, tk, type Zone } from '@/lib/format'
import type { ParsedOrder } from '@/lib/parse-order'
import { Row } from './ui'
import { PasteBox } from './paste-box'
import { PhotosField } from './photos-field'
import { notify } from './swal'

type P = { id: number; name: string; sell_price: number; reseller_price: number | null; stock: Record<string, number> }
const inStock = (p?: P) => (p ? Object.entries(p.stock).filter(([, q]) => q > 0).map(([s]) => s) : [])

export function ResellerOrderForm({ products, initial }: { products: P[]; initial?: number }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [err, setErr] = useState('')
  const [pid, setPid] = useState(initial ?? products[0]?.id)
  const p = products.find((x) => x.id === pid)
  const sizes = inStock(p)
  const [size, setSize] = useState(sizes[0] ?? '')
  const [wanted, setWanted] = useState('') // message e je size chilo
  const [qty, setQty] = useState(1)
  const [sell, setSell] = useState(p?.sell_price ?? 0)
  const [zone, setZone] = useState<Zone>('Inside Dhaka')
  const [due, setDue] = useState<number>()
  const [c, setC] = useState({ name: '', phone: '', address: '', note: '' })
  const [image, setImage] = useState('')
  const [formKey, setFormKey] = useState(0)
  if (!p) return <p className="card text-neutral-500">No products in stock</p>
  const rp = p.reseller_price ?? p.sell_price

  // due = customer er total, tai pair er dam = (due - delivery) / qty
  const priceFrom = (d: number, z: Zone, q: number) => Math.round(((d - DELIVERY[z].charge) / Math.max(1, q)) * 100) / 100
  const fill = (o: ParsedOrder) => {
    setC((x) => ({ name: o.name ?? x.name, phone: o.phone ?? x.phone, address: o.address ?? x.address, note: o.note ?? x.note }))
    const z = o.zone ?? zone
    setZone(z)
    if (o.size) { setWanted(o.size); setSize(sizes.includes(o.size) ? o.size : '') }
    if (o.due) { setDue(o.due); setSell(priceFrom(o.due, z, qty)) }
  }
  const pickProduct = (id: number) => {
    const np = products.find((x) => x.id === id)!
    const s = inStock(np)
    setPid(np.id)
    setSize(wanted ? (s.includes(wanted) ? wanted : '') : (s[0] ?? ''))
    if (!due) setSell(np.sell_price)
  }
  const submit = () => start(async () => {
    setErr('')
    const r = await resellerOrder({ ...c, zone, productId: p.id, size, qty, sellPrice: sell, image_url: image })
    if (r.ok) {
      notify('Order created!', { text: `Order #${1000 + r.id} save hoyeche` })
      setC({ name: '', phone: '', address: '', note: '' })
      setSize(inStock(p)[0] ?? '')
      setWanted('')
      setQty(1)
      setSell(p.sell_price)
      setZone('Inside Dhaka')
      setDue(undefined)
      setImage('')
      setFormKey((key) => key + 1)
      router.refresh()
    }
    else setErr(r.error)
  })
  const field = (k: keyof typeof c, label: string, cls = '', required = true) => (
    <label className={`label ${cls}`}>{label}<input required={required} value={c[k]} onChange={(e) => setC((x) => ({ ...x, [k]: e.target.value }))} className="input" /></label>
  )

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="grid-cols-[minmax(0,1fr)] card grid gap-3 sm:grid-cols-2">
        <PasteBox key={formKey} onFill={fill} />
        <label className="label sm:col-span-2">Product<select value={pid} onChange={(e) => pickProduct(Number(e.target.value))} className="input">{products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        {field('name', 'Customer name')}{field('phone', 'Customer phone')}
        {field('address', 'Address', 'sm:col-span-2')}
        <label className="label">Size<select value={size} onChange={(e) => { setSize(e.target.value); setWanted(e.target.value) }} className="input"><option value="" disabled>Size select koro</option>{sizes.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="label">Qty<input type="number" min={1} value={qty} onChange={(e) => { const q = Number(e.target.value); setQty(q); if (due) setSell(priceFrom(due, zone, q)) }} className="input" /></label>
        {wanted && !size && <p className="text-sm text-red-600 sm:col-span-2">Size {wanted} ei product e stock e nai.</p>}
        <label className="label">Total price (delivery soho)<input type="number" value={due ?? sell * qty + DELIVERY[zone].charge} onChange={(e) => { const d = Number(e.target.value); setDue(d || undefined); setSell(d ? priceFrom(d, zone, qty) : 0) }} className="input" /></label>
        <label className="label">Your selling price (per pair)<input type="number" step="any" value={sell} onChange={(e) => { setDue(undefined); setSell(Number(e.target.value)) }} className="input" /></label>
        <label className="label">Zone<select value={zone} onChange={(e) => { const z = e.target.value as Zone; setZone(z); if (due) setSell(priceFrom(due, z, qty)) }} className="input"><option>Inside Dhaka</option><option>Outside Dhaka</option></select></label>
        {field('note', 'Note', 'sm:col-span-2', false)}
        <div className="sm:col-span-2"><PhotosField key={formKey} name="image_url" onChange={setImage} /></div>
        {err && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-600 sm:col-span-2">{err}</p>}
        <button disabled={pending || !size} className="btn bg-[#ff5a1f] text-white sm:col-span-2">{pending ? 'Submitting…' : 'Submit order'}</button>
      </div>
      <div className="card">
        <h3 className="mb-2 font-semibold">Your earning</h3>
        <Row l="Customer pays (COD)" v={tk(sell * qty + DELIVERY[zone].charge)} /><Row l="Your cost" v={tk(rp * qty)} />
        <Row l={<b>Your profit</b>} v={<b className={sell >= rp ? 'text-green-600' : 'text-red-600'}>{tk((sell - rp) * qty)}</b>} />
        {sell < rp && <p className="mt-2 text-sm text-red-600">⚠️ Selling price reseller price er cheye kom!</p>}
      </div>
    </form>
  )
}
