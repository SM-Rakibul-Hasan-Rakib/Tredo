import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { getOrder } from '@/lib/admin-data'
import { CashMemo } from '@/components/cash-memo'

export default async function AdminMemo({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const o = await getOrder(Number((await params).id))
  if (!o) notFound()
  return <CashMemo o={o} actions={<Link href={`/admin/orders/${o.id}`} className="btn-light">← Back to order</Link>} />
}
