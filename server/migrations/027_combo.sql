-- 027: combo giày + phụ kiện — phụ kiện (vớ/lót/dây giày) tự −10% khi giỏ có giày.
-- kind mặc định 'shoe' nên dữ liệu cũ không đổi hành vi; discount lưu ở order (order-level,
-- giống coupon) để receipt/tra cứu/admin đọc một chỗ, không sửa unit_price snapshot.
ALTER TABLE products
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'shoe' CHECK (kind IN ('shoe', 'accessory'));
CREATE INDEX IF NOT EXISTS idx_products_kind ON products(kind);

ALTER TABLE orders
  ADD COLUMN combo_discount_vnd INTEGER NOT NULL DEFAULT 0;
