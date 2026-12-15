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

## PG round (11:42–11:46)

Validated against a temporary `postgres:16-alpine` container on port 55432 (Docker available in this workspace):

```
docker run -d --name giant-pg-verify -e POSTGRES_PASSWORD=verify \
  -e POSTGRES_DB=giant_shop -p 55432:5432 postgres:16-alpine
docker exec -i giant-pg-verify psql -U postgres -d giant_shop -f - < db/schema.sql
docker exec -i giant-pg-verify psql -U postgres -d giant_shop -f - < db/seed.sql
```

Schema + seed applied cleanly: 10 products, 6 groups, 31 options, 8 compatibility rules, 12 design tokens, 31 `catalog_configurator` rows.

**Bug found and fixed:** `server/store.mjs` ordered the view by `sort_order`, but the view exposes `group_sort_order` / `option_sort_order`. PG mode returned `{"error":"column \"sort_order\" does not exist"}`. Added `o.sort_order AS option_sort_order` to the view and changed the query; a static consistency test now guards it.

PG-backed API verified end-to-end: `/api/health` → `postgresql`; `/api/products`, `/api/configurator`, `/api/tokens` return PG data; a TCR build with Ultegra Di2 + CADEX 50 + 2 add-ons was written as `GB-TCR-M-BLUE-DRAGONFLY-ULTEGRA-DI2-CADEX-50` → `$5,960`, `7.18 kg`, with 6 `custom_build_item` rows; an incompatible Dura-Ace/Revolt payload was rejected with `422`. Headless Chrome against the PG server shows `option source: postgresql`, 6 groups and 8 swatches.

## Browser interaction check

`test/browser-interaction.html` is a permanent harness: it embeds the storefront in an iframe and clicks add-to-cart, opens/closes the drawer, types in the search overlay and presses Escape. Run it in headless Chrome while `npm run dev` is up:

```
chrome --headless=new --disable-gpu --no-sandbox --virtual-time-budget=12000 \
  --dump-dom http://localhost:3000/test/browser-interaction.html
```

Latest result: cart badge `1`, drawer opens and closes, search finds 2 results for `gravel` (first: Revolt Advanced 0), Escape closes the overlay.

## Cart summary hardening (2026-12-15)

Found a real bug while re-verifying `POST /api/cart/summary`: a negative or non-numeric `quantity` produced a negative or `null` total (`quantity:-2` → `-700000`, `quantity:"abc"` → `null`). `summarizeCart` now normalizes quantities to integers 1–999, requires non-negative safe-integer prices, marks invalid lines with `errors`, and excludes them from the total. Added `test/cart-summary.test.js` (7 cases). Re-verified: check ✓, tests 18/18 ✓, all API endpoints 200, headless browser harness ✓, valid cart total still `$7,000` for 2 × Propel Advanced 1.

## Still unverified / next

1. Real Hy4 flash call with `HY4_FLASH_API_KEY` (no key in this environment; `POST /api/hy4-flash` correctly returns 503).
2. Checkout/payment, customer accounts, inventory, i18n catalogs.
3. Production migration: Next.js 16 Route Handlers, cache tags, zod argument parsing, answer-engine surface (see `docs/ARCHITECTURE.md`).
4. PostgreSQL `db:init` re-run: no `DATABASE_URL` or `psql` in this environment (previous PG round already verified schema/seed via Docker). Stop the temporary PG container (`docker rm -f giant-pg-verify`) if one is started again.
