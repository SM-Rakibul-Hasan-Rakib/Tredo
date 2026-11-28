import type { Order } from '@/lib/types'
import { orderMoney } from '@/lib/profit'
import { orderNo, price } from '@/lib/format'
import { PrintButton } from './print-button'

/** Printable cash memo / invoice (customer copy). Hidden costs are never shown. */
export function CashMemo({ o, actions }: { o: Order; actions?: React.ReactNode }) {
  const m = orderMoney(o)
  const shop = process.env.NEXT_PUBLIC_SHOP_NAME ?? 'TREDO'
  const phone = process.env.NEXT_PUBLIC_PHONE ?? '01602-853899'
  const address = process.env.NEXT_PUBLIC_ADDRESS ?? 'House 57 (4th floor), Steel Goli, North South Road, Bangshal, Dhaka-1000'
  const date = new Date(o.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  return (
    <div>
      <div className="mb-4 flex flex-wrap justify-center gap-2 print:hidden"><PrintButton />{actions}</div>
      <article id="memo" className="mx-auto w-full max-w-[720px] rounded-2xl border border-line bg-white p-5 text-[14px] text-ink sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div>
            <p className="text-2xl font-bold tracking-[.18em]">{shop}</p>
            <p className="mt-1 text-xs text-neutral-600">{address}</p>
            <p className="text-xs text-neutral-600">📞 {phone}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold uppercase tracking-wider">Cash Memo</p>
            <p className="text-xs">Invoice: <b>{orderNo(o.id)}</b></p>
            <p className="text-xs">Date: {date}</p>
            <p className="mt-1 inline-block rounded border border-ink px-2 py-0.5 text-[11px] font-bold uppercase">Cash on Delivery</p>
          </div>
        </header>

        <section className="grid gap-1 border-b border-line py-4 sm:grid-cols-2">
          <div><p className="text-[11px] font-bold uppercase text-neutral-500">Bill to</p><p className="font-semibold">{o.customer_name}</p><p>{o.phone}</p></div>
          <div><p className="text-[11px] font-bold uppercase text-neutral-500">Delivery address</p><p>{o.address || '—'}</p><p className="text-xs text-neutral-600">{o.zone === 'Inside Dhaka' ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'}{o.courier_name ? ` • ${o.courier_name}` : ''}{o.tracking_code ? ` • ${o.tracking_code}` : ''}</p></div>
        </section>

        <div className="overflow-x-auto py-3">
          <table className="w-full min-w-[420px] text-left">
            <thead><tr className="border-b border-ink text-[11px] uppercase"><th className="py-2 pr-2">#</th><th className="py-2 pr-2">Product</th><th className="py-2 pr-2">Size</th><th className="py-2 pr-2 text-right">Qty</th><th className="py-2 pr-2 text-right">Price</th><th className="py-2 text-right">Total</th></tr></thead>
            <tbody>
              {o.order_items.map((i, k) => (
                <tr key={i.id} className="border-b border-line">
                  <td className="py-2 pr-2">{k + 1}</td><td className="py-2 pr-2">{i.product_name}</td><td className="py-2 pr-2">{i.size}</td>
                  <td className="py-2 pr-2 text-right">{i.qty}</td><td className="py-2 pr-2 text-right">{price(i.unit_price)}</td><td className="py-2 text-right">{price(i.unit_price * i.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="ml-auto w-full max-w-[300px] space-y-1">
          <Line l="Subtotal" v={price(m.goods)} />
          {Number(o.discount) > 0 && <Line l="Discount" v={'− ' + price(o.discount)} />}
          <Line l="Delivery charge" v={price(o.delivery_charge)} />
          <Line l={<b>Total</b>} v={<b>{price(m.revenue)}</b>} />
          {Number(o.advance) > 0 && <Line l="Advance paid" v={'− ' + price(o.advance)} />}
          <div className="mt-2 flex justify-between rounded-lg bg-ink px-3 py-2 text-white print:border print:border-ink print:bg-white print:text-ink"><span className="font-semibold">Pay on delivery</span><b className="text-lg">{price(m.cod)}</b></div>
        </section>

        <footer className="mt-6 border-t border-line pt-3 text-center text-xs text-neutral-600">
          <p>ধন্যবাদ! পণ্য হাতে পেয়ে চেক করে টাকা দিন। সাইজ না মিললে ৭ দিনের মধ্যে এক্সচেঞ্জ।</p>
          <p className="mt-1">Thank you for shopping with {shop}</p>
        </footer>
      </article>
    </div>
  )
}
const Line = ({ l, v }: { l: React.ReactNode; v: React.ReactNode }) => <div className="flex justify-between"><span>{l}</span><span>{v}</span></div>
