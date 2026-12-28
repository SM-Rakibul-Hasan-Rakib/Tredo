import Image from 'next/image'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { listCategories, listProducts } from '@/lib/admin-data'
import { tk, totalStock } from '@/lib/format'
import { PageHead, Row } from '@/components/admin/ui'

export default async function AdminCatalog() {
  await requireAdmin()
  const [products, categories] = await Promise.all([listProducts(), listCategories()])
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]))
  const groups = new Map<string, { id: string; name: string; products: typeof products }>()

  for (const product of products) {
    const id = product.category_id == null ? 'other' : String(product.category_id)
    const name = product.category_id == null ? 'Other products' : categoryNames.get(product.category_id) ?? 'Other products'
    const group = groups.get(id) ?? { id, name, products: [] }
    group.products.push(product)
    groups.set(id, group)
  }
  const sections = [...groups.values()]

  return (
    <>
      <PageHead title="Catalog" sub="Products category onujayi dekho"><Link href="/admin/products/new" className="btn bg-[#ff5a1f] text-white">+ Add Product</Link></PageHead>
      {sections.length > 0 && <nav aria-label="Catalog categories" className="mb-5 flex flex-wrap gap-2">
        {sections.map((section) => (
          <a key={section.id} href={`#admin-catalog-category-${section.id}`} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:border-[#ff5a1f] hover:text-[#ff5a1f]">
            {section.name}
          </a>
        ))}
      </nav>}
      <div className="grid gap-7">
        {sections.map((section) => (
          <section key={section.id} id={`admin-catalog-category-${section.id}`} className="scroll-mt-4">
            <h2 className="mb-3 border-b border-line pb-2 text-xl font-bold">{section.name}</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {section.products.map((product) => {
                const resellerPrice = product.reseller_price ?? product.sell_price
                const stock = totalStock(product.stock)
                return (
                  <article key={product.id} className={`overflow-hidden rounded-2xl border border-line bg-white ${product.is_active ? '' : 'opacity-60'}`}>
                    <Link href={`/admin/products/${product.id}`} className="block">
                      <div className="relative aspect-square bg-neutral-100">
                        {product.images[0] && <Image src={product.images[0]} alt={product.name} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />}
                      </div>
                    </Link>
                    <div className="p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <b className="font-semibold">{product.name}</b>
                        {!product.is_active && <span className="shrink-0 rounded bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-500">HIDDEN</span>}
                      </div>
                      <Row l="Buy price" v={tk(product.buy_price)} />
                      <Row l="Sell price" v={tk(product.sell_price)} />
                      <Row l="Reseller price" v={tk(resellerPrice)} />
                      <Row l="Margin" v={<b className="text-green-600">{tk(product.sell_price - product.buy_price)}</b>} />
                      <p className={`mb-3 mt-2 text-xs ${stock <= 5 ? 'text-red-600' : 'text-neutral-500'}`}>
                        Stock: {Object.entries(product.stock).filter(([, qty]) => qty > 0).map(([size]) => size).join(', ') || 'Out'} ({stock})
                      </p>
                      <Link href={`/admin/products/${product.id}`} className="btn-dark w-full py-2">Edit product</Link>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
        {!products.length && <p className="card p-10 text-center text-neutral-500">Ekhono kono product nai — “+ Add Product” chapo</p>}
      </div>
    </>
  )
}
