import 'server-only'
import * as webpush from 'web-push'
import { db } from './supabase/admin'

type PushOrder = { id: number; customerName: string; source: string }

export async function sendOrderPush(order: PushOrder) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) return

  webpush.setVapidDetails('mailto:admin@tredo.local', publicKey, privateKey)
  const { data: subscriptions, error } = await db()
    .from('push_subscriptions')
    .select('endpoint,p256dh,auth')
  if (error || !subscriptions?.length) return

  await Promise.allSettled(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify({
          title: 'New order asheche!',
          body: `${order.customerName || 'Nutan order'} — ${order.source}`,
          tag: `order-${order.id}`,
          url: `/admin/orders/${order.id}`,
        }),
        { TTL: 60 * 60 },
      )
    } catch (error: unknown) {
      const statusCode = (error as { statusCode?: number }).statusCode
      if (statusCode === 404 || statusCode === 410) {
        await db().from('push_subscriptions').delete().eq('endpoint', subscription.endpoint)
      }
    }
  }))
}
