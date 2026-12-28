'use client'
import { useState } from 'react'
import { parseOrder, type ParsedOrder } from '@/lib/parse-order'

/** Message paste korle sathe sathe field gula bhore jay */
export function PasteBox({ onFill }: { onFill: (o: ParsedOrder) => void }) {
  const [text, setText] = useState('')
  return (
    <div className="label rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3 sm:col-span-2">
      Customer er message ekhane paste koro
      <textarea
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          e.preventDefault()
          const el = e.currentTarget
          const next = el.value.slice(0, el.selectionStart) + e.clipboardData.getData('text') + el.value.slice(el.selectionEnd)
          setText(next)
          onFill(parseOrder(next))
        }}
        className="input font-normal"
        placeholder={'Due: 3169\nSize: 41\nName: ...\nAddress: ...\nPhone number: 01...'}
      />
      <button type="button" onClick={() => onFill(parseOrder(text))} className="btn-light self-start px-3 py-1.5 text-xs">Field e boshao</button>
    </div>
  )
}
