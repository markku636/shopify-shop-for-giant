# Optimization round — 2026-12-14 (v0.2.0)

From static planning prototype to a wired implementation. Everything still runs with zero install (`npm run dev`); PostgreSQL and Hy4 flash are optional, progressive enhancements.

## What changed

### 1. Real API server + PG boundary

| File | Role |
| --- | --- |
| `server/api.mjs` | Same-origin HTTP API, zero framework |
| `server/store.mjs` | Normalized data access: PG or JSON/in-memory fallback |
| `server/db.mjs` | Optional `pg` pool via dynamic import, `select 1` health check |
| `server/catalog-store.mjs` | Evaluates `web/catalog.js` in a VM sandbox so the fallback never drifts from the browser catalog |
| `web/api-client.js` | Browser client with 4s timeout + offline fallback on every call |

Endpoints: `GET /api/health`, `/api/products`, `/api/configurator`, `/api/tokens`, `/api/builds`; `POST /api/builds`, `/api/cart/summary`, `/api/hy4-flash`.

`GET /api/configurator` reads the `catalog_configurator` view when PG is attached, otherwise `tokens.json` / catalog.js. `POST /api/builds` **re-validates** compatibility on the server and writes `custom_build` + `custom_build_item` in one transaction; without PG it stores in memory. `GET /api/tokens` serves the `design_token` table or the flattened DTCG JSON — both produce the same `{path, type, value, description}` shape.

`web/serve.mjs` now routes `/api/*` before static files, so `npm run dev` covers both.

### 2. Shared logic (single source of truth for rules)

`web/logic.js` is a UMD-style module usable in the browser (`window.GiantLogic`) and Node (`require`). `configurator.js` and `server/api.mjs` now call the **same** `validateBuild` / `compute` / `sanitize` / `buildCode`. A bug found during this refactor (`[]` being truthy in `optionAvailable`) was fixed and covered by a test.

### 3. UX, accessibility, performance

- Replaced `window.prompt` search with an accessible overlay: `role="dialog"`, `role="listbox"`, arrow-key/Enter/Esc handling, focus restore, hy4-flash recommendation line.
- Added a shared cart drawer (`web/cart.js`): real line items, quantity controls, server-verified totals via `/api/cart/summary`, `aria-live`, focus management, Escape/backdrop close. Old single-number `localStorage` cart is gone.
- Configurator: `aria-pressed` on every option/swatch, `aria-label` on swatches, grouped roles, saved-build list with load, shareable `?build=<code>` URL, save routed through `/api/builds` with local fallback.
- Image stability: explicit `width`/`height`, lazy loading on cards/results, `fetchpriority="high"` on hero; `prefers-reduced-motion` already handled in `tokens.css`.
- `aria-pressed` on category filters, `role="status"` on toasts.

### 4. Tooling

- `npm test` → 10 `node:test` cases (pricing, compatibility, locked E+ frame, round-trip, token/CSS parity, normalization).
- `npm run check` now covers all browser + server scripts.
- `.env.example`, `npm run db:init`, `pg` as an `optionalDependency` (install only when PG is wanted).

## Verified

- `npm run check` ✓ · `npm test` 10/10 ✓
- All `/api/*` endpoints return 200/201/422/503 as designed
- Server-side compatibility: `groupset:dura-ace-di2` with `frame:revolt` → `422` with a precise reason
- Valid build → `GB-PROPEL-M-CARBON-105-DI2-SLR2-50`, `$3,620`, `7.99 kg`
- Cart summary → `$7,000` for 2 × Propel Advanced 1
- Hy4 flash endpoint without a key → `503` with a clear message; browser falls back to local logic
- All local HTML/CSS/JS references resolve

## Still unverified / next

1. PG DDL execution against a live instance (`npm run db:init`) — no local PG in this workspace.
2. Real Hy4 flash call with `HY4_FLASH_API_KEY`.
3. Browser-rendered layout / interaction in a headless browser.
4. Production migration: Next.js 16 Route Handlers, cache tags, zod argument parsing, answer-engine surface (see `docs/ARCHITECTURE.md`).
5. Checkout/payment, customer accounts, inventory, i18n catalogs.
