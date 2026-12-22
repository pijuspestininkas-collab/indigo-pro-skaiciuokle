# Indigo PRO MVP 2.0 — Context, Architecture & Engineering Challenges

## 1. Project Context

**Organization:** UAB „Indigo projektai“ (**Indigo PRO**, `indigopro.lt`, Kaunas, Lithuania)  
**Product:** Internal B2B print production pricing calculator deployed statically on GitHub Pages:  
- Live calculator: https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- Automated verification suite: https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

### Core Objective
Replace fragmented spreadsheets, slow manual lookups, and consumer e-commerce bloat with a fast **internal sales/account-manager desk** (2-second workflow, zero shopping cart, zero emojis, monochrome `#FFFFFF` / `#111111` ChromaPrint-inspired ergonomics) that:
1. Shows **all quantity tiers simultaneously** (ex-VAT + 21% Lithuanian VAT + unit price + internal margin).
2. Unifies **19 catalog products** (18 core digital/offset/wide-format/silkscreen & outdoor `m²` products + Folders/Aplankai) with **finishing layers** (`Standartinė spauda`, `+ 3D UV lakas`, `+ Aukso folija`) inside a single product view instead of fragmented tabs.
3. Enforces **strict data provenance** — separating verified spreadsheet/API prices from internal catalog estimates and never displaying synthetic formula-generated numbers as verified competitor quotes.
4. Supports **Client vs. Partner** discount pricing, **transparent price formulas**, **linear quantity interpolation**, **cost/margin warnings**, **measurement unit switching** (`vnt.`, `A3 lapai`, `m²`), clean client-ready quote copy (strictly excluding internal cost/margin/supplier data), and shareable URL state.

---

## 2. Data Sources & Reliability Tiers

Every price shown in the application is explicitly tagged with its reliability level and source file:

| Reliability Label | Source File(s) | Scope | Basis |
|---|---|---|---|
| **Tikslus kainynas** | `data/standartine-spauda.json` (from `kainynas 2025 02 26.xlsx`) | Flyers/folded flyers 130 g (`A6`, `A5`, `A4`, `A4 1–2 folds`, `A3`), Business cards 350 g silk (`90×50 mm` + lamination, 44 mic 3D UV, rounded corners), Letterheads A4 90 g | Net EUR ex-VAT |
| **Tikslus kainynas** | `data/3d-uv-lakavimas.json` (from `3D UV lakavimo kainos-IND-0.xls`) | A3 single-sided (`1+0`) 3D UV varnishing (`22`, `36`, `61`, `80`, `100 mic`), `5–1 000` sheets, ≤10% coverage, max `0.45 mm` paper | Net EUR ex-VAT |
| **Folijos bazė (Chroma)** | 7 dynamic `data/*-aukso-folija.json` files scraped via `scripts/scrape_chroma_foil.py` from `chromaprint.lt` | 7 gold-foil product matrices (`prod_13b`, `prod_12`, `prod_14a`, `prod_81_christmas`, `prod_13cards`, `prod_75lux`, `prod_55lux`) | Net EUR ex-VAT (excluding 23% PL VAT & shipping) |
| **Rinkos orientyras** | Internal catalog baselines (`js/mvp-engine.js`) | Remaining catalog items lacking exact spreadsheets (2027 calendars, catalogs, booklets, notepads, stickers, canvas, banners ≤1.6 m, flags, vinyl stickers, plotter cutting) | Internal estimate (never presented as verified competitor quotes) |
| **Patvirtinta konkurentų kaina** | `data/spaustuves-lt.json` | 15 structured Lithuanian print shops (`1` self + `14` external competitors); only verified exact-match public table entries enter `K_min / K_vid / K_med / K_max` | Net EUR ex-VAT with source URL & check date |

---

## 3. Key Challenges Encountered & How They Were Solved

### Challenge 1: Synthetic / Formula-Generated Competitor Prices vs. Data Integrity
- **Problem:** Early versions estimated competitor prices for all 14 external print shops across every format, quantity, and finishing layer using scaling multipliers (`base * formatFactor * 1.85 + 24`). For example, Flyers A3 1,000 pcs displayed a fabricated `294,56 € – 381,98 €` competitor range despite no competitor having a verified A3 1,000-piece table in the database.
- **Root Cause:** Conflating *internal catalog estimation* (needed to quote unpriced products like banners or 2027 calendars) with *real competitive intelligence*.
- **Solution:**
  - Conducted a full source audit against original web-check logs (`2026-12-06`).
  - Replaced synthetic competitor rate multipliers in `data/spaustuves-lt.json` and `computeMarketBenchmark()` with an explicit `verifiedPrices` array containing only real, exact-match public table records (`sirma.lt`: 31 verified points, `spaudospaslaugos.lt`: 28 verified points, `mangoprint.lt`: 3 starting-at points).
  - Marked all remaining 11 external competitors (`greenprints.lt`, `skaitmena.lt`, `tuka.lt`, `indigoprint.lt`, `zuzus.lt`, `mreklama.lt`, `e-spaustuve.lt`, `baltoprint.com`, `kopa.lt`, `petroofsetas.lt`, `druka.lt`) as `quote_only` / `Nėra duomenų / tik užklausa` and strictly excluded them from `K_min / K_vid / K_med / K_max`.
  - Flagged `indigopro.lt` as `isSelf: true` so Indigo PRO's own pricing never contaminates competitor averages, while explicitly separating the similarly named external competitor `indigoprint.lt` (`isSelf: false`).
  - Decoupled internal catalog baselines (`INTERNAL_CATALOG_BASELINES`) so non-exact products still price smoothly as `Vidinis orientyras` without faking competitor rows.

### Challenge 2: Chromaprint API Discovery, Hidden Exclusions & Safe Automated Collection
- **Problem:** Collecting accurate gold-foil pricing across hundreds of parameter combinations via manual clicking or headless browser scraping is slow, brittle, and prone to rate-limiting. Furthermore, Chromaprint's product catalog enforces hidden server-side exclusions that silently return empty CSVs.
- **Key Technical Findings:**
  - Discovered direct API endpoints from frontend bundles: `/api/catalog-service/spec/product/{id}`, `/json/configurer-data`, and `/csv/prices?...&currency=EUR`.
  - Uncovered undocumented business constraints via live probing:
    - Selective gold foil (`decorativeFoil=foil-gold`) is **single-sided (`1+0`) only**; no `1+1` gold foil exists in the API.
    - Gold foil strictly requires **Soft Skin** lamination (`soft-skin-front` or `soft-skin-both-sides`); matte, gloss, and sandy films are rejected.
    - Minimum flyer paper weight with gold foil is **250 g** (`170 g` is rejected).
    - `3D UV` varnish is only permitted on sides laminated with Soft Skin, and `4-0` printing rejects two-sided `uv-3d-selective-both-sides`.
    - On `prod_75lux` (Folders), `back-gc1-cardboard-300g-bottom-white` has **18 excluded combinations** (it only supports `4-0` and `soft-skin-front`).
    - Standard posters (`prod_22` / `prod_22b`) do not support gold foil; A3 is covered by `prod_13b` and SRA3/A2+/B2+ by `prod_55lux`.
    - Several Chromaprint product IDs share identical price matrices (`prod_13`, `prod_voucher`, `prod_certificate` == `prod_13b`; `prod_11b` == `prod_12`; gloss == matt for equivalent gsm), avoiding redundant scraping.
- **Solution:**
  - Built `scripts/scrape_chroma_foil.py` with direct HTTP CSV requests, `1.2–1.8 s` jittered delays, exponential backoff on HTTP `429`/`5xx`, per-request checkpoint/resume (`data/raw/{product_id}.jsonl`), and a mandatory **10-combination pilot verification** against control points (`618.02 EUR` without UV, `750.68 EUR` with 3D UV 1+0 at 1,000 pcs) before running full collection.
  - Exported compact per-product JSON files (`2.3 KB – 189.2 KB`) for fast mobile `fetch()` loading.

### Challenge 3: Preventing Invalid States & Apples-to-Apples „Good / Better / Best“ Comparisons
- **Problem 1 (Dead UI states):** Switching parameters in multi-dimensional foil matrices (especially `prod_75lux` GC1 cardboard or `prod_14a` folding types where valid formats change per fold) can easily land on non-existent combinations.
- **Problem 2 (Mismatched comparisons):** Initially, when switching to `+ Aukso folija` on A3 (`1 000 vnt.`), the `Good (Standartas)` card still read stale A5 `4+4` state (`72,00 €`) instead of comparing against A3 `1 000 vnt.` (`160,00 €`), misleading account managers.
- **Solution:**
  - Implemented `reconcileFoilSelection()` and `getFoilOptionGroups()` in `js/mvp-engine.js`, anchoring the most recently clicked parameter, scoring nearest valid matches (e.g., gracefully downgrading `3D UV 1+1` → `3D UV 1+0` when switching `4/4` → `4/0`), and disabling incompatible downstream buttons so empty states are mathematically impossible.
  - Synchronized format and color bidirectionally between Standard and Foil layers; `Good / Better / Best` strictly compares the **same format and quantity** and explicitly prints spec differences (e.g., `A3 · 4+0 · 130 g (kainynas 2025 02 26.xlsx)` vs. `A3 · 4+4 · 250 g matinis · Soft Skin 1+1 (chromaprint.lt)`), or explicitly states when a format (such as `DL` or `A7`) does not exist in the standard Excel sheet.

### Challenge 4: Non-Monotonic Price Curves & Manager Signals
- **Problem:** In `kainynas 2025 02 26.xlsx`, switching from digital to offset causes a real price inversion: **A5 4+4 at 4,000 pcs costs `225,00 €` (digital, 1–2 d.d.)**, while **5,000 pcs costs `200,00 €` (offset, 3–4 d.d.)**. Managers quoting 4,000 pcs could easily miss a cheaper, higher-volume option.
- **Solution:** Added automatic break-point detection in `computeStandardProduct()` that highlights any tier cheaper at the next step (`5 000 vnt. ofsetu pigiau (200 €)`) and tags exact digital→offset transition rows (`Ofseto lūžis`).

### Challenge 5: Static Hosting vs. Local `file://` Opening, Mobile Ergonomics & CSS Specificity
- **CORS on `file://`:** Static HTML opened directly from disk blocks `fetch('data/*.json')`. Solved by keeping clean per-product `fetch()` on HTTP/GitHub Pages (0 extra payload) and lazy-loading `data/local-fallback-bundle.js` strictly inside the `catch` branch when opened via `file://`.
- **CSS Specificity Bug on Active Cards:** Discovered via screenshot inspection that `.opt-card:hover:not(:disabled)` had higher specificity `(0,3,0)` than `.opt-card.is-active` `(0,2,0)`, dimming active `2px solid #111111` borders on hover. Fixed with `:not(.is-active)`.
- **Mobile Layout (`390px`) & Inline Style Override:** On mobile, sticky top toolbars consumed excessive viewport height, and an inline `style.gridTemplateColumns` on `.gbb-grid` overrode the `@media (max-width: 768px)` single-column rule. Fixed by switching `.top-header` to static on mobile, ensuring all interactive touch targets are `≥ 44px`, and replacing inline grid styles with CSS classes (`.gbb-grid.cols-2`).
- **Input Focus Retention:** Typing width/height in `m²` calculators re-rendered the config panel and could drop cursor focus. Added active input ID & cursor preservation inside `renderAll()`.

---

## 4. Verification Status

- **Automated Test Suite (`tests/test_pricing.html`):** `39/39` tests passing (`0` failures, `0` console errors), covering:
  - Gold foil control points (`618.02 €` and `750.68 €`), all 7 foil JSONs, and `prod_75lux` GC1 exclusions.
  - Standard print control points (`200.00 €` A5 4+4 5,000 pcs, `113.00 €` business cards with add-ons, `195.00 €` letterheads 3,000 pcs).
  - 3D UV A3 control points (`50.00 €` at 100 sheets 61 mic, `272.00 €` at 1,000 sheets 100 mic).
  - Linear interpolation, 21% VAT, partner discount, below-cost margin warning, live formula text, clean client offer text (asserting zero leakage of cost/margin/Chroma keywords).
  - Verified-only competitor audit (`isSelf` isolation, `indigoprint.lt` separation, `0` synthetic numbers for A3 flyers & foil) and unit switching (`m²` vs `vnt.`).
- **Live Browser Checks:** Verified at `1440×900` (desktop) and `390×844` (mobile) with `0` console errors, `0` failed network requests, and `0` horizontal page overflow.

---

## 5. Known Gaps & Recommended Next Steps

1. **Expand Verified Competitor Coverage (`data/spaustuves-lt.json`):**
   - Currently `3/14` external competitors (`sirma.lt`, `spaudospaslaugos.lt`, `mangoprint.lt`) have verified public table rows; interactive calculator sites (`greenprints.lt`, `skaitmena.lt`, `zuzus.lt`, `mreklama.lt`) are currently marked `Nėra duomenų / tik užklausa` until their structured pricing endpoints/tables are scraped and timestamped.
2. **Replace Internal Estimates with Exact Internal Cost Sheets:**
   - Wide-format (`m²`) products (banners ≤1.6 m, flags, canvas, vinyl, plotter cutting), 2027 calendars, catalogs, booklets, stickers, and notepads still rely on `INTERNAL_CATALOG_BASELINES` (`Rinkos orientyras`). Importing exact Indigo PRO internal spreadsheets into `data/` would promote them to `Tikslus kainynas`.
3. **PDF Quote Export & Quote History (Optional):**
   - Currently optimized for 1-click clipboard copy (`Kopijuoti pasiūlymą`) and shareable URLs (`Kopijuoti nuorodą`). If sales staff need branded PDF quotes or saved history again, the existing `js/pdf.js` helper can be re-attached cleanly without adding UI clutter.
4. **Periodic Data Refresh:**
   - Re-run `py scripts/scrape_chroma_foil.py --all` periodically to keep `chromaprint.lt` foil net prices synchronized with supplier changes and refresh `lastChecked` dates on verified competitor tables.
