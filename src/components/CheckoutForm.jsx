import { useRef, useState } from 'react'
import { apiFetch } from '../lib/api.js'

// Checkout step trong CartDrawer (Bước 5) — POST /api/v1/orders, Idempotency-Key chống double submit
const inputCls = 'w-full border border-white/15 bg-ink-deep px-3 py-2.5 text-sm text-paper placeholder:text-paper/50 focus:border-accent focus:outline-none'
const labelCls = 'mb-1 block text-[10px] font-semibold tracking-widest text-paper/60'

const vnd = (n) => Number(n || 0).toLocaleString('vi-VN') + '₫'

export default function CheckoutForm({ totalVnd, comboDiscountVnd = 0, onDone, onBack }) {
  const [form, setForm] = useState({ customerName: '', phone: '', email: '', address: '', couponCode: '' })
  const [payMethod, setPayMethod] = useState('cod')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const [coupon, setCoupon] = useState(null) // { ok, msg, discountVnd, freeShipping, totalVnd }
  const [checking, setChecking] = useState(false)
  // Key cố định theo phiên form: retry sau lỗi mạng trả về đơn cũ thay vì tạo trùng
  const idemKey = useRef(crypto.randomUUID())
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    if (k === 'couponCode') setCoupon(null) // đổi mã → check lại
  }

  // Preview giảm giá realtime — server tính bằng cùng logic checkout nên khớp total thật
  const checkCoupon = async () => {
    const code = form.couponCode.trim()
    if (!code) return
    setChecking(true); setCoupon(null)
    try {
      const d = await apiFetch('/coupons/validate', { method: 'POST', body: { code, subtotal: totalVnd } })
      setCoupon({
        ok: true,
        msg: d.freeShipping
          ? 'MIỄN PHÍ VẬN CHUYỂN'
          : `ĐÃ GIẢM ${vnd(d.discountVnd)}`,
        totalVnd: d.totalVnd,
      })
    } catch (e) {
      setCoupon({ ok: false, msg: e.message })
    } finally {
      setChecking(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      let sourceSession
      try { sourceSession = sessionStorage.getItem('claimSession') || undefined } catch { /* không có — đơn thường */ }
      const data = await apiFetch('/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey.current },
        // expectedSubtotal: giá khách thấy — server 409 PRICE_CHANGED nếu admin đổi giá giữa chừng
        body: { ...form, couponCode: form.couponCode || undefined, paymentMethod: payMethod, sourceSession, expectedSubtotal: totalVnd },
      })
      try { sessionStorage.removeItem('claimSession') } catch { /* đã gửi xong, kệ */ }
      // VNPay: bay sang cổng thanh toán — return URL sẽ quay về #/tra-don/:code
      if (data.paymentUrl) { location.href = data.paymentUrl; return }
      setOk(data)
    } catch (e2) {
      // PRICE_CHANGED: giá đổi giữa chừng — báo rõ + mở lại giỏ để khách thấy giá mới
      setErr(e2.code === 'PRICE_CHANGED'
        ? `${e2.message} Nhấn THANH TOÁN lần nữa để xác nhận giá mới, hoặc quay lại giỏ kiểm tra.`
        : e2.message)
    } finally {
      setBusy(false)
    }
  }

  if (ok) return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-display text-3xl font-bold text-paper">ĐẶT HÀNG THÀNH CÔNG</p>
      <p className="text-sm text-paper/60">Mã đơn hàng của bạn:</p>
      <p className="font-display text-2xl font-bold tracking-widest text-accent">{ok.refCode}</p>
      <p className="text-sm text-paper/60">
        Tổng tiền: <span className="text-paper">{ok.totalVnd.toLocaleString('vi-VN')}₫</span>
        {ok.discountVnd > 0 && <> (đã giảm {ok.discountVnd.toLocaleString('vi-VN')}₫)</>}
      </p>
      <p className="max-w-xs text-xs text-paper/40">Thanh toán khi nhận hàng (COD). Dùng mã trên để tra cứu đơn.</p>
      <a
        href={`/tra-don/${ok.refCode}`}
        className="mt-2 w-full border border-accent bg-transparent py-3 text-center text-sm font-bold tracking-widest text-accent transition-colors hover:bg-accent hover:text-ink"
      >
        THEO DÕI ĐƠN NÀY →
      </a>
      <button onClick={onDone} className="mt-2 w-full bg-paper py-3 text-sm font-bold tracking-widest text-ink transition-colors hover:bg-accent">
        TIẾP TỤC MUA SẮM
      </button>
    </div>
  )

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
      <h3 className="font-display text-xl font-bold text-paper">THANH TOÁN<span className="text-accent">.</span></h3>

      <div>
        <label className={labelCls} htmlFor="ck-name">HỌ VÀ TÊN</label>
        <input id="ck-name" required minLength={2} className={inputCls} value={form.customerName} onChange={set('customerName')} autoComplete="name" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls} htmlFor="ck-phone">SĐT</label>
          <input id="ck-phone" required className={inputCls} value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="09xxxxxxxx" />
        </div>
        <div>
          <label className={labelCls} htmlFor="ck-email">EMAIL</label>
          <input id="ck-email" required type="email" className={inputCls} value={form.email} onChange={set('email')} autoComplete="email" />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor="ck-addr">ĐỊA CHỈ GIAO HÀNG</label>
        <textarea id="ck-addr" required minLength={8} rows={2} className={inputCls} value={form.address} onChange={set('address')} autoComplete="street-address" />
      </div>
      <div>
        <label className={labelCls} htmlFor="ck-coupon">MÃ GIẢM GIÁ (TÙY CHỌN)</label>
        <div className="flex gap-2">
          <input id="ck-coupon" className={inputCls} value={form.couponCode} onChange={set('couponCode')} placeholder="WELCOME10" />
          <button
            type="button"
            onClick={checkCoupon}
            disabled={checking || !form.couponCode.trim()}
            className="shrink-0 border border-accent px-4 font-mono text-xs font-bold text-accent transition-colors hover:bg-accent hover:text-ink disabled:opacity-40"
          >
            {checking ? '…' : 'ÁP DỤNG'}
          </button>
        </div>
        {coupon && (
          <p className={`mt-1.5 font-mono text-xs ${coupon.ok ? 'text-accent' : 'text-paper/50'}`} role="status">
            {coupon.ok ? `✓ ${coupon.msg} → TẠM TÍNH ${vnd(coupon.totalVnd)}` : `✕ ${coupon.msg}`}
          </p>
        )}
      </div>
      <div>
        <label className={labelCls}>PHƯƠNG THỨC</label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'cod', label: 'COD', desc: 'Thanh toán khi nhận hàng' },
            { id: 'vnpay', label: 'VNPay', desc: 'Thẻ / QR / ATM' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPayMethod(m.id)}
              className={`border px-3 py-2.5 text-left transition-colors ${
                payMethod === m.id ? 'border-accent bg-accent/10' : 'border-white/15 bg-ink-deep hover:border-white/30'
              }`}
              aria-pressed={payMethod === m.id}
            >
              <span className="block text-sm font-bold text-paper">{m.label}</span>
              <span className="block text-[10px] text-paper/50">{m.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {err && <p className="text-xs text-accent" role="alert">{err}</p>}

      <div className="mt-auto flex flex-col gap-2">
        {comboDiscountVnd > 0 && (
          <div className="mb-1 flex items-center justify-between font-mono text-xs">
            <span className="tracking-widest text-accent">COMBO GIÀY + PHỤ KIỆN (−10%)</span>
            <span className="font-bold text-accent">−{comboDiscountVnd.toLocaleString('vi-VN')}₫</span>
          </div>
        )}
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm tracking-widest text-paper/70">TỔNG (chưa trừ mã giảm giá)</span>
          <span className="font-display text-xl font-bold text-paper">{totalVnd.toLocaleString('vi-VN')}₫</span>
        </div>
        <button type="submit" disabled={busy} className="w-full bg-accent py-4 font-display text-sm font-bold tracking-widest text-ink transition-opacity hover:opacity-90 disabled:opacity-50">
          {busy ? 'ĐANG XỬ LÝ…' : 'HOÀN TẤT ĐẶT HÀNG'}
        </button>
        <button type="button" onClick={onBack} className="text-xs tracking-widest text-paper/50 transition-colors hover:text-accent">
          ← QUAY LẠI GIỎ
        </button>
      </div>
    </form>
  )
}
