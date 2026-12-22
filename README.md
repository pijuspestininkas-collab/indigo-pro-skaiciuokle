# INDIGO PRO · Vidinė kainų skaičiuoklė (MVP 2.0)

Greita, minimalistinė vidinė vadybininkų kainų skaičiuoklė UAB „Indigo projektai“ (Indigo PRO), padalyta į **2 atskirus langus** su slaptažodžiu apsaugotu **kainoraščio redaktoriumi** ir **Cloudflare Worker + KV** bendru komandos sinchronizavimu.

- **Gyva versija (GitHub Pages):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html
- **Serverio paleidimo instrukcija:** [SETUP_CLOUDFLARE.md](SETUP_CLOUDFLARE.md)

## 2 skaičiuoklės langai

### 1 langas · Spauda su aukso folija (ChromaPrint)
Remiasi 7 patvirtintais `chromaprint.lt` JSON failais (`data/*-aukso-folija.json`, grynosios kainos EUR be PVM):
- `prod_13b` — Lankstinukai / Kuponai / Sertifikatai
- `prod_12` — Vizitinės kortelės
- `prod_14a` — Sulankstomi lankstinukai
- `prod_81_christmas` — Sulankstomi kvietimai
- `prod_13cards` — Atvirukai
- `prod_75lux` — Aplankai (su GC1 300 g išimčių valdymu)
- `prod_55lux` — Plakatai SRA3 / A2+ / B2+

### 2 langas · Indigo PRO spauda (`sirma.lt` kainos ir vidiniai kainynai)
- **`data/sirma-kainos.json`**: 615 realių viešų `sirma.lt` įrašų (11 gaminių su viešomis lentelėmis + 7 aiškiai pažymėti „sirma.lt viešos kainos nėra (tik užklausa)“).
- **Oficialūs vidiniai Indigo PRO kainynai**: `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`) ir `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`) su greitu kainoraščio perjungikliu ir gamybos terminais (`1–2 d. d.` / `3–4 d. d.`).

## Saugus kainoraščio redagavimas ir komandos sinchronizavimas
- **„Redaguoti kainoraštį“** mygtukas viršuje apsaugotas serveryje tikrinamu slaptažodžiu (`POST /api/auth/verify`).
- Keičiamos tik kainos (be PVM) arba pridedamos kainos „tik užklausa“ pozicijoms (su data ir šaltiniu); formulės, 21 % PVM ir maržos skaičiavimas užrakinti.
- **Juodraštis („Sena vs. Nauja“)** su validacija ir 2 atstatymo lygiais:
  1. **„Atšaukti pakeitimą“** — juodraščio Undo prieš publikuojant.
  2. **„Grąžinti ankstesnę versiją“** — po publikavimo vienu paspaudimu atkuria automatiškai išsaugotą `backup` versiją visiems darbuotojams (`POST /api/catalog/restore`).
- **JSON atsarginės kopijos** atsisiuntimas vienu paspaudimu ir „Kas / kada atnaujinta“ žyma.
- **Cloudflare Worker + KV** (`worker/index.js`, `worker/wrangler.toml`): jei serveris pasiekiamas, rodoma *„Bendras kainoraštis · atnaujinta <data>“*; jei nepasiekiamas — saugiai veikia *„Vietinė kopija (neprisijungta prie serverio)“*.
