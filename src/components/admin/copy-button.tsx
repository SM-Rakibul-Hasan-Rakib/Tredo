'use client'
import { Copy } from 'lucide-react'
import { toast } from './swal'

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copy hoyeche, WhatsApp e paste koro')
    } catch {
      toast('Copy hoy nai', 'error')
    }
  }
  return (
    <button type="button" onClick={copy} className="btn-light px-3 py-1.5 text-xs">
      <Copy size={13} /> {label}
    </button>
  )
}
