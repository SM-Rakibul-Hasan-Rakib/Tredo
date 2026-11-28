import Link from 'next/link'
import { Suspense } from 'react'
import { db } from '@/lib/supabase/admin'
import { checkOrderToken } from '@/lib/order-token'
import { orderNo } from '@/lib/format'
import type { Order } from '@/lib/types'
import { CashMemo } from '@/components/cash-memo'

export const metadata = { title: 'Order confirmed', robots: { index: false } }
type SP = Promise<{ id?: string; t?: string }>

async function Memo({ searchParams }: { searchParams: SP }) {
  const { id, t } = await searchParams
  const n = Number(id)
  if (!(await checkOrderToken(n, t))) return id ? <p className="text-center text-lg">Order number: <b>{orderNo(n)}</b></p> : null
  const { data } = await db().from('orders').select('*, order_items(*)').eq('id', n).maybeSingle()
  if (!data) return null
  return <CashMemo o={data as Order} actions={<Link href="/shop" className="btn-light">Continue shopping</Link>} />
}

export default function Success({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 print:p-0">
      <div className="mb-8 flex flex-col items-center gap-3 text-center print:hidden">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-green-100 text-3xl">✓</div>
        <h1 className="text-2xl font-semibold sm:text-3xl">অর্ডার কনফার্ম হয়েছে!</h1>
        <p className="max-w-md text-neutral-600">আমাদের টিম শীঘ্রই কল করে অর্ডার কনফার্ম করবে। নিচে আপনার ক্যাশ মেমো — প্রিন্ট বা PDF সেভ করে রাখতে পারেন।</p>
      </div>
      <Suspense fallback={<div className="mx-auto h-96 max-w-[720px] animate-pulse rounded-2xl bg-soft" />}><Memo searchParams={searchParams} /></Suspense>
    </div>
  )
}
