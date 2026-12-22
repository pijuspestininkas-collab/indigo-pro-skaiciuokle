# INDIGO PRO · Vidinė kainų skaičiuoklė

Greita, minimalistinė vidinė vadybininkų kainų skaičiuoklė UAB „Indigo projektai“ (Indigo PRO), padalyta į **2 visiškai atskirus langus** be išgalvotų ar dirbtinai sugeneruotų kainų.

- **Gyva versija (GitHub Pages):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

## 2 skaičiuoklės langai

### 1 langas · Spauda su aukso folija (ChromaPrint)
Remiasi 7 dinamiškai per `fetch()` užkraunamais `chromaprint.lt` grynosios kainos (EUR be PVM) JSON failais:
- `data/lankstinukai-aukso-folija.json` (`prod_13b`) — Lankstinukai / Kuponai / Sertifikatai
- `data/vizitines-aukso-folija.json` (`prod_12`) — Vizitinės kortelės
- `data/sulankstomi-lankstinukai-aukso-folija.json` (`prod_14a`) — Sulankstomi lankstinukai
- `data/kvietimai-sulankstomi-aukso-folija.json` (`prod_81_christmas`) — Sulankstomi kvietimai
- `data/atvirukai-aukso-folija.json` (`prod_13cards`) — Atvirukai
- `data/aplankai-aukso-folija.json` (`prod_75lux`) — Aplankai (su GC1 300 g išimčių valdymu)
- `data/plano-plakatai-aukso-folija.json` (`prod_55lux`) — Plakatai SRA3 / A2+ / B2+

### 2 langas · Indigo PRO spauda (kainynai ir `sirma.lt`)
Sujungia abu oficialius Indigo PRO kainoraščius ir patikrintas viešas `sirma.lt` lenteles (EUR be PVM):
- **Oficialūs Indigo PRO kainynai (5 gaminiai):**
  - `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`): Skrajutės (130 g A6–A3), Lankstinukai (A4 4+4, 1–2 lenkimai), Vizitinės kortelės (90×50 mm 350 g silk + laminavimas 1+1 + 3D UV 44 mic + kampų apvalinimas), Firminiai blankai (A4 90 g) — su skaitmeninės (`1–2 d. d.`) ir ofsetinės (`3–4 d. d.`) spaudos terminais.
  - `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`): 3D UV lakavimas (A3, 1+0, iki 10 % ploto, maks. 0,45 mm, 5–1 000 lapų, 22 / 36 / 61 / 80 / 100 mic).
  - Gaminiams, kuriems egzistuoja abu kainoraščiai (Skrajutės, Lankstinukai, Vizitinės kortelės, Firminiai blankai), konfigūratoriuje vienu paspaudimu galima perjungti tarp `Indigo PRO (2025-02-26)` ir `sirma.lt` kainyno.
- **Patikrintos viešos `sirma.lt` lentelės (`data/sirma-kainos.json`, 615 įrašų, tikrinta `2026-12-22`):**
  - 11 gaminių su viešomis lentelėmis: Skrajutės, Lankstinukai, Vizitinės kortelės (6 serijos), Plakatai (A4–A0), Firminiai blankai, Užrašų lapeliai (bloknotai), 2027 m. kalendoriai, Kvietimai (orientacinė vestuvinių 14×10 cm lentelė), Aplankai, Tentai (20 standartinių dydžių), Spauda ant drobės (43 dydžiai, perskaičiuota iš su PVM į be PVM).
  - 7 gaminiai be viešos kainos (`sirma.lt viešos kainos nėra (tik užklausa)`): Atvirukai, Katalogai, Bukletai, Lipdukai, Viniliniai lipdukai, Plėvelių pjaustymas, Vėliavos.

## Pagrindinės funkcijos
- **Skaidri kainos formulė:** `Bazė × Koeficientas × (1 − Nuolaida %) = Be PVM → + 21 % PVM = Su PVM`.
- **Partnerio režimas:** greitas perjungiklis (`Klientas` / `Partneris`, `0 / 20 / 30 / 50 %` ar rankinis `%`) ir savikainos / maržos kontrolė su įspėjimu nukritus žemiau savikainos.
- **Matavimo vienetai:** pagal gaminį (`vnt.`, `lapai`, `m²`).
- **Tiesinė interpoliacija:** nuosavas tiražas arba plotas m².
- **Švarus pasiūlymo kopijavimas:** vienu paspaudimu nukopijuoja klientui paruoštą tekstą be vidinės savikainos, maržos, ChromaPrint ar `sirma.lt` nuorodų.

## Kaip atnaujinti kainas
1. **Aukso folijos kainos:** paleiskite `py scripts/scrape_chroma_foil.py --all` (atnaujina `data/*-aukso-folija.json` ir `data/local-fallback-bundle.js`).
2. **`sirma.lt` kainos:** atnaujinkite duomenis ir paleiskite `py scripts/build_sirma_json.py`, tada `py scripts/scrape_chroma_foil.py --all --export-only` (persukuria `data/local-fallback-bundle.js`).
3. Patikrinkite `tests/test_pricing.html` ir atlikite `git push origin main`.
