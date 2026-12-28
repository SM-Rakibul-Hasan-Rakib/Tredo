'use client'

import { BellRing } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getLatestOrderAlert } from '@/app/actions/admin'

type LatestOrder = {
  id: number
  customer_name: string
  source: string
  created_at: string
}

export function OrderNotifier() {
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [supported, setSupported] = useState(false)
  const latestId = useRef<number | null>(null)
  const firstCheck = useRef(true)

  useEffect(() => {
    if (!('Notification' in window)) return
    setSupported(true)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPermission(Notification.permission)

    const check = async () => {
      if (document.hidden) return
      const latest = await getLatestOrderAlert()
      if (!latest) return
      if (firstCheck.current) {
        firstCheck.current = false
        latestId.current = latest.id
        return
      }
      if (latestId.current !== latest.id) {
        latestId.current = latest.id
        if (Notification.permission !== 'granted') return
        const name = latest.customer_name || 'Nutan order'
        const options: NotificationOptions = {
          body: `${name} — ${latest.source}`,
          icon: '/admin-icon-192.png',
          badge: '/admin-icon-192.png',
          tag: `order-${latest.id}`,
          data: { url: `/admin/orders/${latest.id}` },
        }
        navigator.serviceWorker.ready
          .then((registration) => registration.showNotification('New order asheche!', options))
          .catch(() => new Notification('New order asheche!', options))
      }
    }

    check()
    const timer = window.setInterval(check, 15_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  const enable = async () => {
    if (!('Notification' in window)) return
    const result = await Notification.requestPermission()
    setPermission(result)
  }

  if (!supported || permission === 'denied') return null
  if (permission === 'granted') return null

  return (
    <button
      type="button"
      onClick={enable}
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-[#ff5a1f] px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
    >
      <BellRing size={17} />
      Order alerts enable korun
    </button>
  )
}
