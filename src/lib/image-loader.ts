'use client'

/**
 * Photo resize kore choto WebP banay — Vercel er image optimizer (free plan e mashe 5000 limit) bebohar kore NA.
 * Free image CDN (wsrv.nl, Cloudflare er upor) Supabase er photo ke phone er mapey choto kore dey → 3G te o fast.
 * Kono karone eta fail korle ProductImage nijei asol photo te fire jay.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  // local file (/icon.png), blob: preview, data: — jemon ache temon
  if (!/^https?:\/\//.test(src)) return src
  const q = quality ?? 70
  return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&q=${q}&output=webp&we`
}
