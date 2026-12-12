import 'server-only'

/**
 * Lets the customer open THEIR cash memo only.
 * The link carries a signature made from the order id + a server secret,
 * so nobody can see other people's orders by changing the number in the link.
 */
const enc = new TextEncoder()
async function key() {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) return null
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('tredo-order-memo:v1:' + secret))
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
}
export async function orderToken(id: number) {
  const k = await key()
  if (!k) return ''
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(String(id)))
  return Buffer.from(sig).toString('base64url').slice(0, 22)
}
export async function checkOrderToken(id: number, t: string | undefined) {
  if (!t || !id) return false
  const good = await orderToken(id)
  if (!good || good.length !== t.length) return false
  let diff = 0
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ t.charCodeAt(i)
  return diff === 0
}
