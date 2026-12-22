# Indigo PRO MVP 2.0 — Vidinė Kainų Skaičiuoklė

Vidinė UAB „Indigo projektai“ (**Indigo PRO**) vadybininkų kainų skaičiuoklė su „ChromaPrint“ stiliaus 2 sekundžių ergonomika, jungianti 3 tikslius kainynus (EUR be PVM + 21 % LT PVM):

1. **Spauda su aukso folija** — 7 dinamiškai per `fetch()` kraunami JSON kainynai (`data/*.json`), surinkti iš `chromaprint.lt` neto kainų be PVM ir be pristatymo.
2. **Standartinė spauda** — tikslūs tarifai iš `kainynas 2025 02 26.xlsx` (`data/standartine-spauda.json`): skrajutės/lankstinukai (130 g), vizitinės kortelės (350 g silk + priedai), firminiai blankai (A4, 90 g).
3. **3D UV lakavimas (A3)** — tikslūs tarifai iš `3D UV lakavimo kainos-IND-0.xls` (`data/3d-uv-lakavimas.json`): 22 / 36 / 61 / 80 / 100 mic (5–1 000 lapų).

## Viešos nuorodos (GitHub Pages)

- **Vidinė skaičiuoklė (MVP 2.0):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai kontroliniai testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

## Pagrindinės funkcijos

- **Visų tiražų kainos vienu metu:** aktyvi kortelė apvesta `2px solid #111111`, rodoma suma be PVM, su 21 % PVM, vieneto kaina ir vidinė informacija (bazinė neto kaina / gamybos terminas / marža).
- **Nuosavas tiražas:** tarpinių kiekių skaičiavimas tiesine interpoliacija su žyma „Interpoliuota“.
- **Vidinė kainodaros kontrolė (`localStorage` atskirai kiekvienam skyriui):** koeficientas, greiti nuolaidos mygtukai (`0–50 %` + rankinis), orientacinė (`%`) arba rankinė (`€`) savikaina ir įspėjimas nukritus žemiau savikainos.
- **Švarus pasiūlymas klientui ir nuoroda kolegai:** priklijuota apatinė juosta leidžia vienu paspaudimu nukopijuoti lietuvišką pasiūlymą be vidinių savikainų/maržų arba nuorodą su dabartine konfigūracija URL parametruose.

## Duomenų atnaujinimas

- Folijavimo kainų surinkimas ir eksportas:
  ```powershell
  py scripts/scrape_chroma_foil.py --product prod_13b
  py scripts/scrape_chroma_foil.py --all --export-only
  ```
- Standartinės spaudos ir 3D UV kainynai saugomi tiesiogiai failuose `data/standartine-spauda.json` ir `data/3d-uv-lakavimas.json`.
