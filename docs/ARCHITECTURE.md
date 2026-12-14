# Architecture — Giant custom-bike storefront

Planning document that adapts [vercel/shop](https://github.com/vercel/shop)'s `AGENTS.md` boundaries to a Giant storefront backed by PostgreSQL instead of Shopify, with Hy4 flash on the simple-feature layer.

## 1. Three owners

vercel/shop declares that every feature belongs to exactly one owner (Shopify / Next.js / Eve). In this project:

| Owner | Responsibility | Where |
| --- | --- | --- |
| **PostgreSQL** | Commerce facts: catalog, prices, currency, availability, customization options, compatibility, custom builds, carts, orders, design tokens | `db/`, `lib/catalog/`, `lib/cart/` |
| **Next.js** | App: routing, Server Components, caching, metadata/SEO, request boundary around handlers, answer-engine surface | `app/`, `components/`, `lib/<domain>/` |
| **Hy4 flash** | Simple, high-frequency assistant features only: size hints, build naming, spec copy, quick finder, short Q&A | `web/hy4-flash.js`, `app/api/hy4-flash/` |

If a change cannot name its owner, or crosses into another owner's territory, redesign it.

### Invariants (mapped from vercel/shop)

1. **Commerce facts come from PG.** Prices, availability, currency, totals and compatibility never originate in the browser bundle. The prototype's `web/catalog.js` is a stand-in for `catalog_configurator` + `product`; the production build replaces it with server reads.
2. **Cart writes go through handlers.** `/api/cart` route handlers own cart mutations; components use forms and optimistic UI. No Server Actions for carts, no public cache of cart state.
3. **PG reads, Next.js caches.** `lib/<domain>/server.ts` wraps uncached `fetch*` operations in cached `get*` functions. Filtered/sorted/search views call `fetch*` directly. Webhooks or a `NOTIFY` channel invalidate cache tags.
4. **Server Components read identity; they never refresh it.** `isCustomerLoggedIn()` for UI, `requireCustomerSession()` for gates.
5. **Server Actions are public endpoints.** Every argument parses through a module-private `zod` `strictObject` before any other work.
6. **HTML from external sources is sanitized** before rendering `body` / `descriptionHtml`.
7. **`components/ui/` takes primitive props only.** Domain wrappers supply labels and data.
8. **Copy is inline and server-first**, with aligned message catalogs for `zh-Hant` / `en-US`.
9. **Locale stays explicit.** `shopConfig.localization` sets country, language and currency formatting; never map locale to currency by guessing.
10. **Every environment variable is declared** in `.env.example` and `turbo.json` `globalEnv`.

## 2. Data flow

```
Browser (web/*.html, prototype)
   │  design tokens ── design-tokens/tokens.css ──► CSS custom properties
   │                                    └── tailwind.theme.css ──► @theme utilities
   │  option selection ──► configurator.js ──► local validation + price/weight
   │  simple features ──► hy4-flash.js ──► same-origin proxy ──► TokenHub (hy4-flash)
   │                                        └─ deterministic local fallback
   ▼
Next.js Route Handlers / Server Components  (production step)
   ▼
PostgreSQL  product · customization_group · customization_option
            option_compatibility · custom_build · custom_build_item
            cart · cart_item · sales_order · sales_order_item · design_token
```

`custom_build.total_price_cents` is a generated column; `custom_build_item` freezes `price_delta_cents` at save time so later catalog price changes never rewrite a saved quote.

## 3. Design token pipeline

```
design-tokens/tokens.json   (DTCG, $description records the observed source)
   ├─► tokens.css           :root primitives + semantic aliases + .context-* overrides
   ├─► tailwind.theme.css   @theme inline → Tailwind CSS 4 utilities
   └─► db/seed.sql          design_token table (server-side theming)
```

Components consume semantic aliases only (`--action-primary`, `--surface-page`, …). No hex literals in component CSS. `.context-primary … .context-quinary` re-map aliases per section, reproducing Giant's `--context-*` groups without dark-mode component variants.

`app/globals.css` in a vercel/shop-style scaffold holds only `@theme` tokens, resets, keyframes and shared utilities — exactly what `tailwind.theme.css` provides.

## 4. Hy4 flash tier

| | Hy4 flash | Flagship |
| --- | --- | --- |
| Use for | deep search, document handling, **simple frontend**, short assistant turns, everyday tasks | long-horizon software engineering, complex refactors |
| Model ID | `hy4-flash` | `hy4` |
| API | OpenAI-compatible `POST /chat/completions` at `https://api.hunyuan.cloud.tencent.com/v1` | same |
| Cost | ¥0.5 / M input, ¥2 / M output, ¥0.02 / M cached | 12–15× higher |
| Context | 1M tokens, max output 64K, >150 tps | — |

Security: the API key is server-side only (`HY4_FLASH_API_KEY`). The browser calls a same-origin proxy; `web/api/hy4-flash.example.mjs` is the zero-dependency prototype version. In production this is a Next.js Route Handler with rate limiting. Put the stable system prompt and build context at the request prefix to hit the cached-input price. Every helper has a deterministic local fallback, so the UI is fully functional with no key and offline.

## 5. Migration path to the production storefront

1. `pnpm create next-app@latest --example https://github.com/vercel/shop` (Next.js 16 App Router, React 19, Tailwind 4, shadcn/ui).
2. Copy `design-tokens/tailwind.theme.css` token layer into `app/globals.css`; delete all hardcoded colors from components.
3. Add `DATABASE_URL`, `HY4_FLASH_API_KEY`, `HY4_FLASH_BASE_URL` to `.env.example` and `turbo.json` `globalEnv`.
4. Apply `db/schema.sql` + `db/seed.sql`; add a typed PG client (`postgres` or `pg`) under `lib/db/`.
5. Replace `web/catalog.js` with `lib/catalog/server.ts` reading `product` and `catalog_configurator`; keep the same domain shapes.
6. Port `configurator.js` validation to a shared `lib/custom-bike/` module so client and handler use one rule set; the handler re-validates on save.
7. Move `hy4-flash.js` calls behind `app/api/hy4-flash/route.ts`; keep `max_tokens` small and rate-limit public traffic.
8. Add answer-engine surface (Markdown representations, `/llms.txt`, Schema.org, sitemap) from the same domain types.

## 6. Localization & currency

The reference catalog uses `en-US` / `USD` because the observed prices come from `giant-bicycles.com/us`. Formatting is centralized in `formatMoney(cents, currency, locale)`:

- `zh-TW` → `NT$` / `TWD`
- `zh-CN` → `¥` / `CNY`
- `en-US` → `$` / `USD`

Currency comes from the locale/shop config and PG `product.currency`, never from the display language alone. `--font-condensed` already includes `Microsoft JhengHei` for Traditional Chinese UI text.

## 7. Verification status

Verified in this prototype: JS syntax (`npm run check`), 11 `node:test` cases (`npm test`), `tokens.json` parses, all local HTML/CSS asset references resolve, token values cross-checked against Giant's production CSS, headless-Chrome DOM/render checks, and PostgreSQL schema + seed applied to `postgres:16-alpine` with the API writing a custom build through the PG backend.

Not yet verified: a live Hy4 flash API call (no key configured), payment/checkout, and the production Next.js 16 migration. See `docs/OPTIMIZATION.md` for the exact verification commands and the remaining list.
