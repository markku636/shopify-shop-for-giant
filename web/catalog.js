/* Giant storefront prototype — catalog + configurator data.
   Prices and image URLs are reference values observed on giant-bicycles.com/us.
   In the production build these come from PostgreSQL (db/schema.sql, db/seed.sql)
   through the catalog domain, never from a client bundle. */

const IMG = 'https://images2.giant-bicycles.com/b_white%2Cc_pad%2Cq_80%2Cw_400/';

const CATALOG = {
  currency: 'USD',
  locale: 'en-US',
  categories: [
    { code: 'road', label: 'Road Bikes', zh: '公路車', gradient: 'var(--gradient-category-road)' },
    { code: 'mountain', label: 'Mountain Bikes', zh: '登山車', gradient: 'var(--gradient-category-mountain)' },
    { code: 'gravel', label: 'Cross & Gravel', zh: '礫石車', gradient: 'var(--gradient-category-cross-gravel)' },
    { code: 'city', label: 'Fitness & City', zh: '城市車', gradient: 'var(--gradient-category-city-fitness)' },
    { code: 'ebike', label: 'E-Bikes', zh: '電輔車', gradient: 'var(--gradient-category-e-bikes)' },
    { code: 'kids', label: 'Kids Bikes', zh: '童車', gradient: 'var(--gradient-category-kids)' }
  ],
  bikes: [
    { id: 'propel-advanced-1', sku: 'GI-MY27-PRP-ADV1', name: 'Propel Advanced 1', category: 'road', priceCents: 350000, badge: 'MY27', image: IMG + 'gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg', color: 'Carbon', customizable: true },
    { id: 'propel-advanced-pro', sku: 'GI-MY27-PRP-ADVPRO', name: 'Propel Advanced Pro', category: 'road', priceCents: 530000, badge: 'Aero', image: IMG + 'qv9gqryhbmvyoxbi25d6/MY27PropelAdvancedPro-FF_ColorAGlacierTeal2.jpg', color: 'Glacier Teal', customizable: true },
    { id: 'tcr-advanced-sl-0', sku: 'GI-MY26-TCR-SL0', name: 'TCR Advanced SL 0', category: 'road', priceCents: 800000, badge: 'Pro', image: IMG + 'cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg', color: 'Mariana Blue', customizable: true },
    { id: 'tcr-advanced-pro', sku: 'GI-MY27-TCR-ADVPRO', name: 'TCR Advanced Pro', category: 'road', priceCents: 420000, badge: 'MY27', image: IMG + 't9saeajikci4kdmx3ggb/MY27TCRAdvancedPro-DA_ColorACryoSilver.jpg', color: 'Cryo Silver', customizable: true },
    { id: 'revolt-advanced-0', sku: 'GI-MY26-RVL-ADV0', name: 'Revolt Advanced 0', category: 'gravel', priceCents: 320000, badge: 'Gravel', image: IMG + 'l7fg2syjbzu2yidwpow0/MY26RevoltAdvanced0_ColorASnowDrift2.jpg', color: 'Snow Drift', customizable: true },
    { id: 'revolt-advanced-pro-0', sku: 'GI-MY26-RVL-ADVPRO0', name: 'Revolt Advanced Pro 0', category: 'gravel', priceCents: 530000, badge: 'Cyber Lime', image: IMG + 'kairpcniftfft4yaxy4h/MY26RevoltAdvancedPro0_ColorACyberLime.jpg', color: 'Cyber Lime', customizable: true },
    { id: 'trance-advanced-29-1', sku: 'GI-MY24-TRC-ADV291', name: 'Trance Advanced 29 1', category: 'mountain', priceCents: 530000, badge: 'Trail', image: IMG + 'rneng5tepm5w69ejd34l/MY24TranceAdvanced291_ColorABlueDragonfly.jpg', color: 'Blue Dragonfly', customizable: false },
    { id: 'talon-29-1', sku: 'GI-MY27-TLN-291', name: 'Talon 29 1', category: 'mountain', priceCents: 78000, badge: 'MY27', image: IMG + 'lvrmdnge44jxa8njpuga/MY27Talon291_ColorADustyBlue.jpg', color: 'Dusty Blue', customizable: false },
    { id: 'fastroad-ar-advanced-2', sku: 'GI-MY27-FR-AR-ADV2', name: 'FastRoad AR Advanced 2', category: 'city', priceCents: 200000, badge: 'City', image: IMG + 'h00r5f4rerrc2yvpmc0o/MY27FastRoadARAdvanced2_ColorAOceanTwilight.jpg', color: 'Ocean Twilight', customizable: false },
    { id: 'defy-advanced-e-elite-ar', sku: 'GI-MY26-DFY-E-ELITE', name: 'Defy Advanced E+ Elite AR', category: 'ebike', priceCents: 780000, badge: 'E+', image: IMG + 'ehmrm9zjcw1itkwsarbm/MY26DefyAdvancedEEliteAR_ColorA.jpg', color: 'Chameleon Noir', customizable: false }
  ],

  /* Configurator option groups mirror customization_group / customization_option. */
  groups: [
    {
      code: 'frame', label: 'Frame Platform', zh: '車架平台', required: true, multiple: false,
      options: [
        { code: 'propel', label: 'Propel Advanced', zh: 'Propel 空力車架', priceCents: 350000, weightG: 7900, image: IMG + 'gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg', tags: ['aero', 'road'] },
        { code: 'tcr', label: 'TCR Advanced', zh: 'TCR 爬坡車架', priceCents: 380000, weightG: 7400, image: IMG + 'cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg', tags: ['race', 'road'] },
        { code: 'revolt', label: 'Revolt Advanced', zh: 'Revolt 礫石車架', priceCents: 320000, weightG: 8100, image: IMG + 'l7fg2syjbzu2yidwpow0/MY26RevoltAdvanced0_ColorASnowDrift2.jpg', tags: ['gravel'] },
        { code: 'defy-e', label: 'Defy Advanced E+', zh: 'Defy 電輔車架', priceCents: 620000, weightG: 12800, image: IMG + 'ehmrm9zjcw1itkwsarbm/MY26DefyAdvancedEEliteAR_ColorA.jpg', tags: ['ebike', 'road'] }
      ]
    },
    {
      code: 'size', label: 'Frame Size', zh: '車架尺寸', required: true, multiple: false,
      options: [
        { code: 'xs', label: 'XS', zh: 'XS · 155–165 cm', priceCents: 0, weightG: -120 },
        { code: 's', label: 'S', zh: 'S · 160–170 cm', priceCents: 0, weightG: -60 },
        { code: 'm', label: 'M', zh: 'M · 168–178 cm', priceCents: 0, weightG: 0 },
        { code: 'ml', label: 'M/L', zh: 'M/L · 175–185 cm', priceCents: 0, weightG: 60 },
        { code: 'l', label: 'L', zh: 'L · 182–192 cm', priceCents: 0, weightG: 120 },
        { code: 'xl', label: 'XL', zh: 'XL · 190–200 cm', priceCents: 0, weightG: 180 }
      ]
    },
    {
      code: 'color', label: 'Colorway', zh: '車色塗裝', required: true, multiple: false,
      options: [
        { code: 'carbon', label: 'Carbon', zh: '碳纖原色', priceCents: 0, weightG: 0, swatch: 'var(--swatch-carbon)', hex: '#23262b', image: IMG + 'gnfkbuoldekzx6mzwsvw/MY27PropelAdvanced1_ColorACarbon.jpg' },
        { code: 'glacier-teal', label: 'Glacier Teal', zh: '冰川青', priceCents: 4000, weightG: 20, swatch: 'var(--swatch-glacier-teal)', hex: '#2a8a96', image: IMG + 'qv9gqryhbmvyoxbi25d6/MY27PropelAdvancedPro-FF_ColorAGlacierTeal2.jpg' },
        { code: 'blue-dragonfly', label: 'Blue Dragonfly', zh: '蜻蜓藍', priceCents: 4000, weightG: 20, swatch: 'var(--swatch-blue-dragonfly)', hex: '#1b3f9c', image: IMG + 'iibwmi8tphyqcpsq0pf7/MY24-Propel-Advanced-SL-FF_Color-B-Blue-Dragonfly.jpg' },
        { code: 'mariana-blue', label: 'Mariana Blue', zh: '馬里亞納藍', priceCents: 6000, weightG: 20, swatch: 'var(--swatch-mariana-blue)', hex: '#0d4f8b', image: IMG + 'cjxkfwkc9fkl3obuoyi4/MY26TCRAdvancedSL0-DA_ColorAMarianaBlue.jpg' },
        { code: 'supernova-grey', label: 'Supernova Grey', zh: '超新星灰', priceCents: 6000, weightG: 30, swatch: 'var(--swatch-supernova-grey)', hex: '#8c8f93', image: IMG + 'r6mp77dp5uotb9rxjyh2/MY27PropelAdvancedPro-DA_ColorASupernovaGrey.jpg' },
        { code: 'cyber-lime', label: 'Cyber Lime', zh: '電光萊姆', priceCents: 8000, weightG: 30, swatch: 'var(--swatch-cyber-lime)', hex: '#c7f03a', image: IMG + 'kairpcniftfft4yaxy4h/MY26RevoltAdvancedPro0_ColorACyberLime.jpg', requires: ['revolt'] },
        { code: 'superspeed-teal', label: 'Superspeed Teal', zh: '極速青', priceCents: 8000, weightG: 30, swatch: 'var(--swatch-superspeed-teal)', hex: '#15b4a8', image: IMG + 'b3ifruzfaylzopej2hhs/MY27RevoltAdvancedSL-FF_ColorASuperspeedTeal.jpg', requires: ['revolt'] },
        { code: 'pearl-white', label: 'Pearl White', zh: '珍珠白', priceCents: 6000, weightG: 30, swatch: 'var(--swatch-pearl-white)', hex: '#f2f2f0', image: IMG + 'q1a86rnniv4it1lqgow5/MY27FastRoadAR2_ColorAPearlWhite.jpg' }
      ]
    },
    {
      code: 'groupset', label: 'Groupset', zh: '變速系統', required: true, multiple: false,
      options: [
        { code: '105-di2', label: 'Shimano 105 Di2', zh: '105 電子變速', priceCents: 0, weightG: 0 },
        { code: 'ultegra-di2', label: 'Shimano Ultegra Di2', zh: 'Ultegra 電子變速', priceCents: 60000, weightG: -180 },
        { code: 'force-axs', label: 'SRAM Force AXS', zh: 'Force 無線變速', priceCents: 75000, weightG: -120 },
        { code: 'dura-ace-di2', label: 'Shimano Dura-Ace Di2', zh: 'Dura-Ace 頂級變速', priceCents: 180000, weightG: -320, requires: ['propel', 'tcr'] },
        { code: 'grx-di2', label: 'Shimano GRX Di2', zh: 'GRX 礫石變速', priceCents: 45000, weightG: 80, requires: ['revolt'] }
      ]
    },
    {
      code: 'wheelset', label: 'Wheelset', zh: '輪組', required: true, multiple: false,
      options: [
        { code: 'slr2-50', label: 'Giant SLR 2 50', zh: 'SLR 2 碳纖 50mm', priceCents: 0, weightG: 0 },
        { code: 'slr1-40', label: 'Giant SLR 1 40', zh: 'SLR 1 碳纖 40mm', priceCents: 55000, weightG: -220 },
        { code: 'cadex-50', label: 'CADEX 50 Ultra', zh: 'CADEX 頂級輪組', priceCents: 140000, weightG: -340, requires: ['propel', 'tcr'] },
        { code: 'xcr-30', label: 'Giant XCR 30 Gravel', zh: 'XCR 礫石輪組', priceCents: 30000, weightG: 60, requires: ['revolt'] }
      ]
    },
    {
      code: 'addons', label: 'Add-ons', zh: '加購配件', required: false, multiple: true,
      options: [
        { code: 'bottle-cage', label: 'Bottle Cage ×2', zh: '水壺架 ×2', priceCents: 3500, weightG: 120 },
        { code: 'computer', label: 'NeosPro Computer', zh: 'NeosPro 碼表', priceCents: 12000, weightG: 90 },
        { code: 'lights', label: 'Front & Rear Lights', zh: '前後燈組', priceCents: 8500, weightG: 160 },
        { code: 'pedals', label: 'Giant Road Pedals', zh: '公路踏板', priceCents: 9000, weightG: 280 }
      ]
    }
  ],

  /* Compatibility rules mirror option_compatibility in PostgreSQL. */
  rules: [
    { when: 'frame:defy-e', rejectGroups: ['color', 'groupset'], reason: 'E+ frames ship with a fixed paint and drive system.' }
  ]
};

function formatMoney(cents, currency = CATALOG.currency, locale = CATALOG.locale) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100);
}

window.GIANT_CATALOG = CATALOG;
window.formatMoney = formatMoney;
