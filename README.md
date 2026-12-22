# INDIGO PRO · Vidinė kainų skaičiuoklė (MVP 2.0)

Greita, minimalistinė vidinė vadybininkų kainų skaičiuoklė UAB „Indigo projektai“ (Indigo PRO), padalyta į **3 ryškius viršutinius langus** su slaptažodžiu apsaugotu **kainoraščio redaktoriumi** ir aktyviu **Cloudflare Worker + KV** bendru komandos sinchronizavimu.

- **Pagrindinė gyva nuoroda (Cloudflare Pages):** https://indigopro.pages.dev/
- **Automatiniai testai:** https://indigopro.pages.dev/tests/test_pricing.html
- **Atsarginė nuoroda (GitHub Pages):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Sinchronizavimo API (Cloudflare Worker):** https://indigo-pro-catalog-api.indigo-pro.workers.dev/api/catalog
- **Serverio diegimo aprašymas:** [SETUP_CLOUDFLARE.md](SETUP_CLOUDFLARE.md)

## 3 ryškūs skaičiuoklės langai

### 1 langas · Indigo PRO kainoraštis
Oficialūs vidiniai Indigo PRO kainynai (kainos EUR be PVM, 5 gaminiai su gamybos terminais `1–2 d. d.` / `3–4 d. d.`):
- `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`) — Skrajutės (130 g, be laminavimo), Lankstinukai (A4 4+4), Vizitinės kortelės (350 g silk, be laminavimo / laminavimas / 3D UV / kampų apvalinimas), Firminiai blankai (A4 90 g).
- `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`) — 3D UV lakavimas A3 (22–100 mic, 5–1 000 lapų).

### 2 langas · `sirma.lt` (`https://www.sirma.lt/`)
- `data/sirma-kainos.json`: 18 gaminių (615 realių viešų `sirma.lt` įrašų 11 gaminių + 7 aiškiai pažymėti „sirma.lt viešos kainos nėra (tik užklausa)“, be jokių išgalvotų skaičių).

### 3 langas · `chromaprint.lt · Aukso folija` (`https://chromaprint.lt/lt/ulotki-zlocone`)
Remiasi 7 patvirtintais `chromaprint.lt` JSON failais (`data/*-aukso-folija.json`, grynosios kainos EUR be PVM):
- `prod_13b` — Lankstinukai / Kuponai / Sertifikatai
- `prod_12` — Vizitinės kortelės
- `prod_14a` — Sulankstomi lankstinukai
- `prod_81_christmas` — Sulankstomi kvietimai
- `prod_13cards` — Atvirukai
- `prod_75lux` — Aplankai (su GC1 300 g išimčių valdymu)
- `prod_55lux` — Plakatai SRA3 / A2+ / B2+

## Pagrindinės vadybininko funkcijos
- **Tiražas viršuje** visuose 3 languose (numatytai iki `1 000 vnt.` su perjungimu `Rodyti > 1 000`) + tiesinė interpoliacija tarpiniams tiražams.
- **Partnerio nuolaidos** (`0 %`, `20 %`, `30 %`, `50 %` ir rankinis `0–100 %`), koeficientas, `21 %` PVM, savikainos / maržos kontrolė, matavimo vienetai (`vnt.`, `lapai`, `m²`) ir skaidri formulė.
- **Švarus pasiūlymo kopijavimas klientui** (be vidinės savikainos, maržos ar šaltinių nuorodų) ir nuorodos kopijavimas kolegai.

## Saugus kainoraščio redagavimas, AI asistentas ir tobulinimų srautas
- **„Redaguoti kainoraštį“** mygtukas viršuje apsaugotas serveryje tikrinamu slaptažodžiu (`POST /api/auth/verify`).
- Keičiamos tik kainos (be PVM) arba pridedamos kainos „tik užklausa“ pozicijoms (su data ir šaltiniu); formulės, 21 % PVM ir maržos skaičiavimas užrakinti.
- **„AI asistentas kainoms“** (matomas tik prisijungus su administratoriaus slaptažodžiu): priima trumpas lietuviškas komandas per serverio `POST /api/assistant/draft` (AI API raktas saugomas tik Cloudflare Worker serveryje), niekada nekeičia kodo/formulių ir nekuria kainų iš niekur — tik pateikia struktūrizuotą juodraštį į „Sena vs. Nauja“ bei maržos patikrą.
- **„Pasiūlyti tobulinimą“**: paprasta forma visiems darbuotojams (langas, gaminys, aprašymas, ekrano nuotraukos pastaba), sugeneruojanti paruoštą užklausą kopijavimui į Antigravity arba naujam GitHub Issue.
- **Juodraštis („Sena vs. Nauja“)** su validacija ir 2 atstatymo lygiais:
  1. **„Atšaukti pakeitimą“** — juodraščio Undo prieš publikuojant.
  2. **„Grąžinti ankstesnę versiją“** — po publikavimo vienu paspaudimu atkuria automatiškai išsaugotą `backup` versiją visiems darbuotojams (`POST /api/catalog/restore`).
- **JSON atsarginės kopijos** atsisiuntimas vienu paspaudimu ir „Kas / kada atnaujinta“ žyma.
- **Cloudflare Worker + KV** (`worker/index.js`, `worker/wrangler.toml`): jei serveris pasiekiamas, rodoma *„Bendras kainoraštis · atnaujinta <data>“*; jei nepasiekiamas — saugiai veikia *„Vietinė kopija (neprisijungta prie serverio)“*.
