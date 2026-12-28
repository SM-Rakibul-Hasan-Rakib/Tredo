'use client'

import { BellRing } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getLatestOrderAlert, savePushSubscription } from '@/app/actions/admin'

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
  const audioContext = useRef<AudioContext | null>(null)

  const playOrderSound = () => {
    try {
      const context = audioContext.current
      if (!context) return
      if (context.state === 'suspended') void context.resume()
      const start = context.currentTime
      ;[880, 1320].forEach((frequency, index) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(0.0001, start + index * 0.12)
        gain.gain.exponentialRampToValueAtTime(0.18, start + index * 0.12 + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.12 + 0.18)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(start + index * 0.12)
        oscillator.stop(start + index * 0.12 + 0.19)
      })
    } catch {}
  }

  useEffect(() => {
    if (!('Notification' in window)) return
    setSupported(true)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPermission(Notification.permission)

    const check = async () => {
      const latest = await getLatestOrderAlert()
      if (!latest) return
      if (firstCheck.current) {
        firstCheck.current = false
        latestId.current = latest.id
        return
      }
      if (latestId.current !== latest.id) {
        latestId.current = latest.id
        playOrderSound()
        if (Notification.permission !== 'granted') return
        const name = latest.customer_name || 'Nutan order'
        const options: NotificationOptions & { vibrate: number[] } = {
          body: `${name} — ${latest.source}`,
          icon: '/admin-icon-192.png',
          badge: '/admin-icon-192.png',
          tag: `order-${latest.id}`,
          vibrate: [200, 100, 200],
          requireInteraction: true,
          data: { url: `/admin/orders/${latest.id}` },
        }
        navigator.serviceWorker.ready
          .then((registration) => registration.showNotification('New order asheche!', options))
          .catch(() => {
            try { new Notification('New order asheche!', options) } catch {}
          })
      }
    }

    check()
    const timer = window.setInterval(check, 10_000)
    return () => {
      window.clearInterval(timer)
    }
  }, [])

  const enable = async () => {
    if (!('Notification' in window)) return
    try {
      const AudioContextClass = window.AudioContext
      audioContext.current ??= new AudioContextClass()
      await audioContext.current.resume()
    } catch {}
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') {
      try {
        const registration = await navigator.serviceWorker.ready
        let subscription = await registration.pushManager.getSubscription()
        if (!subscription) {
          const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
          if (!publicKey) return
          const keyBytes = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes,
          })
        }
        const json = subscription.toJSON()
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await savePushSubscription({
            endpoint: json.endpoint,
            keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
          })
        }
      } catch {}
    }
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
