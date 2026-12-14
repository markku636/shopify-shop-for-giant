-- =============================================================================
-- Giant custom-bike storefront — PostgreSQL schema (PG 14+)
--
-- Boundary (inspired by vercel/shop AGENTS.md):
--   PG owns commerce facts  -> catalog, customization options, builds, carts,
--                              orders, prices, availability, design tokens.
--   Next.js owns the app    -> routing, Server Components, caching, SEO,
--                              the request boundary around API handlers.
--   hy4-flash owns simple AI-> short, high-frequency assistant features only.
--
-- Money is stored as integer cents + ISO currency code, never floating point.
-- Apply: psql "$DATABASE_URL" -f db/schema.sql
--        psql "$DATABASE_URL" -f db/seed.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE product_category AS ENUM ('road', 'mountain', 'gravel', 'city', 'ebike', 'kids', 'gear');
CREATE TYPE build_status AS ENUM ('draft', 'valid', 'invalid', 'saved', 'ordered');
CREATE TYPE order_status AS ENUM ('pending', 'paid', 'shipped', 'delivered', 'cancelled');

-- Shared updated_at trigger ---------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Catalog --------------------------------------------------------------------
CREATE TABLE product (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku               text NOT NULL UNIQUE,
  slug              text NOT NULL UNIQUE,
  name              text NOT NULL,
  name_zh           text,
  category          product_category NOT NULL,
  base_price_cents  integer NOT NULL CHECK (base_price_cents >= 0),
  currency          char(3) NOT NULL DEFAULT 'USD',
  image_url         text,
  colorway          text,
  weight_g          integer CHECK (weight_g IS NULL OR weight_g >= 0),
  is_customizable   boolean NOT NULL DEFAULT false,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_category_active_idx ON product (category) WHERE is_active;
CREATE TRIGGER product_set_updated_at BEFORE UPDATE ON product
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE product_image (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES product (id) ON DELETE CASCADE,
  url         text NOT NULL,
  alt_text    text,
  sort_order  integer NOT NULL DEFAULT 0,
  UNIQUE (product_id, url)
);

-- Customization domain --------------------------------------------------------
CREATE TABLE customization_group (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code           text NOT NULL UNIQUE,
  label          text NOT NULL,
  label_zh       text,
  sort_order     integer NOT NULL DEFAULT 0,
  is_required    boolean NOT NULL DEFAULT true,
  max_selections integer NOT NULL DEFAULT 1 CHECK (max_selections > 0)
);

CREATE TABLE customization_option (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id          uuid NOT NULL REFERENCES customization_group (id) ON DELETE CASCADE,
  code              text NOT NULL,
  label             text NOT NULL,
  label_zh          text,
  price_delta_cents integer NOT NULL DEFAULT 0,
  weight_delta_g    integer NOT NULL DEFAULT 0,
  swatch_hex        char(7) CHECK (swatch_hex IS NULL OR swatch_hex ~ '^#[0-9A-Fa-f]{6}$'),
  image_url         text,
  attributes        jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active         boolean NOT NULL DEFAULT true,
  sort_order        integer NOT NULL DEFAULT 0,
  UNIQUE (group_id, code)
);
CREATE INDEX customization_option_group_idx ON customization_group (sort_order);
CREATE INDEX customization_option_active_idx ON customization_option (group_id, sort_order) WHERE is_active;
CREATE INDEX customization_option_attrs_idx ON customization_option USING gin (attributes);

-- Compatibility rules.
--   rule = 'requires': all rows for one option form an allow-list of frame
--                      codes (ANY match). Empty allow-list = unrestricted.
--   rule = 'excludes': any listed frame code is forbidden.
-- compatible_frame_code references customization_option.code in group 'frame'.
CREATE TABLE option_compatibility (
  option_id             uuid NOT NULL REFERENCES customization_option (id) ON DELETE CASCADE,
  compatible_frame_code text NOT NULL,
  rule                  text NOT NULL DEFAULT 'requires' CHECK (rule IN ('requires', 'excludes')),
  reason                text,
  PRIMARY KEY (option_id, compatible_frame_code, rule)
);

-- Configurator UI reads this view to render group/option/availability in one go.
CREATE VIEW catalog_configurator AS
SELECT
  g.code                                  AS group_code,
  g.label                                 AS group_label,
  g.label_zh                              AS group_label_zh,
  g.sort_order                            AS group_sort_order,
  o.sort_order                            AS option_sort_order,
  g.is_required,
  g.max_selections,
  o.code                                  AS option_code,
  o.label                                 AS option_label,
  o.label_zh                              AS option_label_zh,
  o.price_delta_cents,
  o.weight_delta_g,
  o.swatch_hex,
  o.image_url,
  COALESCE((
    SELECT jsonb_agg(c.compatible_frame_code ORDER BY c.compatible_frame_code)
    FROM option_compatibility c
    WHERE c.option_id = o.id AND c.rule = 'requires'
  ), '[]'::jsonb)                           AS requires_frames,
  COALESCE((
    SELECT jsonb_agg(c.compatible_frame_code ORDER BY c.compatible_frame_code)
    FROM option_compatibility c
    WHERE c.option_id = o.id AND c.rule = 'excludes'
  ), '[]'::jsonb)                           AS excludes_frames
FROM customization_group g
JOIN customization_option o ON o.group_id = g.id
WHERE o.is_active;

-- Customers, builds, carts, orders --------------------------------------------
CREATE TABLE customer (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL,
  display_name text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customer_email_lower_idx ON customer (lower(email));

CREATE TABLE custom_build (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_code         text NOT NULL UNIQUE,
  product_id         uuid REFERENCES product (id),
  customer_id        uuid REFERENCES customer (id) ON DELETE SET NULL,
  name               text,
  status             build_status NOT NULL DEFAULT 'draft',
  base_price_cents   integer NOT NULL CHECK (base_price_cents >= 0),
  options_price_cents integer NOT NULL DEFAULT 0 CHECK (options_price_cents >= 0),
  total_price_cents  integer GENERATED ALWAYS AS (base_price_cents + options_price_cents) STORED,
  currency           char(3) NOT NULL DEFAULT 'USD',
  weight_g           integer,
  notes              text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX custom_build_customer_idx ON custom_build (customer_id, created_at DESC);
CREATE INDEX custom_build_status_idx ON custom_build (status);
CREATE TRIGGER custom_build_set_updated_at BEFORE UPDATE ON custom_build
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Snapshot of chosen options: prices are frozen at the time the build is saved.
CREATE TABLE custom_build_item (
  build_id          uuid NOT NULL REFERENCES custom_build (id) ON DELETE CASCADE,
  option_id         uuid NOT NULL REFERENCES customization_option (id),
  price_delta_cents integer NOT NULL,
  weight_delta_g    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (build_id, option_id)
);

CREATE VIEW custom_build_summary AS
SELECT
  b.id,
  b.build_code,
  b.name,
  b.status,
  b.currency,
  b.total_price_cents,
  b.weight_g,
  count(i.option_id)                        AS option_count,
  COALESCE(sum(i.price_delta_cents), 0)    AS item_price_cents,
  b.created_at,
  b.updated_at
FROM custom_build b
LEFT JOIN custom_build_item i ON i.build_id = b.id
GROUP BY b.id;

CREATE TABLE cart (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customer (id) ON DELETE SET NULL,
  session_id  text,
  currency    char(3) NOT NULL DEFAULT 'USD',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (customer_id IS NOT NULL OR session_id IS NOT NULL)
);
CREATE INDEX cart_session_idx ON cart (session_id);
CREATE TRIGGER cart_set_updated_at BEFORE UPDATE ON cart
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE cart_item (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id          uuid NOT NULL REFERENCES cart (id) ON DELETE CASCADE,
  product_id       uuid REFERENCES product (id),
  custom_build_id  uuid REFERENCES custom_build (id),
  quantity         integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  added_at         timestamptz NOT NULL DEFAULT now(),
  CHECK ((product_id IS NOT NULL)::int + (custom_build_id IS NOT NULL)::int = 1)
);
CREATE INDEX cart_item_cart_idx ON cart_item (cart_id);

CREATE TABLE sales_order (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    text NOT NULL UNIQUE,
  customer_id     uuid REFERENCES customer (id) ON DELETE SET NULL,
  status          order_status NOT NULL DEFAULT 'pending',
  total_cents     integer NOT NULL CHECK (total_cents >= 0),
  currency        char(3) NOT NULL DEFAULT 'USD',
  placed_at       timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER sales_order_set_updated_at BEFORE UPDATE ON sales_order
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE sales_order_item (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES sales_order (id) ON DELETE CASCADE,
  product_id       uuid REFERENCES product (id),
  custom_build_id  uuid REFERENCES custom_build (id),
  description      text NOT NULL,
  quantity         integer NOT NULL CHECK (quantity > 0),
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0)
);

-- Design tokens served from PG (mirrors design-tokens/tokens.json) ------------
CREATE TABLE design_token (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_set   text NOT NULL DEFAULT 'giant-storefront',
  path        text NOT NULL,
  type        text NOT NULL CHECK (type IN ('color', 'dimension', 'fontFamily', 'fontWeight', 'number', 'gradient', 'duration', 'cubicBezier')),
  value       text NOT NULL,
  description text,
  UNIQUE (token_set, path)
);
CREATE INDEX design_token_path_idx ON design_token (path);
