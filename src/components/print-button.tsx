'use client'
import { Printer } from 'lucide-react'

export function PrintButton() {
  return <button onClick={() => window.print()} className="btn-dark"><Printer size={17} /> Print / Save PDF</button>
}
