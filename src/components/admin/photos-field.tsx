'use client'
import { useState } from 'react'
import { uploadMedia } from '@/lib/upload-client'
import { photos } from '@/lib/photos'

/** Order er jonno ekshathe onek photo select */
export function PhotosField({ name, value, onChange }: { name: string; value?: string | null; onChange?: (v: string) => void }) {
  const [list, setList] = useState(() => photos(value))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const update = (next: string[]) => { setList(next); onChange?.(next.join(' ')) }
  const pick = async (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])]
    input.value = ''
    setBusy(true); setErr('')
    let next = list
    try {
      for (const f of files) { next = [...next, await uploadMedia(f, 'orders')]; update(next) }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Upload failed') }
    setBusy(false)
  }
  return (
    <div className="label">
      📷 Order photo <span className="font-normal text-neutral-500">(ekshathe 2-3 ta select kora jay)</span>
      <input type="hidden" name={name} value={list.join(' ')} />
      <div className="flex flex-wrap gap-2">
        {list.map((u) => (
          <div key={u} className="relative h-24 w-24 overflow-hidden rounded-xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" />
            <button type="button" disabled={busy} onClick={() => update(list.filter((x) => x !== u))} aria-label="Remove photo" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-xs shadow">✕</button>
          </div>
        ))}
        <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-neutral-300 text-center text-xs font-normal text-neutral-500">
          {busy ? 'Uploading…' : '+ Photo'}
          <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
      </div>
      {err && <span className="text-xs font-normal text-red-600">{err}</span>}
    </div>
  )
}
