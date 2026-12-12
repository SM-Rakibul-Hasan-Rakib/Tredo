'use client'
import { useActionState, useEffect, useTransition } from 'react'
import { askConfirm, notify } from './swal'
import { tk } from '@/lib/format'
import Link from 'next/link'
import { addPayout, addReseller, updateReseller } from '@/app/actions/admin'
import { RESELLER_MODES, type Reseller } from '@/lib/types'
import { useRouter } from 'next/navigation'

const ModeSelect = ({ value }: { value?: string | null }) => (
  <label className="label">💰 Default taka system <span className="font-normal text-neutral-500">(reseller nije order dile eta boshbe)</span>
    <select name="default_mode" defaultValue={value ?? 'commission'} className="input">{RESELLER_MODES.map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}</select>
  </label>
)

export function AddResellerForm() {
  const [state, action, pending] = useActionState(addReseller, null)
  useEffect(() => { if (state?.ok) notify('Reseller ready!', { text: state.ok }); else if (state?.error) notify('Hoy nai', { type: 'error', text: state.error }) }, [state])
  return (
    <form action={action} className="card grid gap-3">
      <h3 className="font-semibold">Add reseller (login toiri hobe)</h3>
      <label className="label">Name / Page name<input name="name" required className="input" /></label>
      <label className="label">Phone<input name="phone" className="input" /></label>
      <label className="label">Payment (bKash / Nagad)<input name="payment_info" className="input" /></label>
      <ModeSelect />
      <label className="label">Login email<input name="email" type="email" required className="input" /></label>
      <label className="label">Password<input name="password" required minLength={6} className="input" /></label>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-green-50 p-2 text-sm text-green-700">{state.ok}</p>}
      <button disabled={pending} className="btn bg-[#ff5a1f] text-white">{pending ? 'Creating…' : 'Create reseller'}</button>
    </form>
  )
}

export function EditResellerForm({ r, email }: { r: Reseller; email: string }) {
  const [state, action, pending] = useActionState(updateReseller, null)
  useEffect(() => { if (state?.ok) notify('Reseller updated!'); else if (state?.error) notify('Save hoy nai', { type: 'error', text: state.error }) }, [state])
  return (
    <form action={action} className="card grid gap-3 ring-2 ring-blue-300">
      <h3 className="font-semibold">✏️ Edit reseller</h3>
      <input type="hidden" name="id" value={r.id} />
      <label className="label">Name / Page name<input name="name" required defaultValue={r.name} className="input" /></label>
      <label className="label">Phone<input name="phone" defaultValue={r.phone ?? ''} className="input" /></label>
      <label className="label">Payment (bKash / Nagad)<input name="payment_info" defaultValue={r.payment_info ?? ''} className="input" /></label>
      <ModeSelect value={r.default_mode} />
      {r.user_id && <>
        <label className="label">Login email<input name="email" type="email" defaultValue={email} className="input" /></label>
        <label className="label">New password <span className="font-normal text-neutral-500">(khali rakhle ager tai thakbe)</span><input name="password" minLength={6} className="input" autoComplete="new-password" /></label>
      </>}
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-green-50 p-2 text-sm text-green-700">{state.ok}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="btn flex-1 bg-[#ff5a1f] text-white">{pending ? 'Saving…' : '💾 Save changes'}</button>
        <Link href="/admin/resellers" className="btn-light">Close</Link>
      </div>
    </form>
  )
}

/**
 * balance > 0 → reseller amake dibe  → "Taka pelam" button
 * balance < 0 → ami reseller ke dibo → "Taka dilam" button
 */
export function PayButton({ id, balance }: { id: number; balance: number }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const amt = Math.round(Math.abs(balance))
  if (amt < 1) return <span className="whitespace-nowrap rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700">Settled ✓</span>
  const incoming = balance > 0
  const go = async () => {
    const ok = await askConfirm(incoming
      ? { title: `${tk(amt)} peyecho?`, text: 'Reseller tomake puro due taka diyeche hishebe save hobe.', confirmText: 'Haan, peyechi', danger: false }
      : { title: `${tk(amt)} diyecho?`, text: 'Reseller ke puro commission deya hoyeche hishebe save hobe.', confirmText: 'Haan, diyechi', danger: false })
    if (ok) start(async () => { await addPayout(id, amt, incoming ? 'Full due received' : 'Commission paid', incoming ? 'in' : 'out'); notify(incoming ? 'Taka received!' : 'Paid!', { text: tk(amt) }); router.refresh() })
  }
  return <button disabled={pending} onClick={go} className={`btn px-3 py-1.5 text-xs text-white ${incoming ? 'bg-blue-600' : 'bg-ink'}`}>{pending ? '…' : incoming ? 'Taka pelam' : 'Taka dilam'}</button>
}
