/**
 * Official Indigo PRO Partner Price List Module.
 * Extracted from:
 * - kainynas 2025 02 26.xlsx (skrajutes/lankstinukai, vizitines 90x50, blankai A4)
 * - 3D UV lakavimo kainos-IND-0.xls (A3 3D UV lakavimas 22-100 mic)
 * All prices are net (be PVM), EUR.
 */
(function (global) {
  "use strict";

  const PARTNER_CATALOG = {
    flyersAndFolded: {
      source: "kainynas 2025 02 26.xlsx",
      paper: "Kreidinis 130 g popierius",
      turnaroundNote: "Skaitmeninė spauda: 1–2 d.d. · Ofsetinė spauda: 3–4 d.d.",
      formats: {
        A6: {
          "4+0": { 100: 9, 200: 13, 300: 18, 500: 25, 1000: 39, 2000: 50, 3000: 69, 4000: 86, 5000: 100, 10000: 170 },
          "4+4": { 100: 11, 200: 17, 300: 21, 500: 33, 1000: 45, 2000: 70, 3000: 92, 4000: 105, 5000: 130, 10000: 210 }
        },
        A5: {
          "4+0": { 100: 13, 200: 20, 300: 27, 500: 39, 1000: 50, 2000: 82, 3000: 120, 4000: 155, 5000: 170, 10000: 250 },
          "4+4": { 100: 17, 200: 24, 300: 30, 500: 48, 1000: 72, 2000: 105, 3000: 164, 4000: 225, 5000: 200, 10000: 270 }
        },
        A4: {
          "4+0": { 100: 20, 200: 35, 300: 45, 500: 50, 1000: 82, 2000: 152, 3000: 200, 4000: 220, 5000: 270, 10000: 410 },
          "4+4": { 100: 24, 200: 45, 300: 54, 500: 72, 1000: 118, 2000: 200, 3000: 240, 4000: 280, 5000: 300, 10000: 440 }
        },
        A4_folded: {
          "4+4": { 100: 30, 200: 52, 300: 64, 500: 84, 1000: 130, 2000: 230, 3000: 270, 4000: 320, 5000: 350, 10000: 520 }
        },
        A3: {
          "4+0": { 100: 30, 200: 45, 300: 57, 500: 90, 1000: 160, 2000: 252, 3000: 290, 4000: 340, 5000: 400, 10000: 590 }
        }
      }
    },

    cards: {
      source: "kainynas 2025 02 26.xlsx",
      spec: "90×50 mm, 350 g kreidinis silk popierius",
      turnaroundNote: "Gamybos terminas: 1–2 d.d. / 3–4 d.d.",
      base: {
        "4+0": { 100: 5, 200: 10, 300: 15, 500: 22.5, 1000: 35 },
        "4+4": { 100: 8, 200: 16, 300: 24, 500: 35, 1000: 60 }
      },
      addons: {
        laminate_gloss_matte: { 100: 3, 200: 6, 300: 7, 500: 9, 1000: 13 },
        laminate_soft_touch: { 100: 6, 200: 12, 300: 14, 500: 18, 1000: 26 },
        uv3d_44_1_0: { 100: 15, 200: 20, 300: 30, 500: 50, 1000: 80 },
        uv3d_44_1_1: { 100: 18, 200: 32, 300: 50, 500: 57, 1000: 94 },
        round_cut: { 100: 3, 200: 4, 300: 5, 500: 10, 1000: 12 }
      }
    },

    letterheadsA4: {
      source: "kainynas 2025 02 26.xlsx",
      spec: "Blankai A4, 4+0, 90 g ofsetinis popierius",
      turnaroundNote: "Skaitmeninė spauda: 1–2 d.d. · Ofsetinė spauda: 3–4 d.d.",
      rates: { 100: 18, 200: 32, 300: 41, 500: 45, 1000: 76, 2000: 145, 3000: 195, 4000: 215, 5000: 235, 10000: 300 }
    },

    uv3dA3: {
      source: "3D UV lakavimo kainos-IND-0.xls",
      specNote: "A3 formatas, dengiant iki 10 %, iš vienos pusės · Popieriaus storis maksimum 0,45 mm",
      microns: {
        "22mic": { 5: 15, 10: 20, 25: 31.25, 50: 35.1, 100: 36.3, 150: 37.5, 200: 38.8, 300: 41.1, 400: 43.6, 500: 46, 600: 51, 700: 53.9, 800: 56, 900: 58.5, 1000: 61 },
        "36mic": { 5: 15, 10: 20, 25: 32, 50: 40, 100: 45, 150: 52.5, 200: 57.6, 300: 67.2, 400: 83.2, 500: 90, 600: 93.6, 700: 106.4, 800: 118.4, 900: 129.6, 1000: 136 },
        "61mic": { 5: 15, 10: 20, 25: 32.5, 50: 42.5, 100: 50, 150: 60, 200: 72, 300: 84, 400: 104, 500: 110, 600: 117, 700: 133, 800: 148, 900: 162, 1000: 170 },
        "80mic": { 5: 17.5, 10: 25, 25: 42.25, 50: 45.5, 100: 58.5, 150: 78, 200: 93.6, 300: 109.2, 400: 135.2, 500: 140, 600: 152.1, 700: 172.9, 800: 192.4, 900: 210.6, 1000: 221 },
        "100mic": { 5: 17.5, 10: 30, 25: 52, 50: 56, 100: 72, 150: 96, 200: 115.2, 300: 134.4, 400: 166.4, 500: 175, 600: 187.2, 700: 212.8, 800: 236.8, 900: 259.2, 1000: 272 }
      }
    }
  };

  /**
   * Looks up exact tier or linearly interpolates between adjacent partner tiers.
   */
  function lookupTierPrice(table, qty) {
    if (!table) return null;
    const keys = Object.keys(table)
      .map(Number)
      .sort((a, b) => a - b);
    if (keys.length === 0) return null;

    const q = Math.max(1, Number(qty) || 1);
    if (Object.prototype.hasOwnProperty.call(table, q)) {
      return { price: table[q], exactTier: true, minTier: keys[0], maxTier: keys[keys.length - 1] };
    }

    if (q < keys[0]) {
      const firstPrice = table[keys[0]];
      const scaled = Math.max(firstPrice * 0.65, (firstPrice / keys[0]) * q);
      return { price: Math.round(scaled * 100) / 100, exactTier: false, minTier: keys[0], maxTier: keys[keys.length - 1] };
    }

    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
      if (q > a && q < b) {
        const t = (q - a) / (b - a);
        const interp = table[a] + (table[b] - table[a]) * t;
        return { price: Math.round(interp * 100) / 100, exactTier: false, minTier: keys[0], maxTier: keys[keys.length - 1] };
      }
    }

    const last = keys[keys.length - 1];
    const unitLast = table[last] / last;
    const extrap = table[last] + (q - last) * unitLast * 0.92;
    return { price: Math.round(extrap * 100) / 100, exactTier: false, minTier: keys[0], maxTier: keys[keys.length - 1] };
  }

  /**
   * Resolves official Indigo PRO Partner Price List entry for the given config, if covered.
   */
  function resolvePartnerPriceList(config) {
    const qty = Math.max(1, Number(config.quantity) || 1);
    const notes = [];
    let isExactTableMatch = false;

    // 1. 3D UV lakavimas (A3) standalone service
    if (config.productId === "uv3d_service") {
      const micronKey = PARTNER_CATALOG.uv3dA3.microns[config.variantId] ? config.variantId : "61mic";
      const table = PARTNER_CATALOG.uv3dA3.microns[micronKey];
      const lookup = lookupTierPrice(table, qty);
      if (lookup) {
        notes.push(PARTNER_CATALOG.uv3dA3.specNote);
        if (!lookup.exactTier) {
          notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (${lookup.minTier}–${lookup.maxTier} vnt.).`);
        }
        return {
          available: true,
          source: PARTNER_CATALOG.uv3dA3.source,
          baseNet: lookup.price,
          finishesFee: 0,
          isExactTier: lookup.exactTier,
          specLabel: `A3 3D UV lakavimas (${micronKey.replace("mic", " mic")})`,
          notes
        };
      }
    }

    // 2. Vizitinės kortelės (90x50 mm, 350 g silk)
    if (config.productId === "cards") {
      const sidesKey = config.sides === "4+0" ? "4+0" : "4+4";
      const baseTable = PARTNER_CATALOG.cards.base[sidesKey];
      const baseLookup = lookupTierPrice(baseTable, qty);
      if (baseLookup) {
        let finishesFee = 0;
        let allExact = baseLookup.exactTier;
        const finishIds = Array.isArray(config.finishes) ? config.finishes : [];

        if (finishIds.includes("laminate")) {
          const lamKey = config.cardLaminateType === "soft_touch" ? "laminate_soft_touch" : "laminate_gloss_matte";
          const lamLookup = lookupTierPrice(PARTNER_CATALOG.cards.addons[lamKey], qty);
          if (lamLookup) {
            finishesFee += lamLookup.price;
            allExact = allExact && lamLookup.exactTier;
          }
        }
        if (finishIds.includes("uv3d")) {
          const uvKey = config.cardUvSides === "1+1" ? "uv3d_44_1_1" : "uv3d_44_1_0";
          const uvLookup = lookupTierPrice(PARTNER_CATALOG.cards.addons[uvKey], qty);
          if (uvLookup) {
            finishesFee += uvLookup.price;
            allExact = allExact && uvLookup.exactTier;
          }
        }
        if (finishIds.includes("round_cut")) {
          const rcLookup = lookupTierPrice(PARTNER_CATALOG.cards.addons.round_cut, qty);
          if (rcLookup) {
            finishesFee += rcLookup.price;
            allExact = allExact && rcLookup.exactTier;
          }
        }

        notes.push(`${PARTNER_CATALOG.cards.spec} · ${PARTNER_CATALOG.cards.turnaroundNote}`);
        if (!allExact) {
          notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (100–1000 vnt.).`);
        }

        return {
          available: true,
          source: PARTNER_CATALOG.cards.source,
          baseNet: baseLookup.price,
          finishesFee: Math.round(finishesFee * 100) / 100,
          isExactTier: allExact,
          specLabel: `Vizitinės 90×50 mm, 350 g silk (${sidesKey})`,
          notes
        };
      }
    }

    // 3. Skrajutės A6, A5, A4 (130 g kreidinis)
    if (config.productId === "flyers") {
      const fmt = PARTNER_CATALOG.flyersAndFolded.formats[config.variantId];
      const sidesKey = config.sides === "4+0" ? "4+0" : "4+4";
      if (fmt && fmt[sidesKey]) {
        const lookup = lookupTierPrice(fmt[sidesKey], qty);
        if (lookup) {
          notes.push(`${PARTNER_CATALOG.flyersAndFolded.paper} · ${PARTNER_CATALOG.flyersAndFolded.turnaroundNote}`);
          if (!lookup.exactTier) {
            notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (100–10 000 vnt.).`);
          }
          return {
            available: true,
            source: PARTNER_CATALOG.flyersAndFolded.source,
            baseNet: lookup.price,
            finishesFee: null, // standard finish calculation applies if any checked
            isExactTier: lookup.exactTier,
            specLabel: `Skrajutės ${config.variantId} (${sidesKey}), 130 g kreidinis`,
            notes
          };
        }
      }
    }

    // 4. Lankstinukai A4 (4+4, 1 arba 2 lenkimai, 130 g kreidinis)
    if (config.productId === "folded_flyers" && (config.variantId === "A4_to_A5" || config.variantId === "A4_to_DL") && config.sides === "4+4") {
      const table = PARTNER_CATALOG.flyersAndFolded.formats.A4_folded["4+4"];
      const lookup = lookupTierPrice(table, qty);
      if (lookup) {
        notes.push(`${PARTNER_CATALOG.flyersAndFolded.paper} · A4 (4+4, 1 arba 2 lenkimai) · ${PARTNER_CATALOG.flyersAndFolded.turnaroundNote}`);
        if (!lookup.exactTier) {
          notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (100–10 000 vnt.).`);
        }
        return {
          available: true,
          source: PARTNER_CATALOG.flyersAndFolded.source,
          baseNet: lookup.price,
          finishesFee: null,
          isExactTier: lookup.exactTier,
          specLabel: "Lankstinukai A4 (4+4, 1–2 lenkimai), 130 g kreidinis",
          notes
        };
      }
    }

    // 5. Plakatai A3 (4+0, 130 g kreidinis)
    if (config.productId === "posters" && config.variantId === "A3" && config.sides === "4+0") {
      const table = PARTNER_CATALOG.flyersAndFolded.formats.A3["4+0"];
      const lookup = lookupTierPrice(table, qty);
      if (lookup) {
        notes.push(`${PARTNER_CATALOG.flyersAndFolded.paper} · A3 (4+0) · ${PARTNER_CATALOG.flyersAndFolded.turnaroundNote}`);
        if (!lookup.exactTier) {
          notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (100–10 000 vnt.).`);
        }
        return {
          available: true,
          source: PARTNER_CATALOG.flyersAndFolded.source,
          baseNet: lookup.price,
          finishesFee: null,
          isExactTier: lookup.exactTier,
          specLabel: "Plakatai A3 (4+0), 130 g kreidinis",
          notes
        };
      }
    }

    // 6. Blankai A4 (4+0, 90 g ofsetinis)
    if (config.productId === "letterheads" && config.variantId === "A4_90" && config.sides === "4+0") {
      const lookup = lookupTierPrice(PARTNER_CATALOG.letterheadsA4.rates, qty);
      if (lookup) {
        notes.push(`${PARTNER_CATALOG.letterheadsA4.spec} · ${PARTNER_CATALOG.letterheadsA4.turnaroundNote}`);
        if (!lookup.exactTier) {
          notes.push(`Tiražas ${qty} vnt. interpoliuotas pagal kainyno pakopas (100–10 000 vnt.).`);
        }
        return {
          available: true,
          source: PARTNER_CATALOG.letterheadsA4.source,
          baseNet: lookup.price,
          finishesFee: null,
          isExactTier: lookup.exactTier,
          specLabel: "Blankai A4 (4+0), 90 g ofsetinis",
          notes
        };
      }
    }

    return {
      available: false,
      source: null,
      baseNet: null,
      finishesFee: null,
      isExactTier: isExactTableMatch,
      specLabel: "",
      notes: []
    };
  }

  global.IndigoPartnerData = {
    PARTNER_CATALOG,
    lookupTierPrice,
    resolvePartnerPriceList
  };
})(window);
