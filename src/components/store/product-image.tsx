'use client'
import Image from 'next/image'
import { useCallback, useState } from 'react'

/**
 * Product photo (choto, phone-size WebP) or a clean placeholder.
 * Photo load na hole: 1st e asol photo (Supabase) try kore, tao na hole placeholder — kokhono "?" icon dekhabe na.
 */
export function ProductImage({ src, alt, sizes, priority, className = '' }: { src?: string | null; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const [fail, setFail] = useState(0) // 0 = optimized, 1 = original file, 2 = placeholder
  const next = useCallback(() => setFail((f) => f + 1), [])
  // page JS ashar AGEI photo fail korle onError miss hoy — tai mount er shomoy check kori
  const check = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) next()
  }, [next])

  if (!src || fail >= 2)
    return (
      <div className={`flex h-full w-full items-center justify-center text-neutral-300 ${className}`}>
        <svg viewBox="0 0 64 40" className="w-1/2" fill="currentColor"><path d="M2 30c0-5 3-8 9-9l14-2c4-6 8-10 15-10 4 0 6 3 8 7 3 5 9 6 13 8v8H2z" /><rect x="2" y="31" width="62" height="5" rx="2" /></svg>
      </div>
    )
  return (
    <Image
      key={fail}
      ref={check}
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={priority}
      quality={60}
      unoptimized={fail === 1}
      onError={next}
      className={`object-cover ${className}`}
    />
  )
}
