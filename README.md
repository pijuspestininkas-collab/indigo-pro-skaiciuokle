# INDIGO PRO · Vidinė kainų skaičiuoklė

Greita, minimalistinė vidinė vadybininkų kainų skaičiuoklė UAB „Indigo projektai“ (Indigo PRO), padalyta į **3 visiškai atskirus langus** be išgalvotų ar dirbtinai sugeneruotų kainų.

- **Gyva versija (GitHub Pages):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

## 3 skaičiuoklės langai

### 1 langas · Indigo PRO kainoraštis
Remiasi abiem oficialiais Indigo PRO kainoraščiais (EUR be PVM):
- `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`): Skrajutės (130 g A6–A3), Lankstinukai (A4 4+4, 1–2 lenkimai), Vizitinės kortelės (90×50 mm 350 g silk + laminavimas 1+1 + 3D UV 44 mic + kampų apvalinimas), Firminiai blankai (A4 90 g) — su skaitmeninės (`1–2 d. d.`) ir ofsetinės (`3–4 d. d.`) spaudos terminais.
- `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`): 3D UV lakavimas (A3, 1+0, iki 10 % ploto, maks. 0,45 mm, 5–1 000 lapų, 22 / 36 / 61 / 80 / 100 mic).

### 2 langas · `sirma.lt` (https://www.sirma.lt/)
Remiasi `data/sirma-kainos.json` failu su **615 patvirtintų viešų `sirma.lt` kainų įrašų** (be PVM, EUR, tikrinta `2026-12-22`, kiekvienam įrašui išsaugotas tikslus `sirma.lt` URL):
- **11 gaminių su viešomis lentelėmis:** Skrajutės, Lankstinukai, Vizitinės kortelės (6 serijos), Plakatai (A4–A0), Firminiai blankai, Užrašų lapeliai (bloknotai), 2027 m. kalendoriai, Kvietimai (orientacinė vestuvinių 14×10 cm lentelė), Aplankai, Tentai (20 standartinių dydžių), Spauda ant drobės (43 dydžiai, perskaičiuota iš su PVM į be PVM).
- **7 gaminiai be viešos kainos (`sirma.lt viešos kainos nėra (tik užklausa)`):** Atvirukai, Katalogai, Bukletai, Lipdukai, Viniliniai lipdukai, Plėvelių pjaustymas, Vėliavos.

### 3 langas · `chromaprint.lt` · Aukso folija (https://chromaprint.lt/lt/ulotki-zlocone)
Remiasi 7 dinamiškai per `fetch()` užkraunamais `chromaprint.lt` grynosios kainos (EUR be PVM) JSON failais:
- `data/lankstinukai-aukso-folija.json` (`prod_13b`) — Lankstinukai / Kuponai / Sertifikatai
- `data/vizitines-aukso-folija.json` (`prod_12`) — Vizitinės kortelės
- `data/sulankstomi-lankstinukai-aukso-folija.json` (`prod_14a`) — Sulankstomi lankstinukai
- `data/kvietimai-sulankstomi-aukso-folija.json` (`prod_81_christmas`) — Sulankstomi kvietimai
- `data/atvirukai-aukso-folija.json` (`prod_13cards`) — Atvirukai
- `data/aplankai-aukso-folija.json` (`prod_75lux`) — Aplankai (su GC1 300 g išimčių valdymu)
- `data/plano-plakatai-aukso-folija.json` (`prod_55lux`) — Plakatai SRA3 / A2+ / B2+

## Pagrindinės funkcijos
- **Tiražas viršuje visur:** visuose 3 languose (ir kompiuteryje, ir telefone) tiražo kortelės pateikiamos pirmame bloke, pagal nutylėjimą ribojamos iki `1 000 vnt.` su mygtuku `Rodyti > 1 000`.
- **Skaidri kainos formulė:** `Bazė × Koeficientas × (1 − Nuolaida %) = Be PVM → + 21 % PVM = Su PVM`.
- **Partnerio režimas ir savikainos kontrolė:** atskiri nustatymai kiekvienam langui (`localStorage`), nuolaida `0 / 20 / 30 / 50 %` arba rankinė, įspėjimas nukritus žemiau savikainos.
- **Matavimo vienetai ir interpoliacija:** `vnt.`, `lapai`, `m²` pagal gaminį ir tiesinė tarpinių kiekių interpoliacija.
- **Švarus pasiūlymo kopijavimas:** be vidinės savikainos, maržos, `.xlsx`/`.xls`, `ChromaPrint` ar `sirma.lt` nuorodų.
