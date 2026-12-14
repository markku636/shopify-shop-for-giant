# shopify-shop-for-giant

Giant 客製化自行車電商平台規劃原型。以 [vercel/shop](https://github.com/vercel/shop) 的專案邊界為骨架、Giant 官方網站與 Tensio 設計語言為視覺依據，整理出可落地的 **Design Token**，並附上可操作的首頁、客製化組車器、PostgreSQL schema 與 hy4-flash 簡易功能層。

> 這是設計／架構規劃原型，不是 Giant 官方商店。車款圖片與價格取自 giant-bicycles.com 作為參考。

## Quick start

```bash
npm run dev          # http://localhost:3000/
```

零依賴、免安裝（只需要 Node.js ≥ 20）。`npm run dev` 同時提供靜態站台與 `/api/*`；直接開 `design-tokens/showcase.html` 也可以看完整 token 展示頁。

```bash
npm run check        # 檢查所有 JS 語法與 tokens.json
npm test             # 10 個 node:test 案例（定價、相容性、token 一致性）
```

接上 PostgreSQL（選配）：

```bash
cp .env.example .env.local   # 填入 DATABASE_URL / HY4_FLASH_API_KEY
npm install                  # 安裝選配的 pg driver
npm run db:init              # 套用 schema.sql + seed.sql
```

`DATABASE_URL` 未設定時 API 自動走 JSON catalog + in-memory builds，功能不中斷。

其他入口：

| 頁面 | 說明 |
| --- | --- |
| `/` | 首頁：Hero、六大車系、車款列表、客製化入口 |
| `/customize.html` | 客製化組車器：6 組選項、相容性檢查、即時報價與重量 |
| `/design-tokens/showcase.html` | Design Token 視覺展示（色票、字級、間距、圓角、Context、元件） |
| `/design-tokens/DESIGN_TOKENS.md` | Token 完整文件與來源考證 |

## Design tokens（本次主要產出）

三層結構，與 vercel/shop 的 Tailwind CSS 4 `@theme` 慣例對齊：

```
design-tokens/tokens.json        DTCG 來源（含 $description 出處）
        ├── tokens.css           :root CSS 變數 + 5 組 .context-* 語意覆寫 + reset
        └── tailwind.theme.css   @theme inline → Tailwind 4 utilities
```

**核心品牌色（實測自 Giant 正式站台）**

| 角色 | 值 | 來源 |
| --- | --- | --- |
| Giant Blue（主 CTA） | `#06038d` | `<meta name=theme-color>`、`--context-cta`、`--context-brandGiant-color` |
| Hover | `#2421b3` | `.btn-primary:hover` |
| Electric Blue（accent/focus） | `#0050fc` | `--context-ctaVariant`、`--context-focusOutline-color` |
| Tensio Lime（highlight） | `#e1ff4b` | `.content-wrapper-yellow`、DCF CTA；文字固定 `#202020` |
| Sale / Alert | `#e31837` / `#c83317` | sale facet / `--context-alert` |

字型：Overpass / Overpass Recut（display & action）、Manrope / Open Sans（body）、Roboto Condensed（導覽，含 `Microsoft JhengHei` 中文 fallback）、Ingram Mono（SKU）。
權重 400/600/700/800；4px 間距格線；Tensio 偏好銳角（按鈕 `border-radius:0`）；`--ease-flow: cubic-bezier(.22,1,.36,1)` 表達「Don／動勢」。

完整色階、六組分類漸層、Context 對照表與使用規則見 [DESIGN_TOKENS.md](design-tokens/DESIGN_TOKENS.md)。

## 客製化自行車功能

`web/customize.html` + `web/configurator.js`：

1. 車架平台（Propel / TCR / Revolt / Defy E+）
2. 車架尺寸（XS–XL）
3. 塗裝色票（Carbon、Glacier Teal、Cyber Lime…對應 `--swatch-*` token）
4. 變速系統（105 Di2 → Dura-Ace Di2 / GRX）
5. 輪組（SLR 2 / SLR 1 / CADEX 50 / XCR 30）
6. 加購配件（水壺架、碼表、燈組、踏板）

即時運算總價與預估成車重量、相容性封鎖（如 Cyber Lime 僅限 Revolt、Dura-Ace 僅限公路車架）、專屬組車代碼（`GB-…`）、儲存組車（含載入／`?build=` 分享網址）與加入購物車抽屜。對應 PostgreSQL 的 `customization_group / customization_option / option_compatibility / custom_build`。

搜尋改為可鍵盤操作的浮層（`Esc`/`↑↓`/`Enter`），取代原本的 `window.prompt`；所有選項與色票具備 `aria-pressed`／`aria-label`。

## API（v0.2.0）

`server/api.mjs` 為同源零框架 API，`web/api-client.js` 有完整的離線 fallback：

| Endpoint | 說明 |
| --- | --- |
| `GET /api/health` | 資料來源（`postgresql` / `json-fallback`）與模型 |
| `GET /api/products` · `/api/configurator` · `/api/tokens` | 車款、選項群組（含相容 allow-list）、design token |
| `GET/POST /api/builds` | 組車列表／儲存；**伺服器端重新驗證相容性**後寫入 PG |
| `POST /api/cart/summary` | 由後端計算購物車總額 |
| `POST /api/hy4-flash` | 同源 proxy，金鑰只在伺服器端 |

`web/logic.js` 是瀏覽器與 API 共用的規則模組（定價、相容性、鎖定、組車代碼），避免前後端規則漂移。

## PostgreSQL

```bash
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql
```

- 金額一律 `integer` 分 + ISO 幣別，不使用浮點數
- `custom_build.total_price_cents` 為 generated column；`custom_build_item` 快照選項價格
- `catalog_configurator` view 一次給出群組／選項／allow-list，供組車器渲染
- `design_token` 表讓 token 可由 PG 供應（與 `tokens.json` 對齊）
- 相容性規則：`requires` 為車架 allow-list（任一符合），`excludes` 為拒絕清單

## hy4 flash（簡易功能）

簡易、高頻的互動交給 `hy4-flash`（騰訊混元 Hy4 flash，2026-11-16 發布，日常任務成本約為 Hy4 的 1/20）：

- 尺寸建議、組車命名、選項規格文案、快速找車、Ride-match 問答
- `web/hy4-flash.js`：OpenAI-compatible Chat Completions（`model: "hy4-flash"`，`https://api.hunyuan.cloud.tencent.com/v1`），**每項功能都有確定性本地 fallback**，沒有金鑰也能完整離線操作
- `web/api/hy4-flash.example.mjs`：零依賴的 same-origin proxy，金鑰只存在伺服器端（`HY4_FLASH_API_KEY`）
- 正式站台改為 Next.js Route Handler，並在 `.env.example` / `turbo.json globalEnv` 宣告環境變數

```bash
HY4_FLASH_API_KEY=sk-... npm run hy4-flash-proxy
# 然後在頁面設定 window.HY4_FLASH_ENDPOINT = 'http://localhost:8787/api/hy4-flash'
```

長程軟體工程、複雜重構仍建議使用旗艦模型；這裡只把「簡單功能」放在 flash 層。

## 目錄

```
design-tokens/   tokens.json · tokens.css · tailwind.theme.css · showcase.html · DESIGN_TOKENS.md
web/             index.html · customize.html · styles.css · catalog.js · logic.js · app.js
                 configurator.js · hy4-flash.js · api-client.js · cart.js · serve.mjs
server/          api.mjs · store.mjs · db.mjs · catalog-store.mjs
db/              schema.sql · seed.sql
test/            logic.test.js · browser-interaction.html
docs/            ARCHITECTURE.md · OPTIMIZATION.md
```

## 參考

- [vercel/shop](https://github.com/vercel/shop) — Next.js 16 / React 19 / Tailwind 4 / shadcn/ui、`AGENTS.md` 三權責邊界
- [Giant Bicycles 官方站](https://www.giant-bicycles.com/us) — theme-color、`@font-face`、正式 CSS bundle
- [Giant Tensio Design Language](https://www.giant-bicycles.com/global/tensio) — E（流動）/ Don（動勢）
- [Lippincott × Giant](https://www.lippincott.com/work/giant/) — 品牌重塑與 "Ride Unleashed"
- [Hy4 flash 接入說明](https://cloud.tencent.com/developer/article/2787397)
