-- =============================================================================
-- Reference seed data for the Giant custom-bike storefront.
-- Prices / colorways / image URLs observed on giant-bicycles.com/us (MY24–MY27).
-- Apply after db/schema.sql:  psql "$DATABASE_URL" -f db/seed.sql
-- =============================================================================

BEGIN;

-- Products --------------------------------------------------------------------
INSERT INTO product (sku, slug, name, name_zh, category, base_price_cents, currency, image_url, colorway, is_customizable) VALUES
  ('GI-MY27-PRP-ADV1',      'propel-advanced-1',        'Propel Advanced 1',          'Propel Advanced 1',        'road',     350000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg', 'Carbon', true),
  ('GI-MY27-PRP-ADVPRO',    'propel-advanced-pro',      'Propel Advanced Pro',        'Propel Advanced Pro',      'road',     530000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/qv9gqryhbmvyoxbi25d6/MY27PropelAdvancedPro-FF_ColorAGlacierTeal2.jpg', 'Glacier Teal', true),
  ('GI-MY26-TCR-SL0',       'tcr-advanced-sl-0',        'TCR Advanced SL 0',          'TCR Advanced SL 0',        'road',     800000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg', 'Mariana Blue', true),
  ('GI-MY27-TCR-ADVPRO',    'tcr-advanced-pro',         'TCR Advanced Pro',           'TCR Advanced Pro',         'road',     420000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/t9saeajikci4kdmx3ggb/MY27TCRAdvancedPro-DA_ColorACryoSilver.jpg', 'Cryo Silver', true),
  ('GI-MY26-RVL-ADV0',      'revolt-advanced-0',        'Revolt Advanced 0',          'Revolt Advanced 0',        'gravel',   320000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/l7fg2syjbzu2yidwpow0/MY26RevoltAdvanced0_ColorASnowDrift2.jpg', 'Snow Drift', true),
  ('GI-MY26-RVL-ADVPRO0',   'revolt-advanced-pro-0',    'Revolt Advanced Pro 0',      'Revolt Advanced Pro 0',    'gravel',   530000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/kairpcniftfft4yaxy4h/MY26RevoltAdvancedPro0_ColorACyberLime.jpg', 'Cyber Lime', true),
  ('GI-MY24-TRC-ADV291',    'trance-advanced-29-1',     'Trance Advanced 29 1',       'Trance Advanced 29 1',     'mountain', 530000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/rneng5tepm5w69ejd34l/MY24TranceAdvanced291_ColorABlueDragonfly.jpg', 'Blue Dragonfly', false),
  ('GI-MY27-TLN-291',       'talon-29-1',               'Talon 29 1',                'Talon 29 1',               'mountain',  78000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/lvrmdnge44jxa8njpuga/MY27Talon291_ColorADustyBlue.jpg', 'Dusty Blue', false),
  ('GI-MY27-FR-AR-ADV2',    'fastroad-ar-advanced-2',   'FastRoad AR Advanced 2',     'FastRoad AR Advanced 2',   'city',     200000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/h00r5f4rerrc2yvpmc0o/MY27FastRoadARAdvanced2_ColorAOceanTwilight.jpg', 'Ocean Twilight', false),
  ('GI-MY26-DFY-E-ELITE',   'defy-advanced-e-elite-ar', 'Defy Advanced E+ Elite AR',  'Defy Advanced E+ Elite AR','ebike',    780000, 'USD', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/ehmrm9zjcw1itkwsarbm/MY26DefyAdvancedEEliteAR_ColorA.jpg', 'Chameleon Noir', false)
ON CONFLICT (sku) DO NOTHING;

-- Option groups ---------------------------------------------------------------
INSERT INTO customization_group (code, label, label_zh, sort_order, is_required, max_selections) VALUES
  ('frame',    'Frame Platform', '車架平台', 1, true,  1),
  ('size',     'Frame Size',     '車架尺寸', 2, true,  1),
  ('color',    'Colorway',       '車色塗裝', 3, true,  1),
  ('groupset', 'Groupset',       '變速系統', 4, true,  1),
  ('wheelset', 'Wheelset',       '輪組',     5, true,  1),
  ('addons',   'Add-ons',        '加購配件', 6, false, 4)
ON CONFLICT (code) DO NOTHING;

-- Frame options (base price + frame weight) -----------------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, price_delta_cents, weight_delta_g, image_url, sort_order, attributes)
SELECT g.id, v.code, v.label, v.label_zh, v.price, v.weight, v.image, v.sort, v.attrs::jsonb
FROM customization_group g
CROSS JOIN (VALUES
  ('propel',  'Propel Advanced',   'Propel 空力車架', 350000,  7900, 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg', 0, '{"tags":["aero","road"]}'),
  ('tcr',     'TCR Advanced',      'TCR 爬坡車架',    380000,  7400, 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg', 1, '{"tags":["race","road"]}'),
  ('revolt',  'Revolt Advanced',   'Revolt 礫石車架',  320000,  8100, 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/l7fg2syjbzu2yidwpow0/MY26RevoltAdvanced0_ColorASnowDrift2.jpg', 2, '{"tags":["gravel"]}'),
  ('defy-e',  'Defy Advanced E+',  'Defy 電輔車架',    620000, 12800, 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/ehmrm9zjcw1itkwsarbm/MY26DefyAdvancedEEliteAR_ColorA.jpg', 3, '{"tags":["ebike","road"],"locks":["color","groupset"]}')
) AS v(code, label, label_zh, price, weight, image, sort, attrs)
WHERE g.code = 'frame'
ON CONFLICT (group_id, code) DO NOTHING;

-- Size options ----------------------------------------------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, weight_delta_g, sort_order, attributes)
SELECT g.id, v.code, v.label, v.label_zh, v.weight, v.sort, jsonb_build_object('heightRangeCm', v.range)
FROM customization_group g
CROSS JOIN (VALUES
  ('xs', 'XS',  'XS · 155–165 cm',  -120, 0, '[155,165]'),
  ('s',  'S',   'S · 160–170 cm',    -60, 1, '[160,170]'),
  ('m',  'M',   'M · 168–178 cm',      0, 2, '[168,178]'),
  ('ml', 'M/L', 'M/L · 175–185 cm',   60, 3, '[175,185]'),
  ('l',  'L',   'L · 182–192 cm',    120, 4, '[182,192]'),
  ('xl', 'XL',  'XL · 190–200 cm',   180, 5, '[190,200]')
) AS v(code, label, label_zh, weight, sort, range)
WHERE g.code = 'size'
ON CONFLICT (group_id, code) DO NOTHING;

-- Colorway options (Tensio / Giant MY24–MY27 swatches) ------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, price_delta_cents, weight_delta_g, swatch_hex, image_url, sort_order)
SELECT g.id, v.code, v.label, v.label_zh, v.price, v.weight, v.swatch, v.image, v.sort
FROM customization_group g
CROSS JOIN (VALUES
  ('carbon',           'Carbon',           '碳纖原色',       0,    0, '#23262b', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg', 0),
  ('glacier-teal',     'Glacier Teal',     '冰川青',      4000,   20, '#2a8a96', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/qv9gqryhbmvyoxbi25d6/MY27PropelAdvancedPro-FF_ColorAGlacierTeal2.jpg', 1),
  ('blue-dragonfly',   'Blue Dragonfly',   '蜻蜓藍',      4000,   20, '#1b3f9c', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/iibwmi8tphyqcpsq0pf7/MY24-Propel-Advanced-SL-FF_Color-B-Blue-Dragonfly.jpg', 2),
  ('mariana-blue',     'Mariana Blue',     '馬里亞納藍',  6000,   20, '#0d4f8b', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg', 3),
  ('supernova-grey',   'Supernova Grey',   '超新星灰',    6000,   30, '#8c8f93', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/r6mp77dp5uotb9rxjyh2/MY27PropelAdvancedPro-DA_ColorASupernovaGrey.jpg', 4),
  ('cyber-lime',       'Cyber Lime',       '電光萊姆',    8000,   30, '#c7f03a', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/kairpcniftfft4yaxy4h/MY26RevoltAdvancedPro0_ColorACyberLime.jpg', 5),
  ('superspeed-teal',  'Superspeed Teal',  '極速青',      8000,   30, '#15b4a8', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/b3ifruzfaylzopej2hhs/MY27RevoltAdvancedSL-FF_ColorASuperspeedTeal.jpg', 6),
  ('pearl-white',      'Pearl White',      '珍珠白',      6000,   30, '#f2f2f0', 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/q1a86rnniv4it1lqgow5/MY27FastRoadAR2_ColorAPearlWhite.jpg', 7)
) AS v(code, label, label_zh, price, weight, swatch, image, sort)
WHERE g.code = 'color'
ON CONFLICT (group_id, code) DO NOTHING;

-- Groupset options ------------------------------------------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, price_delta_cents, weight_delta_g, sort_order)
SELECT g.id, v.*
FROM customization_group g
CROSS JOIN (VALUES
  ('105-di2',      'Shimano 105 Di2',      '105 電子變速',          0,     0, 0),
  ('ultegra-di2',  'Shimano Ultegra Di2',  'Ultegra 電子變速',  60000,  -180, 1),
  ('force-axs',    'SRAM Force AXS',       'Force 無線變速',    75000,  -120, 2),
  ('dura-ace-di2', 'Shimano Dura-Ace Di2', 'Dura-Ace 頂級變速',180000,  -320, 3),
  ('grx-di2',      'Shimano GRX Di2',      'GRX 礫石變速',      45000,    80, 4)
) AS v(code, label, label_zh, price, weight, sort)
WHERE g.code = 'groupset'
ON CONFLICT (group_id, code) DO NOTHING;

-- Wheelset options ------------------------------------------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, price_delta_cents, weight_delta_g, sort_order)
SELECT g.id, v.*
FROM customization_group g
CROSS JOIN (VALUES
  ('slr2-50', 'Giant SLR 2 50',       'SLR 2 碳纖 50mm',      0,     0, 0),
  ('slr1-40', 'Giant SLR 1 40',       'SLR 1 碳纖 40mm',  55000,  -220, 1),
  ('cadex-50','CADEX 50 Ultra',       'CADEX 頂級輪組',  140000,  -340, 2),
  ('xcr-30',  'Giant XCR 30 Gravel',  'XCR 礫石輪組',     30000,    60, 3)
) AS v(code, label, label_zh, price, weight, sort)
WHERE g.code = 'wheelset'
ON CONFLICT (group_id, code) DO NOTHING;

-- Add-on options --------------------------------------------------------------
INSERT INTO customization_option (group_id, code, label, label_zh, price_delta_cents, weight_delta_g, sort_order)
SELECT g.id, v.*
FROM customization_group g
CROSS JOIN (VALUES
  ('bottle-cage', 'Bottle Cage ×2',       '水壺架 ×2',      3500, 120, 0),
  ('computer',    'NeosPro Computer',     'NeosPro 碼表',  12000,  90, 1),
  ('lights',      'Front & Rear Lights',  '前後燈組',       8500, 160, 2),
  ('pedals',      'Giant Road Pedals',    '公路踏板',       9000, 280, 3)
) AS v(code, label, label_zh, price, weight, sort)
WHERE g.code = 'addons'
ON CONFLICT (group_id, code) DO NOTHING;

-- Compatibility allow-lists (mirrors `requires` in web/catalog.js) -------------
INSERT INTO option_compatibility (option_id, compatible_frame_code, rule, reason)
SELECT o.id, v.frame_code, 'requires', v.reason
FROM (VALUES
  ('cyber-lime',      'revolt',  'Cyber Lime 為 Revolt 專屬塗裝'),
  ('superspeed-teal', 'revolt',  'Superspeed Teal 為 Revolt 專屬塗裝'),
  ('dura-ace-di2',    'propel',  'Dura-Ace 僅供公路競賽車架'),
  ('dura-ace-di2',    'tcr',     'Dura-Ace 僅供公路競賽車架'),
  ('grx-di2',         'revolt',  'GRX 為礫石專用變速'),
  ('cadex-50',        'propel',  'CADEX 50 僅供公路車架'),
  ('cadex-50',        'tcr',     'CADEX 50 僅供公路車架'),
  ('xcr-30',          'revolt',  'XCR 30 為礫石輪組')
) AS v(option_code, frame_code, reason)
JOIN customization_option o ON o.code = v.option_code
ON CONFLICT DO NOTHING;

-- Design tokens served from PG (subset of design-tokens/tokens.json) -----------
INSERT INTO design_token (token_set, path, type, value, description) VALUES
  ('giant-storefront', 'color.brand.giant-blue',        'color',      '#06038d', 'Primary brand blue, live theme-color and --context-cta'),
  ('giant-storefront', 'color.brand.giant-blue-hover',  'color',      '#2421b3', 'Primary CTA hover'),
  ('giant-storefront', 'color.brand.electric-blue',     'color',      '#0050fc', 'Accent, ctaVariant, focus outline'),
  ('giant-storefront', 'color.brand.aqua',              'color',      '#00a3e1', 'Tensio flow gradient end'),
  ('giant-storefront', 'color.tensio.lime',             'color',      '#e1ff4b', 'Highlight CTA, always with #202020 text'),
  ('giant-storefront', 'color.feedback.sale',           'color',      '#e31837', 'Sale facet badge'),
  ('giant-storefront', 'color.feedback.alert',          'color',      '#c83317', '--context-alert'),
  ('giant-storefront', 'font.family.display',           'fontFamily', 'Overpass Recut, Overpass, Arial, sans-serif', '--fontFamily-displayRecut'),
  ('giant-storefront', 'font.weight.heavy',             'fontWeight', '800',     '--fontWeight-heavy'),
  ('giant-storefront', 'radius.none',                   'dimension',  '0px',     'Sharp corners for action buttons'),
  ('giant-storefront', 'space.grid',                    'dimension',  '4px',     'Base spacing grid'),
  ('giant-storefront', 'motion.easing.flow',            'cubicBezier','cubic-bezier(0.22, 1, 0.36, 1)', 'Tensio forward-motion deceleration')
ON CONFLICT (token_set, path) DO NOTHING;

COMMIT;
