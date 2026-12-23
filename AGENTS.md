# AGENTS.md — Indigo PRO Internal Pricing Calculator (MVP 2.0)

Instructions and project rules for AI coding agents (Antigravity) working on the **UAB „Indigo projektai“ (Indigo PRO)** internal pricing calculator.

---

## 1. Purpose, Aesthetic & Live Endpoints

- **Purpose:** Fast internal B2B pricing desk for sales managers (not a public e-commerce store). Zero shopping cart, zero marketing banners, zero emojis.
- **Visual Style:** Minimalist `#FFFFFF` / `#111111` ChromaPrint-inspired layout with crisp hairline borders (`#E5E7EB`), `font-variant-numeric: tabular-nums` on all numbers, and `white-space: nowrap` on all `€` prices.
- **Primary Live URL (Cloudflare Pages):** `https://indigopro.pages.dev/`
- **Automated Test Suite:** `https://indigopro.pages.dev/tests/test_pricing.html`
- **Backup Live URL (GitHub Pages):** `https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/`
- **Shared Catalog API (Cloudflare Worker + KV):** `https://indigo-pro-catalog-api.indigo-pro.workers.dev` (configured in `js/config.js`; bindings in `worker/wrangler.toml`).

---

## 2. Core Architecture (3 Prominent Top Windows)

Maintain exactly **3 high-contrast top windows** (`E.TABS` in `js/mvp-engine.js`) in this order:

1. **`indigo` — `Indigo PRO kainoraštis`** *(default active window)*
   - Official internal Excel price lists (5 products, EUR ex VAT):
     - `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`) — Skrajutės (130 g, unlaminated), Lankstinukai (A4 4+4), Vizitinės kortelės (90×50 mm, 350 g silk, explicit `Be laminavimo` + optional lamination/3D UV/corner rounding), Firminiai blankai (A4 90 g).
     - `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`) — 3D UV lakavimas A3 (22–100 mic, 5–1 000 sheets).
   - Displays digital vs. offset production type and lead times (`1–2 d. d.` / `3–4 d. d.`), plus break-even hints (e.g., A5 4+4 5 000 vnt. = `200 €` is cheaper than 4 000 vnt. = `225 €`).
2. **`sirma` — `sirma.lt`** (`https://www.sirma.lt/`)
   - `data/sirma-kainos.json` — 18 audited products: 11 with 615 verified public prices + 7 explicitly marked **`sirma.lt viešos kainos nėra (tik užklausa)`**.
3. **`foil` — `chromaprint.lt · Aukso folija`** (`https://chromaprint.lt/lt/ulotki-zlocone`)
   - 7 dynamically fetched gold-foil JSON files (`data/*-aukso-folija.json`: `prod_13b`, `prod_12`, `prod_14a`, `prod_81_christmas`, `prod_13cards`, `prod_75lux`, `prod_55lux`).
   - All option controls are generated dynamically from the JSON; invalid combinations (including `prod_75lux` GC1 300 g constraints) auto-reconcile cleanly.
   - Control checkpoints (`prod_13b`, A3, 250 g matt, 4/4, Soft Skin 1+1, gold foil 1+0, 1 000 vnt.): without UV = **`618.02 €`**, with 3D UV 1+0 = **`750.68 €`**.

---

## 3. Non-Negotiable Data & Pricing Rules

- **Zero fabricated numbers:** Never invent prices or generate synthetic competitor averages via formulas. Products without verified public prices must stay explicitly marked as quote-only (`tik užklausa`).
- **Clean Default Cost & Margin (`E.DEFAULT_TAB_SETTINGS`):**
  - **Windows 1 & 2 (`indigo`, `sirma`):** Default cost is **empty (`null`)**. Never inject a guessed `60 %` cost or display fabricated green `+40 %` margin badges on tier cards or the footer. While cost is empty, show neutral **`Savikaina nenurodyta`** in the breakdown and sticky footer. As soon as staff enter a manual cost (`€` or `%`), margin and below-cost warnings calculate immediately.
  - **Window 3 (`foil` / ChromaPrint):** Default cost stays **`100 %`** of base (real supplier purchase price).
- **VAT & Partner Discounts:**
  - All stored catalog prices are **EUR ex VAT** (`be PVM`).
  - Final pricing always computes **21 % VAT** (`Be PVM`, `PVM (21 %)`, `Su PVM`) with transparent formula display:
    `Bazė × Koeficientas × (1 − Nuolaida %) = Be PVM → + 21 % PVM = Su PVM`.
  - Support **Klientas / Partneris** mode with quick presets (`0 %`, `20 %`, `30 %`, `50 %`) and manual `0–100 %` entry, plus per-product measurement units (`vnt.`, `lapai`, `m²`).
- **Top Tier Grid & Temporary Custom Quantity (`1` to max):**
  - The **`Tiražas`** section (`#tiersSection`) must always appear **at the top** above configuration controls on both desktop and mobile, capped at `<= 1 000` by default with a `Rodyti > 1 000` toggle.
  - Keep **at most 1 temporary custom tier** per product (submitting a new quantity replaces the previous custom card; card includes an `×` dismiss button and auto-clears on product/tab switch or exact table quantity).
  - Reject `q < 1` (`0` and negative quantities).
  - Standard intermediate quantities use linear interpolation (`Interpoliuota`).
  - Low quantities below the smallest real source point (`1–49 vnt.` on `prod_13b` in Window 3; `1` to min tier in Window 1) use fixed setup + variable unit extrapolation from the two smallest real points `(Q1, P1)` and `(Q2, P2)`:
    - `var_unit = (P2 - P1) / (Q2 - Q1)`
    - `fixed = P1 - var_unit * Q1`
    - `P(q) = fixed + var_unit * q` (with safe lower bound when `fixed < 0` or `var_unit <= 0` so `0 < P(q) < P1` always holds).
    - Must show explicit badge **`Ekstrapoliuota (< 50 vnt.)`** (Window 3) or **`Ekstrapoliuota (< min. tiražo)`** (Window 1), transparent extrapolation formula in `#formulaText`, and an amber warning to verify with production.
- **Clean Client Offer Copy (`Kopijuoti pasiūlymą`):**
  - Output must contain **only** client-facing quote details (product, specs, clean quantity, lead time if applicable, optional partner discount %, net/VAT/gross EUR, unit price).
  - **Never leak** internal cost, margin, coefficient, extrapolation/interpolation tags, `.xlsx`/`.xls`, `ChromaPrint`, or `sirma.lt`.

---

## 4. Catalog Editor, AI Draft Assistant, Undo/Restore & Feedback

- **Catalog Editor (`js/catalog-editor.js`, `js/catalog-sync.js`):**
  - Opens directly without a password prompt per team workflow (server-side password gate in `worker/index.js` is disabled unless `REQUIRE_PASSWORD = "true"` and secret `ADMIN_PASSWORD` are set).
  - Locks formulas and 21 % VAT; edits only EUR ex-VAT prices or adds verified prices to quote-only items (date and source required).
  - Strict validation blocks negative prices and empty/invalid quantities before save.
  - **Two-level recovery workflow:**
    1. **Draft Undo (`Atšaukti pakeitimą`):** Reverts edits inside the draft before publishing, paired with live **„Sena vs. Nauja“** diff preview and single-row revert.
    2. **Post-Publish Restore (`Grąžinti ankstesnę versiją`):** Every `PUT /api/catalog` automatically archives the previous live catalog to `catalog:backup` in KV; `POST /api/catalog/restore` restores it for the entire team in one click. JSON backup download is always available.
  - **Offline Resilience:** `loadCatalog()` loads `GET /api/catalog` first (`Bendras kainoraštis · atnaujinta ...`) and falls back gracefully to static local JSON (`Vietinė kopija (neprisijungta prie serverio)`) if the Worker is unreachable.
- **AI Price Assistant (`POST /api/assistant/draft`):**
  - Strictly **data-only** via draft: never edits `index.html`, `mvp-app.js`, `mvp-engine.js`, CSS, VAT, or formulas, and never invents prices from thin air.
  - AI API key (`GEMINI_API_KEY` or `OPENAI_API_KEY`) lives **only** as a Cloudflare Worker secret — never in browser JS or Git. If no AI secret is configured on the Worker, the UI displays a clear waiting status while manual editing continues working normally.
  - AI changes require explicit human confirmation (`Perkelti į juodraštį` -> `Publikuoti visai komandai`) and apply as a single atomic Undo step.
- **Improvement Handoff (`Pasiūlyti tobulinimą`):**
  - Accessible from the header and editor for safe code/UI requests (window, product, type, description, screenshot note) — generates copyable Antigravity request text and a pre-filled GitHub Issue link (`window.INDIGO_GITHUB_REPO` in `js/config.js`).

---

## 5. Mandatory Verification Before Every Push

Never commit or deploy without completing all checks:

1. **Local preview server** (port `8774` is allow-listed in Worker `ALLOWED_ORIGINS`):
   ```bash
   py -m http.server 8774 --bind 127.0.0.1
   ```
2. **Automated tests (`tests/test_pricing.html`):**
   - Open `/tests/test_pricing.html` in a real browser and confirm **all tests PASS (currently 42 / 42)** with **0 console/page/network errors**.
   - Add new test assertions in `tests/test_pricing.html` for every new feature or bug fix.
3. **Live responsive UI checks (`1440×900` desktop and `390×844` mobile):**
   - `0 px` horizontal overflow on `390×844` across all 3 windows and open modals.
   - Mobile buttons/inputs `>= 44 px` height; `.main-tab` cards fit cleanly inside viewport with no right-edge clipping.
   - `#tiersSection` strictly above `#configPanel`.
   - Confirm `#syncStatusPill` shows live remote KV sync (`is-remote`) with `0` console/network errors.
4. **Asset cache busting:**
   - Whenever editing `css/mvp.css` or `js/*.js`, bump the `?v=...` query string on `<link>` and `<script>` tags in `index.html` and `tests/test_pricing.html` so returning staff browsers never load mismatched cached JS/CSS.

---

## 6. Deployment & Sync Steps

### A. GitHub (`main` branch & backup GitHub Pages)
```bash
git status
git add <changed files>
git commit -m "Clear imperative summary"
git push origin main
```

### B. Cloudflare Pages (`indigopro` -> `https://indigopro.pages.dev/`)
- Upload the 19 static site files (`index.html`, `css/mvp.css`, `js/config.js`, `js/mvp-engine.js`, `js/catalog-sync.js`, `js/catalog-editor.js`, `js/mvp-app.js`, `tests/test_pricing.html`, `data/3d-uv-lakavimas.json`, `data/standartine-spauda.json`, `data/sirma-kainos.json`, `data/*-aukso-folija.json`, `data/local-fallback-bundle.js`) — exclude `worker/`, `scripts/`, `data/raw/`, and `.git/`.
- If deploying via **Cloudflare Pages Direct Upload REST API** (e.g., via Cloudflare MCP):
  - Every key in `manifest` **must start with `/`** (e.g., `"/index.html"`).
  - Every hash value must be **32 lowercase hex chars** (`^[0-9a-f]{32}$`).
  - Send `manifest` in `multipart/form-data` as a **plain text string field** (not a file Blob).
- If Node/Wrangler is installed locally, you can deploy a clean staging directory with `wrangler pages deploy <dir> --project-name=indigopro --branch=main`.
- After deploying, verify `https://indigopro.pages.dev/` and `https://indigopro.pages.dev/tests/test_pricing.html` live with 0 console/network errors.

### C. Cloudflare Worker (`worker/` -> `indigo-pro-catalog-api`)
- See `SETUP_CLOUDFLARE.md` and `worker/wrangler.toml`.
- Keep `compatibility_date` current (`2026-04-01` or newer) and keep `observability.enabled = true`, `observability.logs.enabled = true`, and `observability.traces.enabled = true`.
- Preserve `CATALOG_KV` binding, `ALLOWED_ORIGINS` (including `https://indigopro.pages.dev` and `https://pijuspestininkas-collab.github.io`), and any configured secrets (`type: "inherit"` when deploying via API, or `wrangler deploy` via CLI).
- **Security rule:** Never commit passwords, API keys, upload JWTs, or personal credentials to any tracked file in this repository.
