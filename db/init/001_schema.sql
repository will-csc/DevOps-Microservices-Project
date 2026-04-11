CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  status text NOT NULL,
  amount_cents integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory (
  sku text PRIMARY KEY,
  quantity integer NOT NULL CHECK (quantity >= 0)
);

CREATE TABLE IF NOT EXISTS inventory_reservations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_reservations_order_sku
  ON inventory_reservations(order_id, sku);

INSERT INTO inventory (sku, quantity)
VALUES
  ('SKU-RED-TSHIRT', 25),
  ('SKU-BLUE-HOODIE', 12),
  ('SKU-GREEN-CAP', 40)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO orders (id, status, amount_cents, created_at)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'COMPLETED', 1999, '2026-01-10T10:00:00Z'),
  ('22222222-2222-2222-2222-222222222222', 'PAYMENT_AUTHORIZED', 2999, '2026-01-10T11:00:00Z'),
  ('33333333-3333-3333-3333-333333333333', 'FAILED', 1599, '2026-01-10T12:00:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO order_items (id, order_id, sku, quantity)
VALUES
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'SKU-RED-TSHIRT', 1),
  ('aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '22222222-2222-2222-2222-222222222222', 'SKU-BLUE-HOODIE', 2),
  ('aaaaaaa3-aaaa-aaaa-aaaa-aaaaaaaaaaa3', '33333333-3333-3333-3333-333333333333', 'SKU-GREEN-CAP', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO payments (id, order_id, status, created_at)
VALUES
  ('bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '11111111-1111-1111-1111-111111111111', 'AUTHORIZED', '2026-01-10T10:01:00Z'),
  ('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', '22222222-2222-2222-2222-222222222222', 'AUTHORIZED', '2026-01-10T11:01:00Z'),
  ('bbbbbbb3-bbbb-bbbb-bbbb-bbbbbbbbbbb3', '33333333-3333-3333-3333-333333333333', 'DECLINED', '2026-01-10T12:01:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory_reservations (id, order_id, sku, quantity, created_at)
VALUES
  ('ccccccc1-cccc-cccc-cccc-ccccccccccc1', '11111111-1111-1111-1111-111111111111', 'SKU-RED-TSHIRT', 1, '2026-01-10T10:02:00Z'),
  ('ccccccc2-cccc-cccc-cccc-ccccccccccc2', '22222222-2222-2222-2222-222222222222', 'SKU-BLUE-HOODIE', 2, '2026-01-10T11:02:00Z'),
  ('ccccccc3-cccc-cccc-cccc-ccccccccccc3', '33333333-3333-3333-3333-333333333333', 'SKU-GREEN-CAP', 1, '2026-01-10T12:02:00Z')
ON CONFLICT (id) DO NOTHING;
