export type ParsedOrder = { name?: string; phone?: string; address?: string; size?: string; due?: number; note?: string; zone?: 'Inside Dhaka' | 'Outside Dhaka' }

const KEYS = [
  ['name', /^(customer\s*name|name|নাম)$/i],
  ['phone', /^(phone|phone\s*(number|no\.?)|mobile|mobile\s*(number|no\.?)|number|মোবাইল|ফোন|নম্বর)$/i],
  ['address', /^(address|adress|thikana|ঠিকানা)$/i],
  ['size', /^(size|সাইজ)$/i],
  ['due', /^(due|cod|total|total\s*price|price|taka|বাকি|টাকা)$/i],
  ['note', /^(note|নোট)$/i],
] as const

/** Customer er message theke name, phone, address, size, due ar note alada kore */
export function parseOrder(text: string): ParsedOrder {
  const out: ParsedOrder = {}
  const rest: string[] = []
  const clean = text.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
  for (const line of clean.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^([^:：=\-–]+)[:：=\-–]+\s*(.*)$/) ?? line.match(/^(size|সাইজ)\s+(\d{2}.*)$/i)
    const key = m && KEYS.find(([, re]) => re.test(m[1].replace(/\*/g, '').trim()))?.[0]
    const val = m?.[2].trim() ?? ''
    if (key === 'due') out.due = Number(val.replace(/,/g, '').match(/\d+/)?.[0]) || undefined
    else if (key === 'size') out.size = val.match(/\d+/)?.[0]
    else if (key === 'phone') out.phone = val.replace(/[\s-]/g, '').match(/01[3-9]\d{8}/)?.[0]
    else if (key === 'note') rest.push(val)
    else if (key) out[key] = val
    else {
      const ph = line.replace(/[\s-]/g, '').match(/^(?:\+?88)?(01[3-9]\d{8})$/)
      const money = line.replace(/,/g, '').match(/^(\d{3,6})\s*(tk|taka|টাকা|৳|\/=)\.?$/i)
      if (ph) out.phone = ph[1]
      else if (money) out.due = Number(money[1])
      else rest.push(line)
    }
  }
  // ek line e sob likhle-o phone ta khuje ber koro
  out.phone ??= clean.replace(/(\d)[ -](?=\d)/g, '$1').match(/01[3-9]\d{8}/)?.[0]
  if (rest.length) out.note = rest.join(', ')
  if (out.address) out.zone = /dhaka|ঢাকা/i.test(out.address) ? 'Inside Dhaka' : 'Outside Dhaka'
  else if (/dhaka|ঢাকা/i.test(clean)) out.zone = 'Inside Dhaka'
  else if (/(ctg|chattogram|sylhet|khulna|rajshahi|barishal|rangpur|cumilla|mymensingh|tangail)/i.test(clean)) out.zone = 'Outside Dhaka'
  return out
}
