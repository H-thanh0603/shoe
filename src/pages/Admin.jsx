import { useCallback, useEffect, useState } from 'react'
import { apiFetch, apiGet } from '../lib/api.js'
import { playTechClick } from '../lib/sound.js'
import AdminChat from '../components/AdminChat.jsx'

// Mirror server NEXT (routes/admin.js) — action khả dụng cho mỗi status
const NEXT = { pending: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: ['done', 'cancelled'], done: [], cancelled: [] }
const vnd = (n) => Number(n || 0).toLocaleString('vi-VN') + '₫'
const th = 'px-3 py-2 text-left font-mono text-[10px] tracking-widest text-paper/50'
const td = 'px-3 py-2 text-sm text-paper/80'
const btn = 'border border-white/15 px-2.5 py-1 font-mono text-[11px] text-paper/70 hover:border-accent hover:text-accent disabled:opacity-40'
const inputCls = 'border border-white/15 bg-ink-deep px-2.5 py-1.5 text-sm text-paper placeholder:text-paper/50 focus:border-accent focus:outline-none'

function Stat({ label, value, accent }) {
  return (
    <div className="border border-white/10 bg-charcoal p-4">
      <p className="font-mono text-[10px] tracking-widest text-paper/50">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${accent ? 'text-accent' : 'text-paper'}`}>{value}</p>
    </div>
  )
}

// BÁO CÁO: series doanh thu/đơn 30 ngày (SVG thuần — không thêm lib chart)
// + top sản phẩm + tồn thấp. Data: /admin/analytics/series + /admin/analytics.
function Reports() {
  const [metric, setMetric] = useState('revenue')
  const [days, setDays] = useState(30)
  const [series, setSeries] = useState(null)
  const [summary, setSummary] = useState(null)
  useEffect(() => {
    apiGet(`/admin/analytics/series?metric=${metric}&days=${days}`).then(setSeries).catch((e) => { setSeries({ points: [] }); window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được báo cáo' })) })
  }, [metric, days])
  useEffect(() => { apiGet('/admin/analytics').then(setSummary).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' }))) }, [])

  // SVG line chart: viewBox 600x180, đường doanh thu + grid + nhãn min/max
  const points = series?.points || []
  const W = 600, H = 180, PAD = 24
  const max = Math.max(1, ...points.map((p) => Number(p.value) || 0))
  const xy = (i, v) => [PAD + (i * (W - PAD * 2)) / Math.max(points.length - 1, 1), H - PAD - (v / max) * (H - PAD * 2)]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xy(i, Number(p.value) || 0).join(',')}`).join(' ')
  const area = `${path} L${xy(points.length - 1, 0)} L${xy(0, 0)} Z`

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-xs tracking-widest text-paper/70">BÁO CÁO 30 NGÀY</h3>
        <div className="ml-auto flex gap-2">
          {['revenue', 'orders'].map((m) => (
            <button key={m} className={btn} aria-pressed={metric === m}
              style={metric === m ? { borderColor: 'var(--color-accent, #d1ff3f)', color: 'var(--color-accent, #d1ff3f)' } : undefined}
              onClick={() => setMetric(m)}>{m === 'revenue' ? 'DOANH THU' : 'ĐƠN HÀNG'}</button>
          ))}
          {[7, 30, 90].map((d) => (
            <button key={d} className={btn} aria-pressed={days === d}
              style={days === d ? { borderColor: 'var(--color-accent, #d1ff3f)', color: 'var(--color-accent, #d1ff3f)' } : undefined}
              onClick={() => setDays(d)}>{d}N</button>
          ))}
        </div>
      </div>

      <div className="border border-white/10 bg-charcoal p-4" role="img"
        aria-label={`Biểu đồ ${metric === 'revenue' ? 'doanh thu' : 'số đơn'} ${days} ngày`}>
        {points.length === 0 && <p className="p-8 text-center font-mono text-xs text-paper/40">KHÔNG CÓ DỮ LIỆU</p>}
        {points.length > 0 && (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none">
            <path d={area} fill="currentColor" opacity="0.12" style={{ color: '#d1ff3f' }} />
            <path d={path} fill="none" stroke="#d1ff3f" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        <div className="mt-2 flex justify-between font-mono text-[10px] text-paper/40">
          <span>{points[0]?.day}</span>
          <span>TỐI ĐA {metric === 'revenue' ? vnd(max) : max}</span>
          <span>{points[points.length - 1]?.day}</span>
        </div>
      </div>

      {summary && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="border border-white/10 p-4">
            <h4 className="font-mono text-[10px] tracking-widest text-paper/50">TOP SẢN PHẨM (DOANH THU)</h4>
            <table className="mt-3 w-full">
              <tbody>
                {(summary.topProducts || []).map((t, i) => (
                  <tr key={i} className="border-t border-white/10">
                    <td className={td}>{t.name}</td>
                    <td className="px-3 py-2 text-right text-sm text-paper/60">{t.qty} đôi</td>
                    <td className="px-3 py-2 text-right text-sm text-accent">{vnd(t.revenue)}</td>
                  </tr>
                ))}
                {(!summary.topProducts || summary.topProducts.length === 0) && (
                  <tr><td className={td}>Chưa có đơn hoàn tất</td></tr>
                )}
              </tbody>
            </table>
          </section>
          <section className="border border-white/10 p-4">
            <h4 className="font-mono text-[10px] tracking-widest text-paper/50">TỒN KHO THẤP (≤3)</h4>
            <table className="mt-3 w-full">
              <tbody>
                {(summary.lowStock || []).map((s, i) => (
                  <tr key={i} className="border-t border-white/10">
                    <td className={td}>{s.name} <span className="text-paper/40">· size {s.size}</span></td>
                    <td className="px-3 py-2 text-right text-sm text-red-400">{s.stock} đôi</td>
                  </tr>
                ))}
                {(!summary.lowStock || summary.lowStock.length === 0) && (
                  <tr><td className={td}>Tồn kho ổn định</td></tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  )
}

function Dashboard() {
  const [a, setA] = useState(null)
  const [e, setE] = useState(null)
  const [brief, setBrief] = useState(null)
  const [anom, setAnom] = useState(null)
  const [fore, setFore] = useState(null)
  const [audit, setAudit] = useState(null)
  const [reorder, setReorder] = useState({})
  useEffect(() => {
    apiGet('/admin/analytics').then(setA).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
    apiGet('/admin/analytics/events').then(setE).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
    apiGet('/admin/insights/briefing').then(setBrief).catch(() => {})
    apiGet('/admin/insights/anomaly').then(setAnom).catch(() => {})
    apiGet('/admin/insights/forecast?days=14').then(setFore).catch(() => {})
    apiGet('/admin/insights/catalog-audit').then(setAudit).catch(() => {})
  }, [])
  const createReorder = async (item) => {
    const qty = Math.max(Number(reorder[`${item.slug}::${item.size}`]) || item.suggestQty, 1)
    try {
      const id = `CHG-${Date.now().toString(36).toUpperCase()}`
      await apiFetch(`/admin/agent-changes/${id}`, {
        method: 'PUT',
        body: {
          kind: 'inventory_action', summary: `Nhập ${qty} đôi ${item.name} size ${item.size} (forecast ~${item.daysLeft} ngày)`,
          items: [{ target: `${item.slug}::${item.size}`, field: 'restock', after: qty }],
          payload: { slug: item.slug, size: item.size, qty }, createdBy: 'admin-ui',
        },
      })
      alert(`Đã tạo phiếu nhập chờ duyệt (tab DUYỆT CHANGE): ${item.name} size ${item.size} x${qty}`)
    } catch (err) { alert(err.message) }
  }
  if (!a) return <p className="font-mono text-xs text-paper/50">ĐANG TẢI SỐ LIỆU…</p>
  return (
    <div className="flex flex-col gap-6">
      {/* AI ACTION CENTER — mở dashboard là thấy việc cần làm */}
      {(anom?.anomaly || (fore?.critical?.length > 0) || (audit && (audit.issues.noDesc + audit.issues.noImage + audit.issues.noPurpose) > 0)) && (
        <div className="border border-accent/40 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-accent">🤖 AI ACTION CENTER</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            {anom?.anomaly && <li className="text-paper/85">🔴 {anom.line}</li>}
            {fore?.critical?.length > 0 && <li className="text-paper/85">🔴 {fore.line}</li>}
            {audit && (audit.issues.noDesc + audit.issues.noImage + audit.issues.noPurpose) > 0 && (
              <li className="text-paper/85">💡 {audit.line}</li>
            )}
          </ul>
        </div>
      )}
      {brief && (
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">🌅 BRIEFING SÁNG</p>
          <ul className="mt-2 flex flex-col gap-1 font-mono text-xs text-paper/70">
            {brief.lines.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="DOANH THU" value={vnd(a.revenue)} accent />
        <Stat label="ĐƠN (TRỪ HỦY)" value={a.orders} />
        <Stat label="AOV" value={vnd(a.aov)} />
        <Stat label="CHỜ XỬ LÝ" value={a.pendingOrders} accent={a.pendingOrders > 0} />
        <Stat label="KHÁCH HÀNG" value={a.customers} />
      </div>

      {e && (
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">HÀNH VI 30 NGÀY — {e.funnel.sessions} PHIÊN</p>
          <p className="mt-2 font-mono text-xs text-paper/70">
            XEM {e.funnel.views} → GIỎ {e.funnel.carts} → TỈ LỆ <span className="font-bold text-accent">{e.funnel.viewToCart}%</span>
            {' '}· QUIZ {e.funnel.quizzes}
          </p>
          {e.topViews.length > 0 && (
            <table className="mt-3 w-full border-collapse">
              <thead><tr className="border-b border-white/10"><th className={th}>SẢN PHẨM</th><th className={th}>XEM</th><th className={th}>VÀO GIỎ</th></tr></thead>
              <tbody>
                {e.topViews.map((r) => (
                  <tr key={r.slug} className="border-b border-white/5">
                    <td className={td}><a className="hover:text-accent" href={`/san-pham/${r.slug}`}>{r.name}</a></td>
                    <td className={td}>{r.views}</td>
                    <td className={td}>{r.carts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">TOP DOANH THU</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {a.topProducts.map((t) => (
              <li key={t.name} className="flex justify-between gap-3 text-sm"><span className="text-paper/80">{t.name} <span className="font-mono text-xs text-paper/40">x{t.qty}</span></span><span className="font-mono text-accent">{vnd(t.revenue)}</span></li>
            ))}
          </ul>
        </div>
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">SẮP HẾT HÀNG (≤3)</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {a.lowStock.length === 0 && <li className="text-sm text-paper/40">Kho ổn.</li>}
            {a.lowStock.map((v) => (
              <li key={v.id} className="flex justify-between gap-3 text-sm"><span className="text-paper/80">{v.name} <span className="font-mono text-xs text-paper/40">size {v.size}</span></span><span className={`font-mono font-bold ${v.stock <= 0 ? 'text-paper/40' : 'text-accent'}`}>{v.stock}</span></li>
            ))}
          </ul>
        </div>
      </div>

      {/* Forecast nhập hàng — tạo phiếu chờ duyệt, không tự nhập */}
      {fore?.critical?.length > 0 && (
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">🔮 DỰ BÁO HẾT HÀNG 14 NGÀY — TẠO PHIẾU NHẬP (CHỜ DUYỆT)</p>
          <ul className="mt-2 flex flex-col gap-2">
            {fore.critical.slice(0, 8).map((item) => {
              const k = `${item.slug}::${item.size}`
              return (
                <li key={k} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="flex-1 text-paper/80">{item.name} <span className="font-mono text-xs text-paper/40">size {item.size} · còn {item.stock} · bán 14 ngày {item.sold14} · ~{item.daysLeft} ngày hết</span></span>
                  <input
                    type="number" min="1" max="500" value={reorder[k] ?? item.suggestQty}
                    onChange={(e) => setReorder((r) => ({ ...r, [k]: e.target.value }))}
                    aria-label={`Số lượng nhập ${item.name} size ${item.size}`}
                    className="w-20 border border-white/15 bg-ink-deep px-2 py-1 font-mono text-xs text-paper"
                  />
                  <button onClick={() => createReorder(item)} className={btn}>TẠO PHIẾU</button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

function Orders() {
  const [status, setStatus] = useState('')
  const [rows, setRows] = useState([])
  const load = useCallback(() => {
    apiGet(`/admin/orders?limit=20${status ? `&status=${status}` : ''}`).then((d) => setRows(d.items || d)).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [status])
  useEffect(load, [load])

  const transit = async (id, next) => {
    if (!confirm(`Chuyển đơn #${id} → ${next}?`)) return
    try {
      await apiFetch(`/admin/orders/${id}`, { method: 'PATCH', body: { status: next } })
      playTechClick(); load()
    } catch (e) { alert(e.message) }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {['', 'pending', 'paid', 'shipped', 'done', 'cancelled'].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1 font-mono text-xs ${status === s ? 'bg-accent font-bold text-ink' : 'border border-white/15 text-paper/60 hover:text-paper'}`}>
            {s || 'TẤT CẢ'}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto border border-white/10">
        <table className="w-full border-collapse bg-charcoal">
          <thead><tr className="border-b border-white/10"><th className={th}>MÃ</th><th className={th}>KHÁCH</th><th className={th}>TỔNG</th><th className={th}>TRẠNG THÁI</th><th className={th}>THAO TÁC</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="border-b border-white/5">
                <td className={td}><span className="font-mono font-bold text-paper">{o.ref_code}</span> <span className="font-mono text-[11px] text-paper/40">({o.item_count} món)</span></td>
                <td className={td}>{o.customer_name}</td>
                <td className={td}>{vnd(o.total_vnd)}</td>
                <td className={td}><span className="font-mono text-xs text-accent">{o.status}</span></td>
                <td className={td}>
                  <span className="flex flex-wrap gap-1.5">
                    {(NEXT[o.status] || []).map((n) => (
                      <button key={n} onClick={() => transit(o.id, n)} className={btn}>→ {n}</button>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Danh mục: CRUD riêng — chủ shop thêm/sửa/xoá không cần dev.
function Collections() {
  const [rows, setRows] = useState([])
  const [draft, setDraft] = useState(null) // null | { ...fields } (edit khi có id)
  const [err, setErr] = useState('')
  const load = useCallback(() => {
    apiGet('/admin/collections').then(setRows).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [])
  useEffect(load, [load])

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const body = { name: draft.name, slug: draft.slug, desc: draft.desc, bg: draft.bg, invert: draft.invert }
    try {
      if (draft.id) await apiFetch(`/admin/collections/${draft.id}`, { method: 'PATCH', body })
      else await apiFetch('/admin/collections', { method: 'POST', body })
      setDraft(null)
      load()
    } catch (e2) { setErr(e2.message) }
  }

  const del = async (c) => {
    if (!confirm(`Xoá danh mục "${c.name}"?`)) return
    try {
      await apiFetch(`/admin/collections/${c.id}`, { method: 'DELETE' })
      load()
    } catch (e) { alert(e.message) } // 409: còn product gán — hướng dẫn trong message
  }

  return (
    <section className="mt-6 border border-white/10 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-mono text-xs tracking-widest text-paper/70">DANH MỤC · {rows.length}</h3>
        {!draft && <button className={btn} onClick={() => setDraft({ name: '', slug: '', desc: '', bg: '#111111', invert: false })}>+ THÊM</button>}
      </div>
      {draft && (
        <form onSubmit={save} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className={inputCls} placeholder="Tên (VD: Chạy bộ mùa hè)" aria-label="Tên danh mục" required minLength={2}
            value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <input className={inputCls} placeholder="slug (a-z, dấu gạch)" aria-label="Slug danh mục (đường dẫn)" required pattern="[a-z0-9-]+"
            value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} />
          <input className={inputCls} placeholder="Mô tả ngắn" aria-label="Mô tả danh mục" maxLength={300}
            value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} />
          <div className="flex items-center gap-3">
            <input type="color" className="h-9 w-14 border border-white/15 bg-transparent" aria-label="Màu nền"
              value={draft.bg} onChange={(e) => setDraft({ ...draft, bg: e.target.value })} />
            <label className="flex items-center gap-2 text-xs text-paper/70">
              <input type="checkbox" checked={draft.invert} onChange={(e) => setDraft({ ...draft, invert: e.target.checked })} />
              Chữ sáng trên nền này
            </label>
          </div>
          {err && <p className="text-xs text-red-400 sm:col-span-2">{err}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button className={btn} type="submit">{draft.id ? 'LƯU' : 'TẠO'}</button>
            <button className={btn} type="button" onClick={() => setDraft(null)}>HUỶ</button>
          </div>
        </form>
      )}
      {rows.length > 0 && (
        <table className="mt-3 w-full">
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-white/10">
                <td className={td}>
                  <span className="mr-2 inline-block h-3 w-3 align-middle" style={{ background: c.bg }} aria-hidden="true" />
                  {c.name} <span className="text-paper/40">· {c.productCount} sản phẩm</span>
                </td>
                <td className="px-3 py-2 text-right">
                  <button className={btn} onClick={() => setDraft({ id: c.id, name: c.name, slug: c.slug, desc: c.desc || '', bg: c.bg, invert: c.invert })}>SỬA</button>{' '}
                  <button className={btn} onClick={() => del(c)}>XOÁ</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length === 0 && !draft && <p className="mt-3 text-sm text-paper/40">Chưa có danh mục — thêm cái đầu tiên.</p>}
    </section>
  )
}

function Products() {
  const [rows, setRows] = useState([])
  const [variants, setVariants] = useState(null) // { name, list }
  const [images, setImages] = useState(null) // { id, name, list, busy }
  const [adjust, setAdjust] = useState({})
  const load = useCallback(() => {
    apiGet('/admin/products').then(setRows).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [])
  useEffect(load, [load])

  const toggleActive = async (p) => {
    await apiFetch(`/admin/products/${p.id}/${p.is_active ? 'archive' : 'restore'}`, { method: 'PATCH' }).catch((e) => alert(e.message))
    load()
  }
  const openVariants = async (p) => {
    const list = await apiGet(`/admin/products/${p.id}/variants`).catch((e) => { window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })); return [] })
    setVariants({ id: p.id, name: p.name, list })
  }
  const openImages = async (p) => {
    const list = await apiGet(`/admin/products/${p.id}/images`).catch((e) => { window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })); return [] })
    setImages({ id: p.id, name: p.name, list, busy: false })
  }
  // Resize client-side trước khi upload: max 1600px cạnh dài, JPEG q0.85 —
  // tránh ship 5MB original (khoảng 400KB sau resize) thẳng mobile.
  const resizeImage = (file, maxDim = 1600) => new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh.')) }
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((blob) => blob ? resolve(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }))
        : reject(new Error('Không xử lý được ảnh.')), 'image/jpeg', 0.85)
    }
    img.src = url
  })
  const uploadImage = async (rawFile) => {
    if (!rawFile || !/^image\/(jpeg|png|webp)$/.test(rawFile.type)) { alert('Chỉ nhận JPG/PNG/WebP.'); return }
    if (rawFile.size > 15 * 1024 * 1024) { alert('Tối đa 15MB trước resize.'); return }
    setImages((s) => ({ ...s, busy: true }))
    try {
      const file = await resizeImage(rawFile)
      const csrf = document.cookie.match(/(?:^|;\s*)csrf=([^;]+)/)?.[1] || ''
      // apiFetch ép Content-Type JSON — upload binary đi fetch thẳng (+ CSRF header)
      const res = await fetch(`/api/v1/admin/products/${images.id}/images`, {
        method: 'POST',
        headers: { 'Content-Type': file.type, 'X-CSRF-Token': decodeURIComponent(csrf) },
        body: file,
        credentials: 'same-origin',
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body?.success) throw new Error(body?.error?.message || `HTTP ${res.status}`)
      setImages((s) => ({ ...s, list: [...s.list, body.data], busy: false }))
      playTechClick(); load()
    } catch (e) { setImages((s) => ({ ...s, busy: false })); alert(e.message) }
  }
  const removeImage = async (img) => {
    try {
      await apiFetch(`/admin/products/${images.id}/images/${img.id}`, { method: 'DELETE' })
      setImages((s) => ({ ...s, list: s.list.filter((i) => i.id !== img.id) }))
      playTechClick(); load()
    } catch (e) { alert(e.message) }
  }
  const restock = async (v) => {
    const qty = Number(adjust[v.id])
    if (!qty) return
    try {
      await apiFetch('/admin/inventory', { method: 'POST', body: { variantId: v.id, qty } })
      setAdjust((a) => ({ ...a, [v.id]: '' }))
      openVariants({ id: variants.id, name: variants.name })
      load()
    } catch (e) { alert(e.message) }
  }

  const [editing, setEditing] = useState(null) // null | {…fields} | {id,…fields}
  const blankForm = { name: '', slug: '', brand: 'KINETIC', description: '', priceVnd: '', colors: '#d43a2a,#0a0a0a', tag: '', purpose: 'daily', kind: 'shoe', sizes: '39,40,41,42,43,44', stockEach: '10' }

  const saveProduct = async (e) => {
    e.preventDefault()
    const body = {
      name: editing.name.trim(),
      slug: editing.slug.trim().toLowerCase(),
      brand: editing.brand.trim(),
      description: editing.description.trim() || undefined,
      priceVnd: Number(editing.priceVnd),
      colors: editing.colors.split(',').map((c) => c.trim()).filter(Boolean),
      tag: editing.tag || null,
      purpose: editing.purpose || null,
      kind: editing.kind || null,
    }
    try {
      if (editing.id) {
        await apiFetch(`/admin/products/${editing.id}`, { method: 'PATCH', body })
      } else {
        // tạo mới bắt buộc kèm sizes + tồn (không variants = hàng chết)
        const sizes = editing.sizes.split(',').map((s) => Number(s.trim())).filter((s) => s >= 30 && s <= 50)
        if (!sizes.length) { alert('Nhập ít nhất 1 size (30–50), cách nhau bằng phẩy.'); return }
        const stock = Math.max(0, Number(editing.stockEach) || 0)
        body.variants = sizes.map((size) => ({ size, stock }))
        await apiFetch('/admin/products', { method: 'POST', body })
      }
      setEditing(null); playTechClick(); load()
    } catch (err) { alert(err.message) }
  }
  const fset = (k) => (e) => setEditing((f) => ({ ...f, [k]: e.target.value }))
  const labelCls = 'flex flex-col gap-1 font-mono text-[10px] text-paper/50'

  return (
    <div className="flex flex-col gap-4">
      <div>
        <button onClick={() => setEditing({ ...blankForm })} className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">+ THÊM SẢN PHẨM</button>
      </div>

      {editing && (
        <form onSubmit={saveProduct} className="flex flex-wrap items-end gap-2 border border-accent/40 bg-charcoal p-4">
          <label className={labelCls}>TÊN*<input value={editing.name} onChange={fset('name')} required minLength={2} className={`${inputCls} w-48`} /></label>
          <label className={labelCls}>SLUG*<input value={editing.slug} onChange={fset('slug')} required pattern="[a-z0-9-]+" placeholder="ten-giay-01" disabled={!!editing.id} className={`${inputCls} w-40`} /></label>
          <label className={labelCls}>HÃNG*<input value={editing.brand} onChange={fset('brand')} required className={`${inputCls} w-32`} /></label>
          <label className={labelCls}>GIÁ (VND)*<input value={editing.priceVnd} onChange={fset('priceVnd')} required inputMode="numeric" className={`${inputCls} w-32`} /></label>
          <label className={labelCls}>MÀU (hex, phẩy)<input value={editing.colors} onChange={fset('colors')} className={`${inputCls} w-48`} /></label>
          <label className={labelCls}>TAG
            <select value={editing.tag} onChange={fset('tag')} className={inputCls}>
              <option value="">—</option><option value="NEW">NEW</option><option value="LIMITED">LIMITED</option><option value="SALE">SALE</option>
            </select>
          </label>
          <label className={labelCls}>MỤC ĐÍCH
            <select value={editing.purpose} onChange={fset('purpose')} className={inputCls}>
              <option value="">—</option><option value="running">CHẠY BỘ</option><option value="street">STREET</option><option value="court">BÓNG RỔ</option><option value="daily">HẰNG NGÀY</option><option value="trail">TRAIL</option>
            </select>
          </label>
          <label className={labelCls}>LOẠI
            <select value={editing.kind} onChange={fset('kind')} className={inputCls}>
              <option value="shoe">GIÀY</option><option value="accessory">PHỤ KIỆN (−10% KÈM GIÀY)</option>
            </select>
          </label>
          {!editing.id && (
            <>
              <label className={labelCls}>SIZES* (phẩy)<input value={editing.sizes} onChange={fset('sizes')} required placeholder="39,40,41,42,43,44" className={`${inputCls} w-48`} /></label>
              <label className={labelCls}>TỒN MỖI SIZE*<input value={editing.stockEach} onChange={fset('stockEach')} required inputMode="numeric" className={`${inputCls} w-24`} /></label>
            </>
          )}
          {editing.id && (
            <p className="font-mono text-[11px] text-paper/40 basis-full">Sửa tồn từng size ở nút KHO ngoài bảng — form này chỉ sửa thông tin.</p>
          )}
          <label className={`${labelCls} basis-full`}>MÔ TẢ<textarea value={editing.description} onChange={fset('description')} rows={2} className={inputCls} /></label>
          <button type="submit" className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">{editing.id ? 'LƯU' : 'TẠO'}</button>
          <button type="button" onClick={() => setEditing(null)} className={btn}>HỦY</button>
        </form>
      )}

      <div className="overflow-x-auto border border-white/10">
        <table className="w-full border-collapse bg-charcoal">
          <thead><tr className="border-b border-white/10"><th className={th}>SẢN PHẨM</th><th className={th}>GIÁ</th><th className={th}>TỒN</th><th className={th}>LOẠI</th><th className={th}>HIỂN THỊ</th><th className={th}>THAO TÁC</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={`border-b border-white/5 ${p.is_active ? '' : 'opacity-50'}`}>
                <td className={td}><span className="font-bold text-paper">{p.name}</span> <span className="font-mono text-[11px] text-paper/40">{p.brand} · {p.slug}</span></td>
                <td className={td}>{vnd(p.price_vnd)}</td>
                <td className={td}>{Number(p.total_stock)}</td>
                <td className={td}>{p.kind === 'accessory' ? <span className="font-mono text-[11px] font-bold text-accent">PHỤ KIỆN −10% KÈM GIÀY</span> : <span className="font-mono text-[11px] text-paper/40">GIÀY</span>}</td>
                <td className={td}>{p.is_active ? 'BẬT' : 'ẨN'}</td>
                <td className={td}>
                  <span className="flex flex-wrap gap-1.5">
                    <button onClick={() => openVariants(p)} className={btn}>KHO</button>
                    <button onClick={() => openImages(p)} className={btn}>ẢNH</button>
                    <button
                      onClick={() => setEditing({
                        id: p.id, name: p.name, slug: p.slug, brand: p.brand,
                        description: p.description || '', priceVnd: String(p.price_vnd),
                        colors: (Array.isArray(p.colors) ? p.colors : (() => { try { return JSON.parse(p.colors || '[]') } catch { return [] } })()).join(','),
                        tag: p.tag || '', purpose: p.purpose || '', kind: p.kind || 'shoe',
                      })}
                      className={btn}
                    >
                      SỬA
                    </button>
                    <button onClick={() => toggleActive(p)} className={btn}>{p.is_active ? 'ẨN' : 'HIỆN'}</button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {variants && (
        <div className="border border-accent/40 bg-charcoal p-4">
          <p className="font-mono text-xs font-bold tracking-widest text-paper">KHO — {variants.name}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {variants.list.map((v) => (
              <li key={v.id} className="flex items-center gap-3 text-sm">
                <span className="w-20 font-mono text-paper/80">size {v.size}</span>
                <span className={`w-12 font-mono font-bold ${v.stock <= 3 ? 'text-accent' : 'text-paper'}`}>{v.stock}</span>
                <input
                  value={adjust[v.id] || ''}
                  onChange={(e) => setAdjust((a) => ({ ...a, [v.id]: e.target.value }))}
                  placeholder="+5 / −2"
                  inputMode="numeric"
                  aria-label={`Điều chỉnh tồn size ${v.size}`}
                  className={`${inputCls} w-24`}
                />
                <button onClick={() => restock(v)} className={btn}>NHẬP/XUẤT</button>
              </li>
            ))}
          </ul>
          <button onClick={() => setVariants(null)} className="mt-3 font-mono text-xs text-paper/50 hover:text-paper">ĐÓNG ✕</button>
        </div>
      )}

      {images && (
        <div className="border border-accent/40 bg-charcoal p-4">
          <p className="font-mono text-xs font-bold tracking-widest text-paper">ẢNH — {images.name}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {images.list.map((img) => (
              <figure key={img.id} className="relative border border-white/10">
                <img src={img.url} alt="" className="h-24 w-24 object-cover" />
                <button
                  onClick={() => removeImage(img)}
                  className="absolute right-0 top-0 bg-ink/80 px-1 font-mono text-[10px] text-accent hover:bg-accent hover:text-ink"
                >✕</button>
              </figure>
            ))}
            {images.list.length === 0 && <p className="font-mono text-xs text-paper/40">Chưa có ảnh — ảnh đầu tiên là ảnh chính.</p>}
            <label className={`${btn} cursor-pointer ${images.busy ? 'pointer-events-none opacity-40' : ''}`}>
              {images.busy ? 'ĐANG TẢI…' : '+ THÊM ẢNH'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => { uploadImage(e.target.files[0]); e.target.value = '' }}
              />
            </label>
          </div>
          <button onClick={() => setImages(null)} className="mt-3 font-mono text-xs text-paper/50 hover:text-paper">ĐÓNG ✕</button>
        </div>
      )}
    </div>
  )
}

function Coupons() {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState({ code: '', type: 'PERCENTAGE', value: '10', minimumOrderVnd: '0', usageLimit: '', expiresAt: '' })
  const load = useCallback(() => {
    apiGet('/admin/coupons').then(setRows).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [])
  useEffect(load, [load])

  const create = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/admin/coupons', {
        method: 'POST',
        body: {
          code: form.code, type: form.type, value: Number(form.value),
          minimumOrderVnd: Number(form.minimumOrderVnd) || 0,
          usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        },
      })
      setForm({ code: '', type: 'PERCENTAGE', value: '10', minimumOrderVnd: '0', usageLimit: '', expiresAt: '' })
      playTechClick(); load()
    } catch (err) { alert(err.message) }
  }

  const toggle = async (c) => {
    await apiFetch(`/admin/coupons/${c.id}`, {
      method: 'PATCH', body: { status: c.status === 'active' ? 'inactive' : 'active' },
    }).catch((e) => alert(e.message))
    load()
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={create} className="flex flex-wrap items-end gap-2 border border-white/10 bg-charcoal p-4">
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">MÃ<input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} required minLength={3} placeholder="SALE20" className={`${inputCls} w-32`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">LOẠI
          <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className={`${inputCls}`}>
            <option value="PERCENTAGE">% PHẦN TRĂM</option>
            <option value="FIXED">TIỀN CỐ ĐỊNH</option>
            <option value="FREE_SHIPPING">FREESHIP</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">GIÁ TRỊ<input value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} required inputMode="numeric" className={`${inputCls} w-24`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">ĐƠN TỐI THIỂU<input value={form.minimumOrderVnd} onChange={(e) => setForm((f) => ({ ...f, minimumOrderVnd: e.target.value }))} inputMode="numeric" className={`${inputCls} w-32`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">GIỚI HẠN LƯỢT<input value={form.usageLimit} onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))} placeholder="∞" inputMode="numeric" className={`${inputCls} w-24`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">HẾT HẠN<input value={form.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} type="date" className={`${inputCls}`} /></label>
        <button type="submit" className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">+ TẠO MÃ</button>
      </form>

      <div className="overflow-x-auto border border-white/10">
        <table className="w-full border-collapse bg-charcoal">
          <thead><tr className="border-b border-white/10"><th className={th}>MÃ</th><th className={th}>LOẠI</th><th className={th}>GIÁ TRỊ</th><th className={th}>ĐÃ DÙNG</th><th className={th}>TRẠNG THÁI</th><th className={th}></th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className={`border-b border-white/5 ${c.status === 'active' ? '' : 'opacity-50'}`}>
                <td className={`${td} font-mono font-bold text-paper`}>{c.code}</td>
                <td className={td}>{c.type}</td>
                <td className={td}>{c.type === 'PERCENTAGE' ? `${c.value}%` : c.type === 'FIXED' ? vnd(c.value) : 'FREESHIP'}</td>
                <td className={td}>{c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''}</td>
                <td className={td}>{c.status}</td>
                <td className={td}><button onClick={() => toggle(c)} className={btn}>{c.status === 'active' ? 'TẮT' : 'BẬT'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ChangeApprovals() {
  const [rows, setRows] = useState([])
  const [biz, setBiz] = useState([])
  const [bizForm, setBizForm] = useState({ key: 'margin_first', value: 'true' })
  const load = useCallback(() => {
    apiGet('/admin/agent-changes?status=staged').then(setRows).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
    apiGet('/admin/business-memory').then(setBiz).catch(() => {})
  }, [])
  useEffect(load, [load])

  const act = async (id, op) => {
    if (op === 'approve' && !confirm(`Duyệt ${id}? Agent sẽ được apply.`)) return
    try {
      if (op === 'approve') await apiFetch(`/admin/agent-changes/${id}/approve`, { method: 'POST', body: { approved: true } })
      else await apiFetch(`/admin/agent-changes/${id}/discard`, { method: 'POST' })
      playTechClick(); load()
    } catch (e) { alert(e.message) }
  }

  const saveBiz = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/admin/business-memory', { method: 'PUT', body: bizForm })
      playTechClick(); setBizForm({ key: 'margin_first', value: 'true' }); load()
    } catch (err) { alert(err.message) }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={saveBiz} className="flex flex-wrap items-end gap-2 border border-white/10 bg-charcoal p-4">
        <p className="w-full font-mono text-[10px] tracking-widest text-paper/50">🧠 NGỮ CẢNH KINH DOANH — AGENT TÔN TRỌNG KHI ĐỀ XUẤT</p>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">NGUYÊN TẮC
          <select value={bizForm.key} onChange={(e) => setBizForm((f) => ({ ...f, key: e.target.value }))} className={`${inputCls}`}>
            <option value="margin_first">ƯU TIÊN LỢI NHUẬN</option>
            <option value="no_discount_premium">KHÔNG GIẢM GIÁ PREMIUM</option>
            <option value="focus_category">DANH MỤC TRỌNG TÂM</option>
            <option value="restock_policy">CHÍNH SÁCH NHẬP HÀNG</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">GIÁ TRỊ<input value={bizForm.value} onChange={(e) => setBizForm((f) => ({ ...f, value: e.target.value }))} required className={`${inputCls} w-40`} placeholder="true / running" /></label>
        <button type="submit" className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">+ DẶN AGENT</button>
        <span className="flex flex-wrap gap-2">
          {biz.map((b) => (
            <span key={b.key} className="border border-white/15 px-2 py-1 font-mono text-[11px] text-paper/70">
              {b.label}: <b className="text-accent">{b.value}</b>
              <button type="button" aria-label={`Xóa ${b.label}`} onClick={async () => { await apiFetch(`/admin/business-memory/${b.key}`, { method: 'DELETE' }).catch((e) => alert(e.message)); load() }} className="ml-2 text-paper/40 hover:text-accent">✕</button>
            </span>
          ))}
        </span>
      </form>

      {!rows.length && <p className="font-mono text-xs text-paper/50">Không có change nào chờ duyệt.</p>}
      {rows.map((c) => (
        <div key={c.change_id} className="border border-white/10 bg-charcoal p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-sm font-bold text-paper">{c.change_id} <span className="text-[11px] font-normal text-paper/50">[{c.kind}] · bởi {c.created_by || '?'} · {new Date(c.created_at).toLocaleString('vi-VN')}</span></p>
            <span className="flex gap-1.5">
              <button onClick={() => act(c.change_id, 'approve')} className="border border-accent bg-accent px-3 py-1 font-mono text-[11px] font-bold text-ink hover:bg-transparent hover:text-accent">DUYỆT</button>
              <button onClick={() => act(c.change_id, 'discard')} className={btn}>BỎ</button>
            </span>
          </div>
          <p className="mt-1 text-sm text-paper/80">{c.summary}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {(c.items || []).map((it, i) => (
              <li key={i} className="font-mono text-xs text-paper/60">
                {it.target} · {it.field}: {JSON.stringify(it.before)} → {JSON.stringify(it.after)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Roles() {
  const [roles, setRoles] = useState([])
  const [allPerms, setAllPerms] = useState([])
  const [users, setUsers] = useState([])
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null) // role id đang sửa quyền
  const [checked, setChecked] = useState(new Set())
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState({ name: '', description: '' })
  const [userRoles, setUserRoles] = useState({}) // userId -> string[] (bản nháp)

  const load = useCallback(() => {
    apiGet('/admin/roles').then(setRoles).catch((e) => alert(e.message))
    apiGet('/admin/permissions').then(setAllPerms).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [])
  useEffect(load, [load])
  const loadUsers = useCallback(() => {
    apiGet(`/admin/users?limit=20${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`)
      .then((d) => {
        setUsers(d.items || d)
        const draft = {}
        for (const u of (d.items || d)) draft[u.id] = u.roles || []
        setUserRoles(draft)
      })
      .catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [q])
  useEffect(loadUsers, [loadUsers])

  const selRole = roles.find((r) => r.id === sel)
  useEffect(() => {
    setChecked(new Set(selRole?.permissions || []))
  }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps

  const togglePerm = (key) => setChecked((s) => {
    const n = new Set(s)
    if (n.has(key)) n.delete(key)
    else n.add(key)
    return n
  })

  const savePerms = async () => {
    if (!selRole) return
    setSaving(true)
    try {
      await apiFetch(`/admin/roles/${selRole.id}/permissions`, { method: 'PUT', body: { permissionKeys: [...checked] } })
      playTechClick(); load()
    } catch (e) { alert(e.message) } finally { setSaving(false) }
  }

  const createRole = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/admin/roles', { method: 'POST', body: { name: creating.name.trim().toLowerCase(), description: creating.description.trim() } })
      setCreating({ name: '', description: '' }); playTechClick(); load()
    } catch (err) { alert(err.message) }
  }

  const deleteRole = async (r) => {
    if (!confirm(`Xóa role "${r.name}"? (chỉ xóa được khi hết member)`)) return
    try {
      await apiFetch(`/admin/roles/${r.id}`, { method: 'DELETE' })
      if (sel === r.id) setSel(null)
      playTechClick(); load()
    } catch (e) { alert(e.message) }
  }

  const toggleUserRole = (uid, roleName) => setUserRoles((m) => {
    const cur = new Set(m[uid] || [])
    if (cur.has(roleName)) cur.delete(roleName)
    else cur.add(roleName)
    return { ...m, [uid]: [...cur] }
  })

  const saveUserRoles = async (u) => {
    try {
      await apiFetch(`/admin/users/${u.id}/roles`, { method: 'POST', body: { roleNames: userRoles[u.id] || [] } })
      playTechClick(); loadUsers()
    } catch (e) { alert(e.message) }
  }

  // nhóm quyền theo tiền tố (orders, products, ...) cho dễ nhìn
  const groups = {}
  for (const p of allPerms) {
    const [ns] = p.key.split(':')
    ;(groups[ns] ??= []).push(p)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="border border-white/10 bg-charcoal p-4">
        <p className="font-mono text-[10px] tracking-widest text-paper/50">VAI TRÒ ({roles.length})</p>
        <form onSubmit={createRole} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">TÊN* (slug)<input value={creating.name} onChange={(e) => setCreating((c) => ({ ...c, name: e.target.value }))} required pattern="[a-z0-9-]+" placeholder="kho-hcm" className={`${inputCls} w-36`} /></label>
          <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">MÔ TẢ<input value={creating.description} onChange={(e) => setCreating((c) => ({ ...c, description: e.target.value }))} placeholder="Thủ kho chi nhánh HCM" className={`${inputCls} w-64`} /></label>
          <button type="submit" className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">+ TẠO ROLE</button>
        </form>
        <table className="mt-3 w-full border-collapse">
          <thead><tr className="border-b border-white/10"><th className={th}>ROLE</th><th className={th}>MEMBER</th><th className={th}>QUYỀN</th><th className={th}></th></tr></thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r.id} className={`border-b border-white/5 ${sel === r.id ? 'bg-accent/5' : ''}`}>
                <td className={td}><span className="font-mono font-bold text-paper">{r.name}</span> <span className="text-[11px] text-paper/40">{r.description}</span></td>
                <td className={td}>{Number(r.members)}</td>
                <td className={td}><span className="font-mono text-[11px] text-paper/60">{(r.permissions || []).join(', ') || '—'}</span></td>
                <td className={td}>
                  <span className="flex gap-1.5">
                    <button onClick={() => setSel(r.id)} className={btn}>SỬA QUYỀN</button>
                    <button onClick={() => deleteRole(r)} className={btn}>XÓA</button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selRole && (
        <div className="border border-accent/40 bg-charcoal p-4">
          <p className="font-mono text-xs font-bold tracking-widest text-paper">QUYỀN — {selRole.name} <span className="font-normal text-paper/40">({checked.size} đã chọn)</span></p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {Object.entries(groups).map(([ns, list]) => (
              <div key={ns} className="border border-white/10 p-3">
                <p className="font-mono text-[10px] tracking-widest text-accent">{ns.toUpperCase()}</p>
                {list.map((p) => (
                  <label key={p.key} className="mt-1.5 flex cursor-pointer items-start gap-2 text-sm text-paper/80 hover:text-paper">
                    <input type="checkbox" checked={checked.has(p.key)} onChange={() => togglePerm(p.key)} className="mt-1 accent-[#d43a2a]" />
                    <span><span className="font-mono text-xs font-bold">{p.key}</span> <span className="text-xs text-paper/50">— {p.description}</span></span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={savePerms} disabled={saving} className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent disabled:opacity-40">LƯU QUYỀN</button>
            <button onClick={() => setSel(null)} className={btn}>ĐÓNG</button>
          </div>
        </div>
      )}

      <div className="border border-white/10 bg-charcoal p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">GÁN VAI TRÒ CHO USER</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm email/tên…" className={`${inputCls} w-56`} />
        </div>
        <table className="mt-3 w-full border-collapse">
          <thead><tr className="border-b border-white/10"><th className={th}>USER</th><th className={th}>VAI TRÒ</th><th className={th}></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-white/5">
                <td className={td}><span className="font-bold text-paper">{u.email}</span> <span className="text-[11px] text-paper/40">{u.name} · {u.role}</span></td>
                <td className={td}>
                  <span className="flex flex-wrap gap-2">
                    {roles.map((r) => (
                      <label key={r.id} className="flex cursor-pointer items-center gap-1 font-mono text-[11px] text-paper/70 hover:text-paper">
                        <input type="checkbox" checked={(userRoles[u.id] || []).includes(r.name)} onChange={() => toggleUserRole(u.id, r.name)} className="accent-[#d43a2a]" />
                        {r.name}
                      </label>
                    ))}
                  </span>
                </td>
                <td className={td}><button onClick={() => saveUserRoles(u)} className={btn}>LƯU</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function AuditLog() {
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 })
  const [f, setF] = useState({ action: '', entity: '', actorId: '' })
  const [page, setPage] = useState(1)
  const load = useCallback(async () => {
    const qs = new URLSearchParams({ limit: 20, page })
    if (f.action.trim()) qs.set('action', f.action.trim())
    if (f.entity.trim()) qs.set('entity', f.entity.trim())
    if (f.actorId.trim()) qs.set('actorId', f.actorId.trim())
    try {
      const d = await apiFetch(`/admin/audit-logs?${qs}`, { method: 'GET' })
      setRows(d.items || d)
      setMeta({ page: d.meta?.page || 1, totalPages: d.meta?.totalPages || 1 })
    } catch (e) { alert(e.message) }
  }, [f.action, f.entity, f.actorId, page])
  useEffect(load, [load])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2 border border-white/10 bg-charcoal p-4">
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">ACTION<input value={f.action} onChange={(e) => setF((s) => ({ ...s, action: e.target.value }))} placeholder="user.roles" className={`${inputCls} w-40`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">ENTITY<input value={f.entity} onChange={(e) => setF((s) => ({ ...s, entity: e.target.value }))} placeholder="order" className={`${inputCls} w-32`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">ACTOR ID<input value={f.actorId} onChange={(e) => setF((s) => ({ ...s, actorId: e.target.value }))} inputMode="numeric" className={`${inputCls} w-24`} /></label>
        <button onClick={() => { setPage(1); load() }} className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">LỌC</button>
      </div>
      <div className="overflow-x-auto border border-white/10">
        <table className="w-full border-collapse bg-charcoal">
          <thead><tr className="border-b border-white/10"><th className={th}>THỜI GIAN</th><th className={th}>AI</th><th className={th}>ACTION</th><th className={th}>ĐỐI TƯỢNG</th><th className={th}>CHI TIẾT</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className="border-b border-white/5">
                <td className={`${td} font-mono text-[11px]`}>{new Date(a.created_at).toLocaleString('vi-VN')}</td>
                <td className={td}>{a.actor_email || `#${a.actor_id ?? '?'}`}</td>
                <td className={`${td} font-mono text-xs text-accent`}>{a.action}</td>
                <td className={td}>{a.entity}{a.entity_id ? `:${a.entity_id}` : ''}</td>
                <td className={`${td} max-w-xs truncate font-mono text-[11px] text-paper/50`} title={JSON.stringify(a.meta)}>{JSON.stringify(a.meta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btn}>← TRƯỚC</button>
        <span className="font-mono text-xs text-paper/50">TRANG {meta.page}/{meta.totalPages}</span>
        <button disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className={btn}>SAU →</button>
      </div>
    </div>
  )
}

// AI Activity Log — blueprint #5: mọi tool call của assistant runtime
// (ok/error/blocked) — debug, security, đánh giá hành xử agent.
function AIActivityLog() {
  const [rows, setRows] = useState([])
  const [stats, setStats] = useState(null)
  const [total, setTotal] = useState(0)
  const [f, setF] = useState({ sessionId: '', tool: '', status: '' })
  const [page, setPage] = useState(1)
  const limit = 20
  const load = useCallback(async () => {
    const qs = new URLSearchParams({ limit, offset: (page - 1) * limit })
    if (f.sessionId.trim()) qs.set('sessionId', f.sessionId.trim())
    if (f.tool.trim()) qs.set('tool', f.tool.trim())
    if (f.status) qs.set('status', f.status)
    try {
      const d = await apiFetch(`/admin/ai-activity?${qs}`, { method: 'GET' })
      setRows(d.items || [])
      setTotal(d.total || 0)
    } catch (e) { alert(e.message) }
  }, [f.sessionId, f.tool, f.status, page])
  useEffect(load, [load])
  useEffect(() => {
    apiFetch('/admin/ai-activity/stats', { method: 'GET' }).then(setStats).catch((e) => window.dispatchEvent(new CustomEvent('admin-error', { detail: e?.message || 'Không tải được dữ liệu' })))
  }, [])

  const statusCls = (s) => s === 'ok' ? 'text-emerald-400' : s === 'blocked' ? 'text-amber-400' : 'text-red-400'
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="flex flex-col gap-4">
      {stats && (
        <div className="border border-white/10 bg-charcoal p-4">
          <p className="font-mono text-[10px] tracking-widest text-paper/50">TOOL CALL 24H — TỔNG {stats.total24h}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {stats.byTool?.map((s, i) => (
              <span key={i} className={`border border-white/15 px-2 py-1 font-mono text-[10px] ${statusCls(s.status)}`}>
                {s.tool} · {s.status} · {s.n}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2 border border-white/10 bg-charcoal p-4">
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">SESSION<input value={f.sessionId} onChange={(e) => setF((s) => ({ ...s, sessionId: e.target.value }))} placeholder="uuid phiên" className={`${inputCls} w-52`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">TOOL<input value={f.tool} onChange={(e) => setF((s) => ({ ...s, tool: e.target.value }))} placeholder="add_to_cart" className={`${inputCls} w-44`} /></label>
        <label className="flex flex-col gap-1 font-mono text-[10px] text-paper/50">STATUS
          <select value={f.status} onChange={(e) => setF((s) => ({ ...s, status: e.target.value }))} className={`${inputCls} w-28`}>
            <option value="">TẤT CẢ</option>
            <option value="ok">ok</option>
            <option value="error">error</option>
            <option value="blocked">blocked</option>
          </select>
        </label>
        <button onClick={() => { setPage(1); load() }} className="border border-accent bg-accent px-4 py-1.5 font-mono text-xs font-bold text-ink hover:bg-transparent hover:text-accent">LỌC</button>
      </div>
      <div className="overflow-x-auto border border-white/10">
        <table className="w-full border-collapse bg-charcoal">
          <thead><tr className="border-b border-white/10"><th className={th}>THỜI GIAN</th><th className={th}>SESSION</th><th className={th}>TOOL</th><th className={th}>STATUS</th><th className={th}>TÓM TẮT</th><th className={th}>ARGS</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className="border-b border-white/5">
                <td className={`${td} font-mono text-[11px]`}>{new Date(a.created_at).toLocaleString('vi-VN')}</td>
                <td className={`${td} font-mono text-[10px] text-paper/40`}>{a.session_id?.slice(0, 8)}…{a.session_turn != null ? ` turn ${a.session_turn}` : ''}</td>
                <td className={`${td} font-mono text-xs text-accent`}>{a.tool}</td>
                <td className={`${td} font-mono text-xs ${statusCls(a.status)}`}>{a.status}{a.error_code ? ` (${a.error_code})` : ''}</td>
                <td className={`${td} max-w-xs truncate text-[11px] text-paper/60`} title={a.summary}>{a.summary}</td>
                <td className={`${td} max-w-xs truncate font-mono text-[10px] text-paper/40`} title={JSON.stringify(a.args)}>{JSON.stringify(a.args)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className={`${td} text-center text-paper/40`}>chưa có hoạt động AI nào</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btn}>← TRƯỚC</button>
        <span className="font-mono text-xs text-paper/50">TRANG {page}/{totalPages}</span>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={btn}>SAU →</button>
      </div>
    </div>
  )
}

// Mỗi tab yêu cầu 1 quyền — staff chỉ thấy tab mình có quyền
const TABS = [
  ['dash', 'TỔNG QUAN', 'analytics:read'],
  ['reports', 'BÁO CÁO', 'analytics:read'],
  ['orders', 'ĐƠN HÀNG', 'orders:read'],
  ['products', 'SẢN PHẨM', 'products:read'],
  ['coupons', 'MÃ GIẢM GIÁ', 'coupons:read'],
  ['changes', 'DUYỆT CHANGE', 'agent:read'],
  ['aiactivity', 'HOẠT ĐỘNG AI', 'agent:read'],
  ['chat', 'TRỢ LÝ', 'agent:use'],
  ['roles', 'PHÂN QUYỀN', 'users:manage'],
  ['audit', 'NHẬT KÝ', 'audit:read'],
]

export default function Admin() {
  const [me, setMe] = useState(null)
  const [perms, setPerms] = useState([])
  const [checked, setChecked] = useState(false)
  const [tab, setTab] = useState('dash')
  const [loadError, setLoadError] = useState('')

  // Lỗi tải dữ liệu admin: hiện banner + nút thử lại thay vì bảng trống gây hiểu nhầm.
  // Các tab con gọi window.dispatchEvent(new CustomEvent('admin-error', {detail: msg})).
  useEffect(() => {
    const fn = (e) => setLoadError(e.detail || 'Không tải được dữ liệu')
    window.addEventListener('admin-error', fn)
    return () => window.removeEventListener('admin-error', fn)
  }, [])

  useEffect(() => {
    Promise.all([apiGet('/auth/me').catch(() => null), apiGet('/admin/me/permissions').catch(() => null)])
      .then(([u, p]) => { setMe(u); setPerms(p?.permissions || []) })
      .finally(() => setChecked(true))
  }, [])

  const can = (perm) => me?.role === 'admin' || perms.includes(perm)
  const visibleTabs = TABS.filter(([, , perm]) => can(perm))
  useEffect(() => {
    if (checked && visibleTabs.length && !visibleTabs.some(([id]) => id === tab)) setTab(visibleTabs[0][0])
  }, [checked]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!checked) return <main id="main-content" className="mx-auto max-w-6xl px-4 pt-24 pb-28 md:pt-32"><p className="font-mono text-xs text-paper/50">ĐANG KIỂM TRA QUYỀN…</p></main>
  if (!me || visibleTabs.length === 0) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 pt-24 pb-28 md:pt-32">
        <p className="font-mono text-xs tracking-widest text-accent">ADMIN //</p>
        <h1 className="display-l mt-1 text-paper">KHÔNG CÓ QUYỀN<span className="text-accent">.</span></h1>
        <p className="mt-4 text-sm text-paper/60">Tài khoản của bạn chưa được gán vai trò quản trị nào. Liên hệ admin để được phân quyền.</p>
        <a href="/" className="mt-6 inline-block border border-accent px-6 py-2.5 font-display text-xs font-bold tracking-widest text-accent hover:bg-accent hover:text-ink">VỀ TRANG CHỦ</a>
      </main>
    )
  }

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 pt-24 pb-28 md:px-8 md:pt-32">
      <p className="font-mono text-xs tracking-widest text-accent">ADMIN // {me.email}</p>
      <h1 className="display-l mt-1 text-paper">QUẢN TRỊ<span className="text-accent">.</span></h1>
      {loadError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 border border-red-500/50 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
          <span>⚠ {loadError}</span>
          <button onClick={() => { setLoadError(''); location.reload() }} className={btn}>THỬ LẠI</button>
          <button onClick={() => setLoadError('')} className={btn}>BỎ QUA</button>
        </div>
      )}

      <div className="mt-8 mb-6 flex flex-wrap gap-2 border-b border-white/10 pb-4">
        {visibleTabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => { setTab(id); playTechClick() }}
            className={`px-4 py-1.5 font-mono text-xs font-bold tracking-widest ${tab === id ? 'bg-accent text-ink' : 'border border-white/15 text-paper/60 hover:text-paper'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'dash' && <Dashboard />}
      {tab === 'reports' && <Reports />}
      {tab === 'orders' && <Orders />}
      {tab === 'products' && <><Products /><Collections /></>}
      {tab === 'coupons' && <Coupons />}
      {tab === 'chat' && <AdminChat />}
      {tab === 'changes' && <ChangeApprovals />}
      {tab === 'aiactivity' && <AIActivityLog />}
      {tab === 'roles' && <Roles />}
      {tab === 'audit' && <AuditLog />}
    </main>
  )
}
