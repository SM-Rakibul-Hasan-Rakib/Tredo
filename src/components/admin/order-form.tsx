'use client'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { createAdminOrder } from '@/app/actions/admin'
import { DELIVERY, sizesOf, tk, type Zone } from '@/lib/format'
import { RESELLER_MODES, type OrderSource, type OrderStatus, type Product, type Reseller, type ResellerMode } from '@/lib/types'
import { Row } from './ui'
import { PhotosField } from './photos-field'
import { notify } from './swal'
import { PasteBox } from './paste-box'
import type { ParsedOrder } from '@/lib/parse-order'

type Line = { productId: number; size: string; qty: number; unitPrice: number }

export function OrderForm({ products, resellers }: { products: Product[]; resellers: Reseller[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [err, setErr] = useState('')
  const [src, setSrc] = useState<OrderSource>('Messenger')
  const blank = () => ({ name: '', phone: '', address: '', zone: 'Inside Dhaka' as Zone, delivery_charge: DELIVERY['Inside Dhaka'].charge as number, courier_cost: DELIVERY['Inside Dhaka'].courier as number, courier_name: 'Steadfast', packaging_cost: 25, discount: 0, advance: 0, status: 'Pending' as OrderStatus, note: '', reseller_id: resellers[0]?.id ?? 0, image_url: '', reseller_mode: (resellers[0]?.default_mode ?? 'commission') as ResellerMode })
  const [f, setF] = useState(blank)
  const first = products[0]
  const firstLines = (): Line[] => (first ? [{ productId: first.id, size: sizesOf(first.stock)[0] ?? '', qty: 1, unitPrice: first.sell_price }] : [])
  const [lines, setLines] = useState<Line[]>(firstLines)
  const [formKey, setFormKey] = useState(0)
  const [total, setTotal] = useState<number>() // customer er total (delivery soho)
  const [wanted, setWanted] = useState('') // message e je size chilo
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }))
  const p = (id: number) => products.find((x) => x.id === id)!

  const fill = (o: ParsedOrder) => {
    setF((x) => {
      const z = o.zone ?? x.zone
      return { ...x, name: o.name ?? x.name, phone: o.phone ?? x.phone, address: o.address ?? x.address, note: o.note ?? x.note, ...(o.zone ? { zone: z, delivery_charge: DELIVERY[z].charge, courier_cost: DELIVERY[z].courier } : {}) }
    })
    if (o.due) setTotal(o.due + f.advance)
    if (o.size) {
      const size = o.size
      setWanted(size)
      setLines((ls) => ls.map((l, k) => (k ? l : { ...l, size: sizesOf(p(l.productId).stock).includes(size) ? size : '' })))
    }
  }
  // total dile 1st product er dam nije hisab hoy; delivery, qty, discount bodlale-o thik thake
  const priced = lines.map((l, k) => {
    if (k || !total) return l
    const others = lines.slice(1).reduce((a, x) => a + x.unitPrice * x.qty, 0)
    return { ...l, unitPrice: Math.round(((total - f.delivery_charge + f.discount - others) / Math.max(1, l.qty)) * 100) / 100 }
  })
  const zone = (z: Zone) => setF((x) => ({ ...x, zone: z, delivery_charge: DELIVERY[z].charge, courier_cost: DELIVERY[z].courier }))

  const calc = useMemo(() => {
    const goods = priced.reduce((a, l) => a + l.unitPrice * l.qty, 0)
    const cogs = priced.reduce((a, l) => a + (p(l.productId)?.buy_price ?? 0) * l.qty, 0)
    const isRes = src === 'Reseller'
    const resGoods = priced.reduce((a, l) => a + (p(l.productId)?.reseller_price ?? l.unitPrice) * l.qty, 0)
    const rc = isRes && f.reseller_mode === 'commission' ? priced.reduce((a, l) => a + Math.max(0, (l.unitPrice - (p(l.productId)?.reseller_price ?? l.unitPrice)) * l.qty), 0) : 0
    const pabo = !isRes || f.reseller_mode === 'commission' ? 0 : f.reseller_mode === 'reseller_price' ? resGoods : f.reseller_mode === 'reseller_price_delivery' ? resGoods + f.delivery_charge : goods - f.discount + f.delivery_charge
    const income = pabo || null
    const revenue = goods - f.discount + f.delivery_charge
    return { goods, cogs, rc, revenue, pabo, profit: (income ?? revenue) - cogs - f.courier_cost - f.packaging_cost - rc }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced, f, src])

  const submit = () =>
    start(async () => {
      setErr('')
      const r = await createAdminOrder({
        source: src, status: f.status, customer_name: f.name, phone: f.phone, address: f.address, zone: f.zone,
        delivery_charge: f.delivery_charge, courier_cost: f.courier_cost, courier_name: f.courier_name, packaging_cost: f.packaging_cost,
        discount: f.discount, advance: f.advance, note: f.note, reseller_id: src === 'Reseller' ? f.reseller_id : null, reseller_mode: src === 'Reseller' ? f.reseller_mode : undefined, items: priced, image_url: f.image_url || null,
      })
      if (r.ok) {
        notify('Order created!', { text: `Order #${1000 + r.id} save hoyeche` })
        // sob input clear, tarpor orders page e
        setF(blank()); setLines(firstLines()); setSrc('Messenger'); setTotal(undefined); setWanted(''); setFormKey((k) => k + 1)
        router.push('/admin/orders'); router.refresh()
      }
      else { setErr(r.error); notify('Order save hoy nai', { type: 'error', text: r.error }) }
    })

  const num = (k: keyof typeof f, label: string) => <label className="label">{label}<input type="number" value={f[k] as number} onChange={(e) => set(k, Number(e.target.value))} className="input" /></label>

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="grid-cols-[minmax(0,1fr)] card grid gap-3 sm:grid-cols-2">
        <div className="label sm:col-span-2">Order source
          <div className="flex flex-wrap gap-2">{(['Messenger', 'WhatsApp', 'Website', 'Reseller', 'Other'] as OrderSource[]).map((s) => <button type="button" key={s} onClick={() => setSrc(s)} className={`rounded-lg border px-3 py-2 text-sm ${src === s ? 'border-[#ff5a1f] bg-orange-50 text-orange-700' : 'border-line'}`}>{s}</button>)}</div>
        </div>
        <PasteBox key={formKey} onFill={fill} />
        <label className="label">Customer name<input value={f.name} onChange={(e) => set('name', e.target.value)} className="input" /></label>
        <label className="label">Phone<input value={f.phone} onChange={(e) => set('phone', e.target.value)} className="input" /></label>
        <label className="label sm:col-span-2">Address<input value={f.address} onChange={(e) => set('address', e.target.value)} className="input" /></label>

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[13px] font-semibold text-neutral-700">Products</p>
          {priced.map((l, k) => {
            const prod = p(l.productId)
            const upd = (patch: Partial<Line>) => setLines((ls) => ls.map((x, j) => (j === k ? { ...x, ...patch } : x)))
            return (
              <div key={k} className="mb-3 grid grid-cols-[1fr_1fr_1.4fr_28px] gap-2 sm:grid-cols-[1fr_80px_64px_100px_28px]">
                <select value={l.productId} onChange={(e) => { const np = p(Number(e.target.value)); const sz = sizesOf(np.stock); upd({ productId: np.id, size: !k && wanted ? (sz.includes(wanted) ? wanted : '') : (sz[0] ?? ''), unitPrice: np.sell_price }) }} className="input col-span-4 sm:col-span-1">
                  {products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <select value={l.size} onChange={(e) => { upd({ size: e.target.value }); if (!k) setWanted('') }} className="input"><option value="" disabled>Size</option>{sizesOf(prod?.stock ?? {}).map((s) => <option key={s} value={s}>{s} ({prod.stock[s]})</option>)}</select>
                <input type="number" min={1} value={l.qty} onChange={(e) => upd({ qty: Number(e.target.value) })} className="input" />
                <input type="number" value={l.unitPrice} onChange={(e) => { setTotal(undefined); upd({ unitPrice: Number(e.target.value) }) }} className="input" title="Selling price" />
                <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== k))} aria-label="Remove" className="grid h-10 place-items-center text-neutral-400 hover:text-red-600">✕</button>
              </div>
            )
          })}
          {first && <button type="button" onClick={() => setLines((ls) => [...ls, { productId: first.id, size: sizesOf(first.stock)[0] ?? '', qty: 1, unitPrice: first.sell_price }])} className="text-sm font-semibold text-[#ff5a1f]">+ Add another product</button>}
        </div>

        {wanted && lines[0]?.size === '' && <p className="text-sm text-red-600 sm:col-span-2">Size {wanted} ei product e nai. Thik product select korun.</p>}
        <label className="label sm:col-span-2">Total price (delivery soho)<input type="number" value={total ?? calc.revenue} onChange={(e) => setTotal(Number(e.target.value) || undefined)} className="input" /></label>
        <label className="label">Delivery zone<select value={f.zone} onChange={(e) => zone(e.target.value as Zone)} className="input"><option>Inside Dhaka</option><option>Outside Dhaka</option></select></label>
        <label className="label">Courier<select value={f.courier_name} onChange={(e) => set('courier_name', e.target.value)} className="input">{['Steadfast', 'Pathao', 'RedX', 'Sundarban', 'Self delivery'].map((c) => <option key={c}>{c}</option>)}</select></label>
        {num('delivery_charge', 'Delivery charge (customer theke)')}{num('courier_cost', '🔒 Courier cost (actual)')}
        {num('packaging_cost', '🔒 Packaging / other')}{num('discount', 'Discount')}{num('advance', 'Advance paid')}
        <label className="label">Status<select value={f.status} onChange={(e) => set('status', e.target.value)} className="input">{['Pending', 'Confirmed', 'Shipped', 'Delivered'].map((s) => <option key={s}>{s}</option>)}</select></label>
        {src === 'Reseller' && <label className="label">Reseller<select value={f.reseller_id} onChange={(e) => { const rid = Number(e.target.value); setF((x) => ({ ...x, reseller_id: rid, reseller_mode: (resellers.find((r) => r.id === rid)?.default_mode ?? 'commission') as ResellerMode })) }} className="input">{resellers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
        {src === 'Reseller' && <label className="label">💰 Taka kivabe?<select value={f.reseller_mode} onChange={(e) => set('reseller_mode', e.target.value)} className="input">{RESELLER_MODES.map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}</select><span className="font-normal text-xs text-neutral-500">{RESELLER_MODES.find((m) => m.v === f.reseller_mode)?.hint}</span></label>}
        <label className="label sm:col-span-2">Note<input value={f.note} onChange={(e) => set('note', e.target.value)} className="input" /></label>
        <div className="sm:col-span-2"><PhotosField key={formKey} name="image_url" onChange={(u) => set('image_url', u)} /></div>
        {err && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-600 sm:col-span-2">{err}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0f1115] p-4 text-white sm:col-span-2">
          <div><p className="text-xs uppercase tracking-wider text-white/60">Total COD</p><p className="text-xs text-white/60">Products {tk(calc.goods - f.discount)} + Delivery {tk(f.delivery_charge)}{f.advance ? ` − Advance ${tk(f.advance)}` : ''}</p></div>
          <p className="text-2xl font-bold">{tk(calc.revenue - f.advance)}</p>
        </div>
        <button disabled={pending || !lines.length || lines.some((l) => !l.size)} onClick={submit} className="btn bg-[#ff5a1f] text-white sm:col-span-2">{pending ? 'Saving…' : '✅ Submit Order'}</button>
      </div>
      <div className="card lg:sticky lg:top-6">
        <h3 className="mb-2 font-semibold">Order profit 🔒 admin only</h3>
        <Row l="Products" v={tk(calc.goods)} /><Row l="− Discount" v={tk(-f.discount)} /><Row l="+ Delivery charge" v={tk(f.delivery_charge)} />
        <Row l={<b>Customer pays</b>} v={<b>{tk(calc.revenue)}</b>} /><Row l="Courier will collect" v={tk(calc.revenue - f.advance)} />
        <Row l="− Buy cost" v={tk(-calc.cogs)} cls="text-orange-700" /><Row l="− Courier cost" v={tk(-f.courier_cost)} cls="text-orange-700" /><Row l="− Packaging" v={tk(-f.packaging_cost)} cls="text-orange-700" />
        {src === 'Reseller' && f.reseller_mode === 'commission' && <Row l="− Reseller commission" v={tk(-calc.rc)} cls="text-orange-700" />}
        {src === 'Reseller' && f.reseller_mode !== 'commission' && <Row l={<b>🤝 Reseller tomake dibe (due)</b>} v={<b className="text-blue-700">{tk(calc.pabo)}</b>} />}
        <Row l={<b>Profit</b>} v={<b className={calc.profit >= 0 ? 'text-green-600' : 'text-red-600'}>{tk(calc.profit)}</b>} />
      </div>
    </div>
  )
}
