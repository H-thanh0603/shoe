import { useMemo, useState } from 'react'
import { useApi } from '../hooks/useApi.js'
import { useCart } from '../store/CartContext.jsx'
import { apiGet } from '../lib/api.js'
import { Card } from './ProductCard.jsx'

// Serendipity scoring (§unexpected-recommendation): cùng dáng/mục đích nhưng
// KHÁC brand được ưu tiên — xem Nike đề NB 550, không phải Nike thứ 3.
// score trả {s, why} — why dùng cho nhãn card.
function score(current, p) {
  let s = 0
  const why = []
  if (p.purpose && p.purpose === current.purpose) { s += 3; why.push('cùng mục đích') }
  if (p.span && p.span === current.span) { s += 2; why.push('tương tự dáng giày') }
  const tags = new Set(current.tags || [])
  const shared = (p.tags || []).filter((t) => tags.has(t)).length
  s += shared
  if (shared > 0) why.push('cùng tính năng')
  // trừ cùng brand — chống echo chamber; khác brand +1 (serendipity)
  if (p.brand === current.brand) { s -= 2 } else { s += 1; why.push('thử phong cách mới') }
  return { s, why: why.slice(0, 2) }
}

export function ComboUpsell({ current, wishlist, onWishlist }) {
  const { data: products } = useApi('/products?limit=100')
  const { add } = useCart()
  const [done, setDone] = useState(null)

  const items = useMemo(() => {
    if (!products || !current || current.kind === 'accessory') return []
    return products.filter((p) => p.kind === 'accessory' && p.id !== current.id).slice(0, 4)
  }, [products, current])

  if (!items.length) return null

  const quickAdd = async (p) => {
    try {
      const d = await apiGet(`/products/${p.slug}`)
      const v = d?.variants?.find((x) => x.stock > 0)
      if (!v) { setDone('HẾT HÀNG'); setTimeout(() => setDone(null), 2000); return }
      await add(v.id)
      setDone(`ĐÃ THÊM ${p.name} (−10%)`)
      setTimeout(() => setDone(null), 2000)
    } catch {
      setDone('LỖI THÊM VÀO GIỎ')
      setTimeout(() => setDone(null), 2000)
    }
  }

  return (
    <section className="mt-20 border border-accent/40 bg-accent/5 p-6">
      <h3 className="font-display text-xl font-bold text-paper">
        MUA KÈM −10%<span className="text-accent">.</span>
      </h3>
      <p className="mt-1 font-mono text-xs text-paper/40">Đang mua giày — vớ, lót, dây giày tự giảm 10% trong giỏ.</p>
      {done && <p className="mt-2 font-mono text-xs font-bold text-accent" role="status">{done}</p>}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {items.map((p) => (
          <div key={p.id} className="relative">
            <span className="absolute -top-2 left-3 z-10 bg-accent px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-ink">
              −10% KÈM GIÀY
            </span>
            <Card p={p} onWishlist={onWishlist} isWishlisted={wishlist?.includes(p.id)} />
            <button
              onClick={() => quickAdd(p)}
              className="mt-2 w-full border border-accent py-2 font-display text-xs font-bold tracking-widest text-accent transition-colors hover:bg-accent hover:text-ink"
            >
              + THÊM KÈM −10%
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

export function RelatedProducts({ current, wishlist, onWishlist }) {
  const { data: products } = useApi('/products?limit=100')

  const related = useMemo(() => {
    if (!products || !current) return []
    return products
      .filter((p) => p.id !== current.id)
      .map((p) => ({ p, ...score(current, p) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
  }, [products, current])

  if (!related.length) return null

  return (
    <section className="mt-20 border-t border-white/10 pt-12">
      <h3 className="font-display text-xl font-bold text-paper">
        ĐÁNG THỬ KIA<span className="text-accent">.</span>
      </h3>
      <p className="mt-1 font-mono text-xs text-paper/40">Cùng dáng — khác vibe. Đôi lúc đổi thương hiệu là đổi cả outfit.</p>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {related.map(({ p, why }) => (
          <div key={p.id} className="relative">
            {why?.length > 0 && (
              <span className="absolute -top-2 left-3 z-10 bg-ink/85 px-2 py-0.5 font-mono text-[10px] tracking-widest text-accent">
                {why.map((w) => `✓ ${w}`).join(' · ')}
              </span>
            )}
            <Card p={p} onWishlist={onWishlist} isWishlisted={wishlist?.includes(p.id)} />
          </div>
        ))}
      </div>
    </section>
  )
}

export function RecentlyViewed({ items, wishlist, onWishlist }) {
  if (!items.length) return null
  return (
    <section className="mt-20 border-t border-white/10 pt-12">
      <h3 className="font-display text-xl font-bold text-paper">
        ĐÃ XEM GẦN ĐÂY<span className="text-accent">.</span>
      </h3>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {items.slice(0, 4).map((p) => (
          <Card key={p.slug} p={p} onWishlist={onWishlist} isWishlisted={wishlist?.includes(p.id)} />
        ))}
      </div>
    </section>
  )
}
