# Indigo PRO MVP 2.0 — Vidinė Kainų Skaičiuoklė

Vidinė UAB „Indigo projektai“ (**Indigo PRO**) vadybininkų kainų skaičiuoklė su vieninga produkto architektūra, apdailos sluoksniais (`Standartinė spauda` / `+ 3D UV lakas` / `+ Aukso folija`), 15 Lietuvos spaustuvių palyginimu ir „ChromaPrint“ stiliaus 2 sekundžių ergonomika.

## Viešos nuorodos (GitHub Pages)

- **Vidinė skaičiuoklė (MVP 2.0):** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai kontroliniai testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

## Duomenų šaltiniai ir patikimumo žymos

Kiekviena rodoma kaina (EUR be PVM + 21 % LT PVM) pažymėta vienu iš 3 patikimumo lygių:
1. **`Tikslus kainynas`** — `data/standartine-spauda.json` (`kainynas 2025 02 26.xlsx`: skrajutės/lankstinukai 130 g, vizitinės 350 g silk su 3D UV 44 mic ir priedais, firminiai blankai A4 90 g) ir `data/3d-uv-lakavimas.json` (`3D UV lakavimo kainos-IND-0.xls`: A3 22–100 mic, 5–1 000 lapų).
2. **`Folijos bazė (Chroma)`** — 7 dinamiškai per `fetch()` užkraunami JSON failai (`data/*-aukso-folija.json`) su vienpuse aukso folija `1+0`, `Soft Skin` laminavimu ir `3D UV` apribojimų apsauga.
3. **`Rinkos orientyras`** — 15 Lietuvos spaustuvių duomenų bazė (`data/spaustuves-lt.json`): `indigopro.lt` pažymėta kaip `isSelf: true` ir neįtraukiama į `K_min / K_vid / K_med / K_max` statistiką; `indigoprint.lt` išskirta kaip atskiras rinkos konkurentas.

## Pagrindinės galimybės

- **19 gaminių katalogas (18 bazinių + Aplankai):** skaitmeninė spauda nuo 1 vnt., ofsetinė, plačiaformatė, šilkografija, lauko reklama (`Tentai iki 1,6 m`, vėliavos, drobė, lipdukai, plėvelių pjaustymas), 2027 m. kalendoriai, katalogai, bukletai, užrašų lapeliai.
- **Vieningi apdailos sluoksniai + Good / Better / Best:** greitas palyginimas ir perjungimas tarp *Standarto*, *+ 3D UV* ir *+ Aukso folijos* neišeinant iš gaminio.
- **Vadybininko signalai:** tiražo lūžio taškai (pvz., `5 000 vnt. ofsetu pigiau (200 €)` nei `4 000 vnt.`), pozicija prieš `K_min / K_vid / K_med / K_max`, interpoliacija, koeficientas/nuolaida/savikaina (`localStorage`) ir raudonas įspėjimas nukritus žemiau savikainos.
- **Švarus pasiūlymas klientui ir nuoroda kolegai:** priklijuota apatinė juosta su „Kopijuoti pasiūlymą“ (be vidinių savikainų, maržų ar Chroma nuorodų) ir „Kopijuoti nuorodą“.
