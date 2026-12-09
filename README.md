# Indigo PRO — Gamybos ir Rinkos Kainų Skaičiuoklė

Darbuotojams skirta UAB „Indigo projektai“ (**Indigo PRO**) spaudos ir lauko reklamos kainų skaičiuoklė su 10 Lietuvos spaustuvių rinkos kainų palyginimu, partnerių nuolaidų režimu, vidine savikainos/maržos kontrole ir komercinių pasiūlymų PDF generavimu.

## Vieša nuoroda (GitHub Pages)

- **Skaičiuoklė:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/
- **Automatiniai skaičiavimo testai:** https://pijuspestininkas-collab.github.io/indigo-pro-skaiciuokle/tests/test_pricing.html

## Pagrindinės galimybės

- **17 gaminių katalogas:**
  - *Spaudos gaminiai:* vizitinės kortelės (įskaitant 24 val.), plakatai (A3–A0 ir nestandartiniai m²), 2027 m. kalendoriai, katalogai, bukletai, lankstinukai, skrajutės, firminiai blankai, atvirukai, kvietimai, užrašų lapeliai, lipdukai, spauda ant drobės (m²).
  - *Lauko reklama (m²):* tentų spausdinimas, vėliavos, viniliniai lipdukai, lipnių plėvelių pjaustymas (ploteriavimas).
- **Technologijos:** skaitmeninė, ofsetinė, plačiaformatė spauda ir šilkografija.
- **10 įmonių rinkos vidurkis ir mediana:** `sirma.lt`, `greenprints.lt`, `skaitmena.lt`, `mangoprint.lt`, `tuka.lt`, `indigoprint.lt`, `spaudospaslaugos.lt`, `zuzus.lt`, `mreklama.lt`, `e-spaustuve.lt`.
- **Partnerių režimas ir savikainos kontrolė:** perjungimas tarp standartinio kliento ir partnerio (numatyta 50 % nuolaida, keičiama rankiniu būdu), orientacinė arba rankinė savikaina be PVM, likusi marža (€ ir %) ir įspėjimas nukritus žemiau savikainos.
- **PDF ir istorija:** komercinio pasiūlymo PDF generavimas naršyklėje ir pasiūlymų istorija (`localStorage`).

## Kaip atnaujinti kainas

### 1. Greitas atnaujinimas naršyklėje (konkrečiam įrenginiui)
1. Atidarykite skaičiuoklėje skirtuką **„Rinkos Duomenų Bazė“**.
2. Prie norimos spaustuvės spauskite **„Redaguoti tarifus“** (arba pridėkite naują spaustuvę).
3. Norėdami perkelti tuos pačius įkainius kitiems darbuotojams, paspauskite **„Eksportuoti JSON“** ir kitoje naršyklėje naudokite **„Importuoti JSON“**.

### 2. Nuolatinis atnaujinimas visiems darbuotojams (per GitHub)
1. Atsidarykite failą `js/data.js` ir pakoreguokite `DEFAULT_COMPETITORS` masyvo įkainius (be PVM) arba `PRODUCTS` / `FINISHES` nustatymus.
2. Jei reikia, kad visų darbuotojų naršyklės iškart pamirštų seną `localStorage` kešą ir užkrautų naujus numatytuosius įkainius, padidinkite versiją rakte `STORAGE_KEYS.COMPETITORS` (pvz., iš `indigo_pro_competitors_v3` į `indigo_pro_competitors_v4`).
3. Pakeiskite failą GitHub repozitorijoje (`Commit changes` arba `git push`) — GitHub Pages svetainė atsinaujins automatiškai per 1–2 minutes.
4. Prieš publikuodami galite atidaryti `tests/test_pricing.html` ir įsitikinti, kad visi testai praeina (`ALL TESTS PASSED`).

## Projekto struktūra

```text
├── index.html              # Pagrindinis skaičiuoklės puslapis
├── css/
│   └── styles.css          # Šviesus B2B dizainas
├── js/
│   ├── data.js             # Gaminių katalogas, technologijos, 10 įmonių tarifai
│   ├── pricing.js          # Kainodaros, ploto (m²), nuolaidų ir maržos variklis
│   ├── pdf.js              # Komercinio PDF pasiūlymo generavimas
│   └── app.js              # Sąsajos valdiklis ir istorija
└── tests/
    └── test_pricing.html   # Automatiniai skaičiavimo testai naršyklėje
```
