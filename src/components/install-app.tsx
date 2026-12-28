'use client'
import { useEffect, useState } from 'react'
import { CheckCircle2, Download, X } from 'lucide-react'

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

declare global {
  interface Window {
    __tredoInstallPrompt?: BIP
  }
}

/**
 * "Download App" button.
 * - nav: always visible at the bottom-left of the admin side menu (+ floating on phones)
 * - footer: website footer
 * Android/Chrome/Edge: 1-click install. iPhone / others: shows step-by-step help.
 */
export function InstallApp({ variant = 'footer' }: { variant?: 'footer' | 'nav' }) {
  const [evt, setEvt] = useState<BIP | null>(null)
  const [browser, setBrowser] = useState({
    device: 'desktop' as 'ios' | 'android' | 'desktop',
    isFacebook: false,
    chromeIntent: '',
  })
  const [installed, setInstalled] = useState(false)
  const [help, setHelp] = useState(false)

  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault()
      window.__tredoInstallPrompt = e as BIP
      setEvt(e as BIP)
    }
    const done = () => {
      setInstalled(true)
      setEvt(null)
      delete window.__tredoInstallPrompt
    }
    window.addEventListener('beforeinstallprompt', on)
    window.addEventListener('appinstalled', done)
    const ua = navigator.userAgent
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBrowser({
      device: /iphone|ipad|ipod/i.test(ua) ? 'ios' : /android/i.test(ua) ? 'android' : 'desktop',
      isFacebook: /FBAN|FBAV|FB_IAB/i.test(ua),
      chromeIntent: `intent://${window.location.host}/#Intent;scheme=${window.location.protocol.slice(0, -1)};package=com.android.chrome;end`,
    })
    // The early root script may have captured the install event before React hydrated.
    setEvt(window.__tredoInstallPrompt ?? null)
    setInstalled(window.matchMedia('(display-mode: standalone)').matches)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.error('Service worker registration failed:', error)
      })
    }
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', done) }
  }, [])

  const click = async () => {
    if (evt) {
      await evt.prompt()
      const r = await evt.userChoice
      delete window.__tredoInstallPrompt
      if (r.outcome === 'accepted') setInstalled(true)
      setEvt(null)
    } else setHelp(true)
  }

  if (variant === 'footer' && installed) return null

  const label = installed ? 'App installed' : 'Download App'
  const Icon = installed ? CheckCircle2 : Download

  return (
    <>
      {variant === 'nav' ? (
        <>
          {/* desktop: bottom-left of the side menu */}
          <button onClick={click} disabled={installed} className="mb-1 hidden w-full items-center gap-2.5 rounded-xl bg-[#ff5a1f] px-3 py-2.5 text-sm font-semibold text-white disabled:bg-white/10 disabled:text-green-400 lg:flex">
            <Icon size={17} /> {label}
          </button>
          {/* phone: floating at bottom-left */}
          {!installed && (
            <button onClick={click} className="print:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 flex items-center gap-2 rounded-full bg-[#ff5a1f] px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg lg:hidden">
              <Download size={17} /> Download App
            </button>
          )}
        </>
      ) : (
        <button onClick={click} className="btn-dark mt-3 px-4 py-2"><Download size={17} /> Download App</button>
      )}

      {help && (
        <div className="fixed inset-0 z-[60] grid place-items-end bg-black/50 p-4 sm:place-items-center" onClick={() => setHelp(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-ink" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><b className="text-lg">App install korun</b><button onClick={() => setHelp(false)}><X size={18} /></button></div>
            {browser.device === 'ios' && (
              <ol className="space-y-3 text-sm">
                <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">1</span><span><b>Safari</b> te ei page kholun. (iOS 16.4+ hole Chrome eo hoy)</span></li>
                <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">2</span><span>Screen er <b>niche majhkhane Share</b> button chapun — <span className="inline-grid h-6 w-6 place-items-center rounded border border-neutral-300 align-middle">⬆︎</span> (Chrome e upore dan pashe)</span></li>
                <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">3</span><span>List ektu niche scroll kore <b>“Add to Home Screen”</b> <span className="inline-grid h-6 w-6 place-items-center rounded border border-neutral-300 align-middle">＋</span> chapun</span></li>
                <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">4</span><span>Upore dan pashe <b>Add</b> → Home screen e app icon chole ashbe ✅</span></li>
              </ol>
            )}
            {browser.device === 'android' && (
              <>
                {browser.isFacebook && (
                  <div className="mb-3 rounded-xl bg-neutral-100 p-3 text-sm">
                    <p className="mb-3">Facebook-er vitore install hoy na. Chrome-e khule ei page-er <b>Download App</b> button chapun; tarpor <b>Install</b> confirmation din.</p>
                    <a href={browser.chromeIntent} onClick={() => setHelp(false)} className="mb-2 inline-flex w-full justify-center rounded-full bg-ink px-4 py-2.5 font-semibold text-white">Chrome-e khulun</a>
                    <p className="text-xs text-neutral-500">Chrome-e prompt na ele tokhon ⋮ menu → <b>Install app</b> ba <b>Add to Home screen</b> chapun.</p>
                  </div>
                )}
                <ol className="list-decimal space-y-2 pl-5 text-sm">
                  <li><b>Chrome</b> e ei page khulun</li>
                  <li>Upore dan pashe <b>⋮</b> menu chapun</li>
                  <li><b>Install app</b> ba <b>Add to Home screen</b> → <b>Install</b></li>
                </ol>
              </>
            )}
            {browser.device === 'desktop' && (
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                <li><b>Chrome</b> ba <b>Edge</b> e ei page kholun</li>
                <li>Address bar er dan pashe <b>install icon (🖥️⬇)</b> chapun</li>
                <li>Na dekhale <b>⋮ → Cast, save and share → Install page as app</b></li>
              </ol>
            )}
            <p className="mt-3 text-xs text-neutral-500">Install er por home screen e alada app icon ashbe.</p>
          </div>
        </div>
      )}
    </>
  )
}
