# Giant Storefront — Design Tokens

> Extracted from Giant's live storefront, organized for a new e-commerce build inspired by [vercel/shop](https://github.com/vercel/shop).
> Version 0.1.0 · 2026-12-14

## 1. Where the values come from

These are **observed values, not guesses**. Sources:

| Source | What was extracted |
| --- | --- |
| `https://www.giant-bicycles.com/us` | `<meta name="theme-color" content="#06038d">`, mask-icon `#5bbad5`, `@font-face` for Overpass / Overpass Bold / OverpassRecut |
| `SharedBundles/css/app.79c8a8fcc760b5e4.css` | `:root` block with `--context-*`, `--fontFamily-*`, `--fontWeight-*`, `--exploreCategory*-gradient*`; button/hover/facet/badge rules; breakpoint + radius frequencies |
| `https://www.giant-bicycles.com/global/tensio` | Tensio design language: **E** (flexibility / flow), **Don** (spirit of motion), crisp metallic colors, vivid masks, dynamic forward lines |
| `https://www.lippincott.com/work/giant/` | Brand refresh rationale: sharp-edged "G", "Ride Unleashed", premium aspiration |
| `https://github.com/vercel/shop` (`AGENTS.md`) | Tailwind CSS 4 `@theme` token layer; `globals.css` holds only tokens/resets/keyframes/utilities |

Key evidence from Giant's own `:root`:

```css
--context-cta:#06038d;  --context-ctaVariant:#0050fc;
--context-accent:#0050fc; --context-focusOutline-color:#0050fc;
--context-alert:#c83317; --context-brandGiant-color:#06038d;
--fontFamily-action:OverPass,sans-serif; --fontWeight-heavy:800;
```

So the **brand blue is `#06038d`**, not the generic "bike blue" `#0050FC`. The latter is the *accent / focus* variant.

## 2. Three-layer architecture

```
tokens.json  (DTCG source of truth, primitives + aliases + provenance)
   ├── tokens.css             :root custom properties + .context-* overrides
   └── tailwind.theme.css     @theme inline bridge → Tailwind CSS 4 utilities
```

1. **Primitives** — raw values (`--color-brand-giant-blue`). Never used directly by components.
2. **Semantic aliases** — `--surface-*`, `--text-*`, `--border-*`, `--action-*`, `--state-*`. This is what components consume.
3. **Contexts** — `.context-primary … .context-quinary` re-map the aliases on a section, mirroring Giant's five `--context-*` groups. A dark hero is just `<section class="context-secondary">`.

Components use scale utilities (`p-4`, `gap-6`), never arbitrary values, following vercel/shop's styling rules.

## 3. Color

### Brand & Tensio

| Token | Value | Role |
| --- | --- | --- |
| `--color-brand-giant-blue` | `#06038d` | Primary CTA, brand surface, facet badges, theme-color |
| `--color-brand-giant-blue-hover` | `#2421b3` | `.btn-primary:hover`, CTA hover |
| `--color-brand-electric-blue` | `#0050fc` | Accent, `--context-ctaVariant`, focus ring, tertiary surface |
| `--color-brand-aqua` | `#00a3e1` | Right end of the Tensio flow gradient |
| `--color-brand-sky` | `#5bbad5` | Pinned-tab / mask icon |
| `--color-brand-footer-navy` | `#0c2340` | Giant footer |
| `--color-tensio-lime` | `#e1ff4b` | Neon highlight CTA; **always** pair with `#202020` text |
| `--gradient-tensio-flow` | `#06038d 25% → #00a3e1` | `.btn-giant-gradient`; expresses "Don" (motion) |

### Feedback & sibling brands

`--color-feedback-sale` `#e31837` (sale facets) · `--color-feedback-alert` `#c83317` (`--context-alert`) · `--color-feedback-alert-on-dark` `#ec6046` · `--color-feedback-success` `#048913` · `--color-feedback-focus` `#0050fc`.
`--color-sibling-liv-purple` `#570054` and `--color-sibling-momentum-red` `#e31837` are for cross-brand navigation only.

### Neutral ramp

`#ffffff` · `#fafafa` · `#f5f5f5` · `#f2f2f5` (tintVariant) · `#dedee0` (tint) · `#bcbcbc` · `#cccccc` · `#aaaaaa` · `#767676` · `#58626e` (contrastVariant / muted text) · `#333333` · `#202020` · `#181616` (dark surface) · `#111111` · `#000000`.

### Category gradients

`road` `#737476→#23262b` · `mountain` `#676057→#271f15` · `cross-gravel` `#7e726b→#463e3a` · `city-fitness` `#747677→#4d5051` · `kids` `#929390→#2d3222` · `e-bikes` `#737373→#3e3e3e`. Use behind white display type on category heroes.

### Contrast rules

- White `#ffffff` on `#06038d` → ~13.6:1 (AAA).
- `#202020` on `#e1ff4b` → ~15:1 (AAA). Never white text on lime.
- `#0050fc` focus ring at 2px, `outline-offset: 2px` — matches Giant's `outline:2px` convention.

## 4. Typography

Giant ships **Overpass** (regular / 800), **Overpass Bold**, and a custom **OverpassRecut** cut. Roboto Condensed is the condensed UI face with `Microsoft JhengHei` CJK fallback; Manrope / Open Sans serve body copy; Ingram Mono is the technical/SKU face.

| Token family | Stack | Use |
| --- | --- | --- |
| `--font-display` | Overpass Recut, Overpass, Arial… | Hero, oversized price, uppercase headlines |
| `--font-headline` / `--font-action` | Overpass, Arial… | Section headings / buttons, labels, facets |
| `--font-body` | Manrope, Open Sans, Arial… | Body, product descriptions |
| `--font-condensed` | Roboto Condensed, Microsoft JhengHei… | Dense nav, spec tables |
| `--font-mono` | Ingram Mono, Courier New… | SKU, build code |

Weights: `400 / 600 / 700 / 800` (Giant's `--fontWeight-*`).
Scale: `10 / 12 / 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48 / 64 / 80 px`. Giant runs a 62.5% root (`1rem = 10px`); the new storefront normalizes to a 16px root, so the px scale is explicit.
Tracking: `-0.03em` display, `0.1em` uppercase facet/eyebrow (from `span.facet`), `0.05em` wide.
Line heights: `1.05 / 1.15 / 1.35 / 1.6`.

> Font files are **not** redistributed here. Load Overpass / Overpass Recut from Giant's CDN, or use Google Fonts `Overpass` + `Manrope` as the open fallback. See `web/index.html`.

## 5. Layout, radius, motion

- **Spacing**: 4px base (`4/8/12/16/20/24/32/40/48/64/80/96/128`), plus `--space-gutter: 15px` from `.container`. Tailwind `--spacing: 4px`.
- **Containers**: `750 / 970 / 1170 px` (Giant's Bootstrap breakpoints) and `1440px` for the new shell.
- **Breakpoints**: `400 / 560 / 768 / 992 / 1200 / 1440`.
- **Controls**: min touch target `44px`; facet badge height `24px`.
- **Radius**: Tensio favors **sharp edges** — `.btn-primary` is `border-radius:0`. `4px` is the most common value overall (51 occurrences in Giant's CSS), `2/3/5/8px` appear for small elements, `999px` for pills, `50%` for swatches.
- **Shadows**: `sm / card / raised / focus` — the raised shadow is tinted with brand blue `rgba(6,3,141,.12)`.
- **Motion** (Tensio E/Don): `120 / 200 / 320 / 600 / 900 ms`; `--ease-flow: cubic-bezier(.22,1,.36,1)` for forward-motion deceleration; `600ms` scroll reveal corresponds to Giant's AOS usage. `prefers-reduced-motion` is honored in `tokens.css`.
- **Layers**: `base 0 / sticky 100 / nav 200 / drawer 300 / modal 400 / toast 500`.

## 6. Context tokens (semantic re-mapping)

| Class | Surface | Text | CTA | Error |
| --- | --- | --- | --- | --- |
| `.context-primary` | `#fff` | `#000` | `#06038d` | `#c83317` |
| `.context-secondary` | `#181616` | `#fff` | `#fff` (#06038d label) | `#ec6046` |
| `.context-tertiary` | `#0050fc` | `#fff` | `#fff` | — |
| `.context-quaternary` | `#06038d` | `#fff` | `#fff` | — |
| `.context-quinary` | `#f2f2f5` | `#000` | `#06038d` | `#c83317` |

## 7. Custom-bike domain tokens

Configurator swatch colors are named after Giant's real MY24–MY27 colorways found in the catalog markup: `carbon`, `carbon-smoke`, `glacier-teal`, `blue-dragonfly`, `mariana-blue`, `supernova-grey`, `cyber-lime`, `superspeed-teal`, `ocean-twilight`, `dusty-blue`, `pearl-white`, `chameleon-noir`.
Build status: `draft / valid / invalid / saved`. These map 1:1 to `customization_option.swatch_hex` and `custom_build.status` in `db/schema.sql`.

## 8. Usage

```html
<link rel="stylesheet" href="../design-tokens/tokens.css">
<button class="btn-primary">Add to cart</button>
```

```css
.btn-primary {
  background: var(--action-primary);
  color: var(--action-primary-contrast);
  border-radius: var(--radius-none);
  font-family: var(--font-action);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
  min-height: var(--size-control-md);
  padding-inline: var(--space-6);
  transition: background var(--duration-fast) var(--ease-standard);
}
.btn-primary:hover { background: var(--action-primary-hover); }
```

Tailwind (once the Next.js storefront is scaffolded):

```jsx
<button className="bg-cta text-cta-contrast font-action uppercase tracking-wide rounded-sharp px-6 h-11 hover:bg-cta-hover cursor-pointer">
  Add to cart
</button>
```

**Rules**

1. Components consume semantic aliases only; primitives are for the token layer.
2. No hex literals in component CSS — add a token instead.
3. White on giant blue; `#202020` on Tensio lime; never white on lime.
4. Sharp corners for actions, rounded for chips/swatches/cards.
5. Currency formatting for the storefront is `¥` for CNY markets / `$` for US, from the locale config — never hardcoded in a token.

## 9. Files

| File | Purpose |
| --- | --- |
| `tokens.json` | DTCG source of truth with `$description` provenance |
| `tokens.css` | `:root` custom properties, semantic aliases, 5 context overrides, base reset |
| `tailwind.theme.css` | Tailwind CSS 4 `@theme inline` bridge + shared utilities |
| `showcase.html` | Visual swatch gallery + component previews (open directly in a browser) |
| `DESIGN_TOKENS.md` | This document |
