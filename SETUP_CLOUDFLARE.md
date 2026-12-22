# Bendro kainoraščio sinchronizavimas (Cloudflare Worker + KV)

Ši trumpa instrukcija paaiškina, kaip per ~5 minutes paleisti nemokamą **Cloudflare Worker + KV** serverį, kad pakeitus kainas skaičiuoklėje („Redaguoti kainoraštį“), jos iškart atsinaujintų visiems darbuotojams.

---

## 1. Prisijungimas prie Cloudflare (`wrangler`)

Reikalingas Node.js (18+) ir nemokama Cloudflare paskyra:

```bash
npm install -g wrangler
wrangler login
```

---

## 2. KV duomenų bazės sukūrimas (`CATALOG_KV`)

Aplanke `worker/` sukurkite KV namespace:

```bash
cd worker
wrangler kv namespace create CATALOG_KV
```

Terminalas grąžins eilutę su `id` (pvz., `id = "a1b2c3d4e5f6..."`).  
Įklijuokite šį `id` į failą `worker/wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "CATALOG_KV"
id = "JŪSŲ_KV_NAMESPACE_ID"
```

---

## 3. Administratoriaus slaptažodžio ir AI rakto nustatymas

Slaptažodis ir AI API raktas saugomi **tik Cloudflare serveryje** (niekada neįrašomi į HTML/JS ar GitHub):

```bash
wrangler secret put ADMIN_PASSWORD
```

Norėdami įjungti „AI asistentą kainoms“ (`POST /api/assistant/draft`), pridėkite Gemini arba OpenAI API raktą serverio paslaptimi:

```bash
# 1 variantas (Gemini):
wrangler secret put GEMINI_API_KEY

# arba 2 variantas (OpenAI):
wrangler secret put OPENAI_API_KEY
```

Kol AI raktas nesukonfigūruotas, sąsaja parodo aiškų pranešimą, o visas rankinis redagavimas, juodraštis ir publikavimas veikia įprastai.

---

## 4. Publikavimas (`wrangler deploy`)

```bash
wrangler deploy
```

Po paleidimo terminalas parodys jūsų Worker adresą, pvz.:  
`https://indigo-pro-catalog-api.<jusu-paskyra>.workers.dev`

---

## 5. Prijungimas prie skaičiuoklės (GitHub Pages)

1. Atidarykite failą `js/config.js` ir įrašykite gautą Worker adresą:

```js
window.INDIGO_API_BASE = "https://indigo-pro-catalog-api.<jusu-paskyra>.workers.dev";
```

2. Jei naudojate savo domeną, pridėkite jį į `ALLOWED_ORIGINS` eilutę faile `worker/wrangler.toml` ir dar kartą paleiskite `wrangler deploy`.
3. Atlikite `git add js/config.js`, `git commit` ir `git push origin main`.

---

## 6. Veikimo patikrinimas ir API maršrutai

- `GET /api/catalog` — viešas skaičiuoklės kainoraščio nuskaitymas visiems darbuotojams.
- `POST /api/auth/verify` — slaptažodžio patikra prieš atidarant „Redaguoti kainoraštį“.
- `PUT /api/catalog` — atnaujina bendrą kainoraštį, validuoja kainas ir **automatiškai išsaugo ankstesnę versiją į `catalog:backup`**.
- `POST /api/catalog/restore` — vienu paspaudimu atkuria `catalog:backup` versiją visiems darbuotojams.
- `POST /api/assistant/draft` — slaptažodžiu apsaugotas duomenų AI asistentas (grąžina tik struktūrizuotus kainų pakeitimus į juodraštį ir maržos patikrą; kodo ir formulių nekeičia).

Jei serveris laikinai nepasiekiamas arba `window.INDIGO_API_BASE` paliktas tuščias, skaičiuoklė automatiškai veikia su vietiniais JSON failais ir rodo būseną **„Vietinė kopija (neprisijungta prie serverio)“**.
