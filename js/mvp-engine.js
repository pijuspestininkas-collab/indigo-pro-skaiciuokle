(function (root) {
  "use strict";

  const VAT_RATE = 0.21;
  const MAX_DEFAULT_QTY = 1000;

  const DEFAULT_TAB_SETTINGS = {
    indigo: {
      isPartner: false,
      coeff: 1.0,
      discountPct: 0,
      partnerDiscountPct: 50,
      costMode: "pct",
      costPct: null,
      costManual: null,
    },
    sirma: {
      isPartner: false,
      coeff: 1.0,
      discountPct: 0,
      partnerDiscountPct: 50,
      costMode: "pct",
      costPct: null,
      costManual: null,
    },
    foil: {
      isPartner: false,
      coeff: 1.0,
      discountPct: 0,
      partnerDiscountPct: 50,
      costMode: "pct",
      costPct: 100,
      costManual: null,
    },
  };

  const TABS = [
    {
      id: "indigo",
      label: "Indigo PRO kainoraštis",
      shortLabel: "Indigo PRO kainoraštis",
      url: null,
    },
    {
      id: "sirma",
      label: "sirma.lt",
      shortLabel: "sirma.lt",
      url: "https://www.sirma.lt/",
    },
    {
      id: "foil",
      label: "chromaprint.lt · Aukso folija",
      shortLabel: "chromaprint.lt",
      url: "https://chromaprint.lt/lt/ulotki-zlocone",
    },
  ];

  // Official Indigo PRO Excel price lists attached to Tab 2
  const INDIGO_EXCEL_PRODUCTS = {
    skrajutes: {
      id: "skrajutes",
      name: "Skrajutės",
      sourceFile: "kainynas 2025 02 26.xlsx",
      sourceShort: "Indigo PRO (2025-02-26)",
      defaultConfig: { format: "A5", color: "4+4", folding: "none" },
      defaultQty: 1000,
      allowedUnits: ["vnt", "lapai"],
      defaultUnit: "vnt",
      sheetYield: { A6: 8, A5: 4, A4: 2, A3: 1 },
    },
    lankstinukai: {
      id: "lankstinukai",
      name: "Lankstinukai",
      sourceFile: "kainynas 2025 02 26.xlsx",
      sourceShort: "Indigo PRO (2025-02-26)",
      defaultConfig: { format: "A4", color: "4+4", folding: "1_2_folds" },
      defaultQty: 1000,
      allowedUnits: ["vnt", "lapai"],
      defaultUnit: "vnt",
      sheetYield: { A4: 2 },
    },
    vizitines: {
      id: "vizitines",
      name: "Vizitinės kortelės",
      sourceFile: "kainynas 2025 02 26.xlsx",
      sourceShort: "Indigo PRO (2025-02-26)",
      defaultConfig: { color: "4+4", lamination: "none", uv3d: "none", rounding: false },
      defaultQty: 500,
      allowedUnits: ["vnt"],
      defaultUnit: "vnt",
    },
    blankai: {
      id: "blankai",
      name: "Firminiai blankai",
      sourceFile: "kainynas 2025 02 26.xlsx",
      sourceShort: "Indigo PRO (2025-02-26)",
      defaultConfig: {},
      defaultQty: 1000,
      allowedUnits: ["vnt", "lapai"],
      defaultUnit: "vnt",
      sheetYield: { A4: 2 },
    },
    uv3d_a3: {
      id: "uv3d_a3",
      name: "3D UV lakavimas (A3)",
      sourceFile: "3D UV lakavimo kainos-IND-0.xls",
      sourceShort: "Indigo PRO 3D UV (A3)",
      defaultConfig: { thickness: "61mic" },
      defaultQty: 100,
      allowedUnits: ["lapai", "vnt"],
      defaultUnit: "lapai",
    },
  };

  // Tab 1: 7 verified ChromaPrint gold-foil JSON products
  const FOIL_PRODUCTS = [
    {
      slug: "lankstinukai-aukso-folija",
      id: "prod_13b",
      title: "Lankstinukai / Kuponai / Sertifikatai",
      shortTitle: "Lankstinukai / Kuponai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        paperFormat: "format-a3-pion",
        paperWeight: "matt-250g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 1000,
      note: "Aukso folija 1+0 (vienpusė) įskaičiuota. Blizgaus 250 g / 300 g popieriaus kainos identiškos matiniam.",
    },
    {
      slug: "vizitines-aukso-folija",
      id: "prod_12",
      title: "Vizitinės kortelės",
      shortTitle: "Vizitinės kortelės",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "varnish", "holes"],
      defaults: {
        paperFormat: "format-90-50",
        paperWeight: "matt-350g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
        holes: "none",
      },
      defaultVolume: 500,
      note: "350 g kreidinis matinis popierius, selektyvi aukso folija 1+0. Kampų apvalinimas su folija netaikomas.",
    },
    {
      slug: "sulankstomi-lankstinukai-aukso-folija",
      id: "prod_14a",
      title: "Sulankstomi lankstinukai",
      shortTitle: "Sulankstomi lankstinukai",
      unitLabel: "vnt.",
      paramOrder: ["foldingType", "paperFormatFolded", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        foldingType: "V",
        paperFormatFolded: "format-dl-pion",
        paperWeight: "matt-250g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 1000,
      note: "Formatai dinamiškai derinami prie pasirinkto lenkimo tipo. Selektyvi aukso folija 1+0 įskaičiuota.",
    },
    {
      slug: "kvietimai-sulankstomi-aukso-folija",
      id: "prod_81_christmas",
      title: "Sulankstomi kvietimai",
      shortTitle: "Sulankstomi kvietimai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormatFolded", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        paperFormatFolded: "format-a6-poziom",
        paperWeight: "matt-300g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "Lenkimas pusiau (V), 300 g arba 350 g kreidinis matinis popierius, selektyvi aukso folija 1+0.",
    },
    {
      slug: "atvirukai-aukso-folija",
      id: "prod_13cards",
      title: "Atvirukai",
      shortTitle: "Atvirukai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "envelopeParchment"],
      defaults: {
        paperFormat: "format-a6-pion",
        paperWeight: "matt-300g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        envelopeParchment: "none",
      },
      defaultVolume: 100,
      note: "A6 (105 × 148 mm), 300 g kreidinis matinis popierius, selektyvi aukso folija 1+0, pasirenkamas baltas vokas.",
    },
    {
      slug: "aplankai-aukso-folija",
      id: "prod_75lux",
      title: "Aplankai",
      shortTitle: "Aplankai",
      unitLabel: "vnt.",
      paramOrder: ["folderFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        folderFormat: "folder-standard-2-crease",
        paperWeight: "matt-350g",
        color: "4-0",
        foil: "soft-skin-front",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "GC1 300 g kartonas (baltas vidus) palaiko tik 4+0 spaudą ir Soft Skin 1+0. 3D UV lakas galimas tik 1+0.",
    },
    {
      slug: "plano-plakatai-aukso-folija",
      id: "prod_55lux",
      title: "Plakatai SRA3 / A2+ / B2+",
      shortTitle: "Plakatai SRA3 / A2+ / B2+",
      unitLabel: "vnt.",
      paramOrder: ["planoFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        planoFormat: "format-sra3-pion",
        paperWeight: "matt-300g",
        color: "4-0",
        foil: "soft-skin-front",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "Didelio formato plano lakštai ir plakatai (SRA3, A2+, B2+) su selektyvia aukso folija 1+0.",
    },
  ];

  const PARAM_LABELS = {
    paperFormat: "Formatas",
    paperFormatFolded: "Formatas (sulankstytas)",
    foldingType: "Lenkimo tipas",
    folderFormat: "Aplanko formatas",
    planoFormat: "Lakšto formatas",
    paperWeight: "Popierius",
    color: "Spalvingumas",
    foil: "Laminavimas",
    varnish: "3D UV lakas",
    holes: "Skylutė",
    envelopeParchment: "Vokas",
  };

  const FORMAT_META = {
    "format-a3-pion": { name: "A3", dims: "297 × 420 mm", w: 297, h: 420 },
    "format-a4-pion": { name: "A4", dims: "210 × 297 mm", w: 210, h: 297 },
    "format-a4-poziom": { name: "A4 horiz.", dims: "297 × 210 mm", w: 297, h: 210 },
    "format-a5-pion": { name: "A5", dims: "148 × 210 mm", w: 148, h: 210 },
    "format-a5-poziom": { name: "A5 horiz.", dims: "210 × 148 mm", w: 210, h: 148 },
    "format-a6-pion": { name: "A6", dims: "105 × 148 mm", w: 105, h: 148 },
    "format-a6-poziom": { name: "A6 horiz.", dims: "148 × 105 mm", w: 148, h: 105 },
    "format-a7-pion": { name: "A7", dims: "74 × 105 mm", w: 74, h: 105 },
    "format-dl-pion": { name: "DL", dims: "99 × 210 mm", w: 99, h: 210 },
    "format-dl-poziom": { name: "DL horiz.", dims: "210 × 99 mm", w: 210, h: 99 },
    "format-198-210": { name: "198 × 210", dims: "198 × 210 mm", w: 198, h: 210 },
    "format-105-297": { name: "105 × 297", dims: "105 × 297 mm", w: 105, h: 297 },
    "format-150-150": { name: "150 × 150", dims: "150 × 150 mm", w: 150, h: 150 },
    "format-90-50": { name: "90 × 50", dims: "90 × 50 mm", w: 90, h: 50 },
    "format-85-55": { name: "85 × 55", dims: "85 × 55 mm", w: 85, h: 55 },
    "format-65-65": { name: "65 × 65", dims: "65 × 65 mm", w: 65, h: 65 },
    "format-85-25": { name: "85 × 25", dims: "85 × 25 mm", w: 85, h: 25 },
    "folder-standard-1-crease": { name: "Standartinis", dims: "1 bigavimas (A4)", w: 220, h: 310, kind: "folder" },
    "folder-standard-2-crease": { name: "Standartinis", dims: "2 bigavimai (A4)", w: 225, h: 310, kind: "folder" },
    "folder-standard-plus-2-crease": { name: "Standart. Plus", dims: "2 bigavimai (talpus)", w: 235, h: 310, kind: "folder" },
    "format-sra3-pion": { name: "SRA3", dims: "320 × 450 mm", w: 320, h: 450 },
    "format-a2-plus-poziom": { name: "A2+", dims: "620 × 440 mm", w: 620, h: 440 },
    "format-b2-plus-poziom": { name: "B2+", dims: "680 × 480 mm", w: 680, h: 480 },
    // Sirma format icons
    A6: { name: "A6", dims: "105 × 148 mm", w: 105, h: 148 },
    DL: { name: "DL", dims: "99 × 210 mm", w: 99, h: 210 },
    A5: { name: "A5", dims: "148 × 210 mm", w: 148, h: 210 },
    A4: { name: "A4", dims: "210 × 297 mm", w: 210, h: 297 },
    A3: { name: "A3", dims: "297 × 420 mm", w: 297, h: 420 },
    A2: { name: "A2", dims: "420 × 594 mm", w: 420, h: 594 },
    A1: { name: "A1", dims: "594 × 840 mm", w: 594, h: 840 },
    A0: { name: "A0", dims: "840 × 1188 mm", w: 840, h: 1188 },
    A5_1F: { name: "A5 + 1 lenk.", dims: "148 × 210 mm", w: 148, h: 210 },
    A4_1_2F: { name: "A4 + 1–2 lenk.", dims: "210 × 297 mm", w: 210, h: 297 },
    A3_1F: { name: "A3 + 1 lenk.", dims: "297 × 420 mm", w: 297, h: 420 },
    "3A4_200G": { name: "Trigubas A4", dims: "627 × 297 mm", w: 627, h: 297 },
    "90x50": { name: "90 × 50", dims: "90 × 50 mm", w: 90, h: 50 },
    "140x100": { name: "140 × 100", dims: "140 × 100 mm", w: 140, h: 100 },
    A4_folder: { name: "A4 aplankas", dims: "Su kišene", w: 225, h: 310, kind: "folder" },
    "1_dalies": { name: "1 dalies", dims: "Sieninis (310 mm)", w: 310, h: 480 },
    "3_daliu": { name: "3 dalių", dims: "Sieninis (310 mm)", w: 310, h: 720 },
    "3_daliu_intarpas": { name: "3 dalių + int.", dims: "Su intarpais", w: 310, h: 790 },
    trys_viename: { name: "Trys viename", dims: "Sieninis (310 mm)", w: 310, h: 560 },
    foto_A4: { name: "Foto A4", dims: "210 × 297 mm", w: 210, h: 297 },
    foto_A3: { name: "Foto A3", dims: "297 × 420 mm", w: 297, h: 420 },
    kiseninis: { name: "Kišeninis", dims: "60 × 90 mm", w: 60, h: 90 },
    staciakampe: { name: "Stačiakampė", dims: "33 dydžiai (cm)", w: 90, h: 60 },
    kvadratine: { name: "Kvadratinė", dims: "10 dydžių (cm)", w: 70, h: 70 },
    all_sizes: { name: "Standartiniai", dims: "20 dydžių (cm)", w: 300, h: 150 },
  };

  const VALUE_LABELS = {
    "matt-250g": "250 g matinis",
    "matt-300g": "300 g matinis",
    "matt-350g": "350 g matinis",
    "back-gc1-cardboard-300g-bottom-white": "300 g GC1 kartonas",
    "4-4": "4/4 dvipusė spalvota",
    "4-0": "4/0 vienpusė spalvota",
    "1-1": "1/1 dvipusė juoda",
    "soft-skin-front": "Soft Skin 1+0",
    "soft-skin-both-sides": "Soft Skin 1+1",
    "uv-3d-selective-front": "3D UV 1+0",
    "uv-3d-selective-both-sides": "3D UV 1+1",
    V: "V · pusiau (1 lenk.)",
    Z: "Z · armonikėlė (2 lenk.)",
    C: "C · į vidų (2 lenk.)",
    ZigZag: "Zig-Zag (3 lenk.)",
    "Na-pol-na-pol": "Kryžminis (2 lenk.)",
    altar: "Varteliai (Altar)",
    hole: "Su skylute",
    white: "Su baltu voku",
  };

  const FORMAT_SORT_ORDER = [
    "format-a3-pion",
    "format-a4-pion",
    "format-a4-poziom",
    "format-a5-pion",
    "format-a5-poziom",
    "format-a6-pion",
    "format-a6-poziom",
    "format-a7-pion",
    "format-dl-pion",
    "format-dl-poziom",
    "format-198-210",
    "format-105-297",
    "format-150-150",
    "format-90-50",
    "format-85-55",
    "format-65-65",
    "format-85-25",
    "folder-standard-1-crease",
    "folder-standard-2-crease",
    "folder-standard-plus-2-crease",
    "format-sra3-pion",
    "format-a2-plus-poziom",
    "format-b2-plus-poziom",
  ];

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function round1(n) {
    return Math.round((Number(n) + Number.EPSILON) * 10) / 10;
  }

  function normalizeVal(v) {
    return v == null || v === "" ? "none" : String(v);
  }

  function getItemVal(item, key) {
    return normalizeVal(item && item.params ? item.params[key] : null);
  }

  function getValueLabel(key, rawVal) {
    const val = normalizeVal(rawVal);
    if (key === "varnish" && val === "none") return "Be 3D UV";
    if (key === "holes" && val === "none") return "Be skylutės";
    if (key === "envelopeParchment" && val === "none") return "Be voko";
    if (FORMAT_META[val]) {
      return FORMAT_META[val].name + " (" + FORMAT_META[val].dims + ")";
    }
    return VALUE_LABELS[val] || val;
  }

  function sortValues(key, values) {
    const arr = values.slice();
    if (
      key === "paperFormat" ||
      key === "paperFormatFolded" ||
      key === "folderFormat" ||
      key === "planoFormat"
    ) {
      arr.sort((a, b) => {
        const ia = FORMAT_SORT_ORDER.indexOf(a);
        const ib = FORMAT_SORT_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    } else if (key === "color") {
      const rank = { "4-4": 0, "4-0": 1, "1-1": 2 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "foil") {
      const rank = { "soft-skin-both-sides": 0, "soft-skin-front": 1 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "varnish") {
      const rank = { none: 0, "uv-3d-selective-front": 1, "uv-3d-selective-both-sides": 2 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "foldingType") {
      const rank = { V: 0, Z: 1, C: 2, ZigZag: 3, "Na-pol-na-pol": 4, altar: 5 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "holes" || key === "envelopeParchment") {
      arr.sort((a, b) => (a === "none" ? -1 : b === "none" ? 1 : a.localeCompare(b)));
    } else if (key === "paperWeight") {
      const rank = {
        "matt-250g": 0,
        "matt-300g": 1,
        "matt-350g": 2,
        "back-gc1-cardboard-300g-bottom-white": 3,
      };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    }
    return arr;
  }

  // ==================== TAB 1: CHROMAPRINT FOIL ====================

  function makeFoilVariantKey(item) {
    if (!item || !item.params) return "";
    return Object.keys(item.params)
      .sort()
      .map((k) => k + "=" + normalizeVal(item.params[k]))
      .join("|");
  }

  function getFoilTiers(dataset, item, foilOverrides) {
    if (!dataset || !item) return [];
    const sourceLabel = "ChromaPrint JSON · be PVM";
    const slug = dataset.slug || dataset.product_id;
    const vKey = makeFoilVariantKey(item);
    const overMap =
      foilOverrides && foilOverrides[slug] && foilOverrides[slug][vKey]
        ? foilOverrides[slug][vKey]
        : null;

    if (Array.isArray(dataset.volumes) && Array.isArray(item.prices)) {
      return dataset.volumes.map((volume, idx) => {
        const vol = Number(volume);
        const orig = Number(item.prices[idx]);
        const overridden = overMap && overMap[String(vol)] != null ? Number(overMap[String(vol)]) : orig;
        return {
          key: String(vol),
          volume: vol,
          basePrice: overridden,
          sourceLabel,
          interpolated: false,
        };
      });
    }
    if (Array.isArray(item.tiers)) {
      return item.tiers.map(([volume, basePrice]) => {
        const vol = Number(volume);
        const orig = Number(basePrice);
        const overridden = overMap && overMap[String(vol)] != null ? Number(overMap[String(vol)]) : orig;
        return {
          key: String(vol),
          volume: vol,
          basePrice: overridden,
          sourceLabel,
          interpolated: false,
        };
      });
    }
    return [];
  }

  function reconcileFoilSelection(dataset, paramOrder, desiredParams, changedKey) {
    const items = (dataset && dataset.items) || [];
    if (!items.length) return { params: {}, item: null };

    const target = {};
    for (const k of paramOrder) {
      target[k] = normalizeVal(desiredParams && desiredParams[k]);
    }

    let pool = items;
    if (changedKey && paramOrder.includes(changedKey)) {
      const anchored = items.filter((it) => getItemVal(it, changedKey) === target[changedKey]);
      if (anchored.length) pool = anchored;
    }

    let bestItem = pool[0];
    let bestScore = -1;
    for (const it of pool) {
      let score = 0;
      for (let i = 0; i < paramOrder.length; i++) {
        const k = paramOrder[i];
        const weight = (paramOrder.length - i) * 10;
        const iv = getItemVal(it, k);
        if (iv === target[k]) {
          score += weight;
        } else if (
          k === "varnish" &&
          target[k] === "uv-3d-selective-both-sides" &&
          iv === "uv-3d-selective-front"
        ) {
          score += 5;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = it;
      }
    }

    const resolved = {};
    for (const k of paramOrder) {
      resolved[k] = getItemVal(bestItem, k);
    }
    return { params: resolved, item: bestItem };
  }

  function getFoilOptionGroups(dataset, paramOrder, activeParams) {
    const items = (dataset && dataset.items) || [];
    const groups = [];
    let upstreamPool = items;

    for (const key of paramOrder) {
      const allValsSet = new Set();
      const validUpstreamSet = new Set();
      for (const it of items) allValsSet.add(getItemVal(it, key));
      for (const it of upstreamPool) validUpstreamSet.add(getItemVal(it, key));

      const sortedVals = sortValues(key, Array.from(allValsSet));
      const activeVal = normalizeVal(activeParams[key]);

      groups.push({
        key,
        label: PARAM_LABELS[key] || key,
        options: sortedVals.map((val) => ({
          value: val,
          label: getValueLabel(key, val),
          active: val === activeVal,
          disabled: !validUpstreamSet.has(val),
        })),
      });

      upstreamPool = upstreamPool.filter((it) => getItemVal(it, key) === activeVal);
    }

    return groups;
  }

  // ==================== TAB 2: SIRMA.LT REAL PRICES ====================

  function reconcileSirmaVariant(product, desired, changedKey) {
    if (!product || !product.hasPublicPrices || !Array.isArray(product.variants) || !product.variants.length) {
      return {
        hasPublicPrices: false,
        variant: null,
        selection: {},
        groups: { formats: [], papers: [], colors: [] },
      };
    }

    const variants = product.variants;
    const def = product.defaultSelection || {};
    const target = {
      formatId: (desired && desired.formatId) || def.formatId || variants[0].formatId,
      paper: (desired && desired.paper) || def.paper || variants[0].paper,
      color: (desired && desired.color) || def.color || variants[0].color,
    };

    let pool = variants;
    if (changedKey === "formatId") {
      const matched = variants.filter((v) => v.formatId === target.formatId);
      if (matched.length) pool = matched;
    } else if (changedKey === "paper") {
      const matched = variants.filter((v) => v.paper === target.paper);
      if (matched.length) pool = matched;
    } else if (changedKey === "color") {
      const matched = variants.filter((v) => v.color === target.color);
      if (matched.length) pool = matched;
    }

    let best = pool[0];
    let bestScore = -1;
    for (const v of pool) {
      let score = 0;
      if (v.formatId === target.formatId) score += 30;
      if (v.paper === target.paper) score += 20;
      if (v.color === target.color) score += 10;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }

    const resolved = {
      formatId: best.formatId,
      paper: best.paper,
      color: best.color,
    };

    // Build option lists with valid/disabled states
    const seenFmt = new Map();
    for (const v of variants) {
      if (!seenFmt.has(v.formatId)) seenFmt.set(v.formatId, v.format);
    }
    const formats = Array.from(seenFmt.entries()).map(([id, label]) => ({
      value: id,
      label,
      active: id === resolved.formatId,
      disabled: false,
    }));

    const fmtPool = variants.filter((v) => v.formatId === resolved.formatId);
    const validPapers = new Set(fmtPool.map((v) => v.paper));
    const allPapers = Array.from(new Set(variants.map((v) => v.paper)));
    const papers = allPapers.map((paper) => ({
      value: paper,
      label: paper,
      active: paper === resolved.paper,
      disabled: !validPapers.has(paper),
    }));

    const paperPool = fmtPool.filter((v) => v.paper === resolved.paper);
    const validColors = new Set(paperPool.map((v) => v.color));
    const allColors = Array.from(new Set(variants.map((v) => v.color)));
    const colors = allColors.map((color) => ({
      value: color,
      label: color,
      active: color === resolved.color,
      disabled: !validColors.has(color),
    }));

    return {
      hasPublicPrices: true,
      variant: best,
      selection: resolved,
      groups: { formats, papers, colors },
    };
  }

  function computeSirmaTiers(product, variant, activeAddons, activeUnit) {
    if (!product || !product.hasPublicPrices || !variant || !Array.isArray(variant.entries)) {
      return [];
    }

    const addonsMap = activeAddons || {};
    const validAddonIds = new Set((variant.addonDefs || []).map((a) => a.id));

    return variant.entries.map((entry) => {
      let addonSum = 0;
      const appliedAddonLabels = [];
      if (entry.addons) {
        for (const def of variant.addonDefs || []) {
          if (addonsMap[def.id] && validAddonIds.has(def.id) && entry.addons[def.id] != null) {
            addonSum += Number(entry.addons[def.id]);
            appliedAddonLabels.push(def.label);
          }
        }
      }

      const basePrice = round2(Number(entry.priceNet) + addonSum);

      if (product.mode === "size_list") {
        const areaM2 = Number(entry.areaM2 || 1);
        const isM2 = activeUnit === "m2";
        return {
          key: entry.dimsCm || entry.format,
          volume: isM2 ? areaM2 : 1,
          rawQty: 1,
          areaM2,
          dimsCm: entry.dimsCm || entry.format,
          displayQtyLabel: isM2
            ? formatArea(areaM2) + " m²"
            : "1 vnt. (" + (entry.dimsCm || entry.format) + ")",
          subQtyLabel: isM2 ? entry.dimsCm || entry.format : formatArea(areaM2) + " m²",
          unitDenom: isM2 ? "m²" : "vnt.",
          basePrice,
          originalGrossIncVat: entry.originalPriceGrossIncVat || null,
          sourceLabel: "sirma.lt bazė",
          url: entry.url,
          checkedAt: entry.checkedAt,
          appliedAddonLabels,
          interpolated: false,
        };
      }

      // Standard quantity tiers (vnt. or lapai)
      const rawQty = Number(entry.qty);
      let displayQty = rawQty;
      let unitLabel = "vnt.";
      let unitDenom = "vnt.";
      let subQtyLabel = "";

      if (activeUnit === "lapai") {
        if (variant.itemsPerA3 && variant.itemsPerA3 > 0) {
          displayQty = Math.max(1, Math.ceil(rawQty / variant.itemsPerA3));
          unitLabel = product.sheetUnitLabel || "A3 lapų";
          unitDenom = "A3 lapas";
          subQtyLabel = formatInt(rawQty) + " vnt. (" + variant.itemsPerA3 + " vnt./A3)";
        } else if (variant.sheetsPerUnit && variant.sheetsPerUnit > 0) {
          displayQty = rawQty * variant.sheetsPerUnit;
          unitLabel = product.sheetUnitLabel || "lapelių";
          unitDenom = "lapelis";
          subQtyLabel = formatInt(rawQty) + " blokn. × " + variant.sheetsPerUnit + " lap.";
        }
      }

      return {
        key: String(rawQty),
        volume: displayQty,
        rawQty,
        displayQtyLabel: formatInt(displayQty) + " " + unitLabel,
        subQtyLabel,
        unitDenom,
        basePrice,
        sourceLabel: "sirma.lt bazė",
        url: entry.url,
        checkedAt: entry.checkedAt,
        appliedAddonLabels,
        interpolated: false,
      };
    });
  }

  function getAvailableUnitsForSirma(product, variant) {
    if (!product) return ["vnt"];
    if (!product.hasPublicPrices) return product.allowedUnits || ["vnt"];
    if (product.mode === "size_list") return ["m2", "vnt"];
    const canSheets = Boolean(variant && (variant.itemsPerA3 || variant.sheetsPerUnit));
    return canSheets ? ["vnt", "lapai"] : ["vnt"];
  }

  // ==================== TAB 2: INDIGO PRO OFFICIAL EXCEL PRICE LISTS ====================

  function computeIndigoExcelProduct(stdData, uvData, productId, cfg, activeUnit) {
    const unit = activeUnit || (INDIGO_EXCEL_PRODUCTS[productId] && INDIGO_EXCEL_PRODUCTS[productId].defaultUnit) || "vnt";

    if (productId === "skrajutes" || productId === "lankstinukai") {
      if (!stdData || !stdData.products || !stdData.products.flyers) return null;
      const prod = stdData.products.flyers;
      const isFoldedOnly = productId === "lankstinukai";
      const variants = isFoldedOnly
        ? prod.variants.filter((v) => v.folding === "1_2_folds")
        : prod.variants;

      let format = isFoldedOnly ? "A4" : (cfg && cfg.format) || "A5";
      let color = isFoldedOnly ? "4+4" : (cfg && cfg.color) || "4+4";
      let folding = isFoldedOnly ? "1_2_folds" : (cfg && cfg.folding) || "none";

      const fmtVariants = variants.filter((v) => v.format === format);
      const validColors = Array.from(new Set(fmtVariants.map((v) => v.color)));
      if (!validColors.includes(color)) color = validColors[0];

      const colVariants = fmtVariants.filter((v) => v.color === color);
      const validFoldings = Array.from(new Set(colVariants.map((v) => v.folding)));
      if (!validFoldings.includes(folding)) folding = validFoldings[0];

      const variant = colVariants.find((v) => v.folding === folding) || colVariants[0] || variants[0];
      const perA3 = (INDIGO_EXCEL_PRODUCTS.skrajutes.sheetYield && INDIGO_EXCEL_PRODUCTS.skrajutes.sheetYield[variant.format]) || 2;

      const tiers = prod.volumes.map((rawQty, idx) => {
        const basePrice = Number(variant.prices[idx]);
        const isOffset = variant.offsetFrom != null && rawQty >= variant.offsetFrom;
        const productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        const leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";

        let cheaperHint = null;
        if (idx + 1 < prod.volumes.length && Number(variant.prices[idx + 1]) < basePrice) {
          cheaperHint = {
            targetQty: prod.volumes[idx + 1],
            targetBasePrice: Number(variant.prices[idx + 1]),
          };
        }

        const isLapai = unit === "lapai";
        const displayQty = isLapai ? Math.max(1, Math.ceil(rawQty / perA3)) : rawQty;

        return {
          key: String(rawQty),
          volume: displayQty,
          rawQty,
          displayQtyLabel: isLapai ? formatInt(displayQty) + " A3 lapų" : formatInt(rawQty) + " vnt.",
          subQtyLabel: isLapai ? formatInt(rawQty) + " vnt. (" + perA3 + " vnt./A3)" : "",
          unitDenom: isLapai ? "A3 lapas" : "vnt.",
          basePrice,
          productionType,
          leadTime,
          offsetFrom: variant.offsetFrom,
          cheaperHint,
          sourceLabel: "Indigo PRO bazė",
          sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
          interpolated: false,
        };
      });

      return {
        productTitle: isFoldedOnly ? "Lankstinukai" : "Skrajutės",
        sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
        paper: prod.paper,
        resolvedConfig: { format: variant.format, color: variant.color, folding: variant.folding },
        formats: Array.from(new Set(variants.map((v) => v.format))),
        validColors,
        validFoldings,
        allowedUnits: ["vnt", "lapai"],
        tiers,
        specLines: [
          "Formatas: " + variant.format + " (" + variant.dims + ")",
          "Popierius: " + prod.paper,
          "Spalvingumas: " + variant.color,
          "Lenkimas: " + (variant.folding === "1_2_folds" ? "1 arba 2 lenkimai" : "Be lenkimo"),
        ],
        specShort:
          variant.format +
          " (" +
          variant.dims +
          ") · " +
          prod.paper +
          " · " +
          variant.color +
          (variant.folding === "1_2_folds" ? " · 1–2 lenkimai" : ""),
      };
    }

    if (productId === "vizitines") {
      if (!stdData || !stdData.products || !stdData.products.business_cards) return null;
      const prod = stdData.products.business_cards;
      const color = cfg && cfg.color === "4+0" ? "4+0" : "4+4";
      const lamination = cfg && prod.addons.lamination[cfg.lamination] ? cfg.lamination : "none";
      const uv3d = cfg && prod.addons.uv3d[cfg.uv3d] ? cfg.uv3d : "none";
      const rounding = Boolean(cfg && cfg.rounding);

      const hasAddon = lamination !== "none" || uv3d !== "none" || rounding;
      const leadTime = hasAddon ? prod.addon_lead_time : prod.base_lead_time;
      const productionType = "Skaitmeninė";

      const baseArr = prod.base_prices[color];
      const lamArr = prod.addons.lamination[lamination].prices;
      const uvArr = prod.addons.uv3d[uv3d].prices;
      const rndArr = rounding ? prod.addons.rounding.prices : [0, 0, 0, 0, 0];

      const tiers = prod.volumes.map((rawQty, idx) => ({
        key: String(rawQty),
        volume: rawQty,
        rawQty,
        displayQtyLabel: formatInt(rawQty) + " vnt.",
        subQtyLabel: "",
        unitDenom: "vnt.",
        basePrice: round2(baseArr[idx] + lamArr[idx] + uvArr[idx] + rndArr[idx]),
        productionType,
        leadTime,
        offsetFrom: null,
        sourceLabel: "Indigo PRO bazė",
        sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
        interpolated: false,
      }));

      const addonsText = [];
      if (lamination !== "none") addonsText.push("Laminavimas: " + prod.addons.lamination[lamination].label);
      if (uv3d !== "none") addonsText.push("3D UV: " + prod.addons.uv3d[uv3d].label);
      if (rounding) addonsText.push("Kampų apvalinimas");

      const specLines = [
        "Formatas: " + prod.format,
        "Popierius: " + prod.paper,
        "Spalvingumas: " + color,
      ];
      if (addonsText.length) specLines.push("Papildomi darbai: " + addonsText.join(", "));

      return {
        productTitle: prod.name,
        sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
        paper: prod.paper,
        format: prod.format,
        addonsData: prod.addons,
        resolvedConfig: { color, lamination, uv3d, rounding },
        allowedUnits: ["vnt"],
        tiers,
        specLines,
        specShort:
          prod.format +
          " · " +
          prod.paper +
          " · " +
          color +
          (addonsText.length ? " · " + addonsText.join(", ") : ""),
      };
    }

    if (productId === "blankai") {
      if (!stdData || !stdData.products || !stdData.products.letterheads) return null;
      const prod = stdData.products.letterheads;
      const isLapai = unit === "lapai";

      const tiers = prod.volumes.map((rawQty, idx) => {
        const basePrice = Number(prod.prices[idx]);
        const isOffset = prod.offsetFrom != null && rawQty >= prod.offsetFrom;
        const productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        const leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";
        const displayQty = isLapai ? Math.max(1, Math.ceil(rawQty / 2)) : rawQty;

        return {
          key: String(rawQty),
          volume: displayQty,
          rawQty,
          displayQtyLabel: isLapai ? formatInt(displayQty) + " A3 lapų" : formatInt(rawQty) + " vnt.",
          subQtyLabel: isLapai ? formatInt(rawQty) + " vnt. (2 vnt./A3)" : "",
          unitDenom: isLapai ? "A3 lapas" : "vnt.",
          basePrice,
          productionType,
          leadTime,
          offsetFrom: prod.offsetFrom,
          sourceLabel: "Indigo PRO bazė",
          sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
          interpolated: false,
        };
      });

      return {
        productTitle: prod.name,
        sourceFile: stdData.source || "kainynas 2025 02 26.xlsx",
        paper: prod.paper,
        format: prod.format + " (" + prod.dims + ")",
        color: prod.color,
        resolvedConfig: {},
        allowedUnits: ["vnt", "lapai"],
        tiers,
        specLines: [
          "Formatas: " + prod.format + " (" + prod.dims + ")",
          "Popierius: " + prod.paper,
          "Spalvingumas: " + prod.color,
        ],
        specShort: prod.format + " (" + prod.dims + ") · " + prod.paper + " · " + prod.color,
      };
    }

    if (productId === "uv3d_a3") {
      if (!uvData || !Array.isArray(uvData.thicknesses)) return null;
      const tId = (cfg && cfg.thickness) || "61mic";
      const th = uvData.thicknesses.find((x) => x.id === tId) || uvData.thicknesses[0];
      const isLapai = unit !== "vnt";

      const tiers = uvData.volumes.map((rawQty, idx) => ({
        key: String(rawQty),
        volume: rawQty,
        rawQty,
        displayQtyLabel: formatInt(rawQty) + (isLapai ? " lapų" : " vnt."),
        subQtyLabel: th.short + " · 1+0",
        unitDenom: isLapai ? "lapas" : "vnt.",
        basePrice: Number(th.prices[idx]),
        productionType: th.short + " · 1+0",
        leadTime: "1–3 d. d.",
        sourceLabel: "Indigo PRO 3D UV",
        sourceFile: uvData.source || "3D UV lakavimo kainos-IND-0.xls",
        interpolated: false,
      }));

      return {
        productTitle: uvData.name || "3D UV lakavimas (A3)",
        sourceFile: uvData.source || "3D UV lakavimo kainos-IND-0.xls",
        conditions: uvData.conditions,
        thicknesses: uvData.thicknesses,
        resolvedConfig: { thickness: th.id },
        allowedUnits: ["lapai", "vnt"],
        tiers,
        specLines: [
          "Techninės sąlygos: " + uvData.conditions,
          "Lako storis: " + th.label,
        ],
        specShort: "A3 (1+0, iki 10 % ploto, maks. 0,45 mm) · " + th.label,
      };
    }

    return null;
  }

  // ==================== INTERPOLATION, LOW-QTY EXTRAPOLATION & PRICING MATH ====================

  function unitPluralFromDenom(unitDenom) {
    if (unitDenom === "A3 lapas") return "A3 lapų";
    if (unitDenom === "lapas") return "lapų";
    if (unitDenom === "lapelis") return "lapelių";
    return "vnt.";
  }

  function interpolateTier(tiers, rawQty, opts) {
    const isDecimal = Boolean(opts && opts.allowDecimal);
    const allowLowExtrapolation = Boolean(opts && opts.allowLowExtrapolation);
    const lowBadgeMode = (opts && opts.lowBadgeMode) || "foil";
    const cleaned = String(rawQty == null ? "" : rawQty).trim().replace(",", ".");
    const parsedNum = cleaned === "" ? NaN : Number(cleaned);

    if (isDecimal) {
      if (!Number.isFinite(parsedNum) || parsedNum <= 0) {
        return { error: "Įveskite teigiamą plotą (pvz., 2,5)." };
      }
    } else {
      if (!Number.isFinite(parsedNum) || parsedNum < 1) {
        return { error: "Tiražas privalo būti ne mažesnis nei 1 vnt." };
      }
    }

    const val = isDecimal ? parsedNum : Math.round(parsedNum);
    if (!tiers || !tiers.length) {
      return { error: "Nėra bazinių eilučių skaičiavimui." };
    }

    const sorted = tiers.slice().sort((a, b) => a.volume - b.volume);
    const exact = sorted.find((t) => Math.abs(t.volume - val) < 1e-6);
    if (exact) return { exact: true, tier: exact };

    const minVol = sorted[0].volume;
    const maxVol = sorted[sorted.length - 1].volume;

    // Low-quantity extrapolation below smallest real source point (1 <= q < minVol)
    if (!isDecimal && allowLowExtrapolation && val >= 1 && val < minVol) {
      const p1Tier = sorted[0];
      const p2Tier = sorted.length >= 2 ? sorted[1] : null;
      const q1 = p1Tier.volume;
      const p1 = Number(p1Tier.basePrice);

      let q2 = p2Tier ? p2Tier.volume : q1 * 2;
      let p2 = p2Tier ? Number(p2Tier.basePrice) : p1 * 2;
      let varUnit = q2 > q1 ? (p2 - p1) / (q2 - q1) : p1 / q1;
      let fixed = p1 - varUnit * q1;
      let clampedFixed = false;

      if (!Number.isFinite(varUnit) || varUnit <= 0) {
        // Fallback when P2 <= P1: keep strictly positive and strictly below P1
        fixed = round2(p1 * 0.85);
        varUnit = (p1 - fixed) / q1;
        clampedFixed = true;
      } else if (fixed < 0) {
        // Safe lower bound when fixed setup < 0: proportional down from (Q1, P1)
        fixed = 0;
        varUnit = p1 / q1;
        clampedFixed = true;
      }

      let basePrice = round2(fixed + varUnit * val);
      if (basePrice <= 0) basePrice = 0.01;
      if (p1 > 0.01 && basePrice >= p1) basePrice = round2(p1 - 0.01);

      const badgeText =
        lowBadgeMode === "indigo"
          ? "Ekstrapoliuota (< min. tiražo)"
          : "Ekstrapoliuota (< " + formatInt(minVol) + " vnt.)";

      const result = {
        key: "custom_" + val,
        volume: val,
        rawQty: val,
        displayQtyLabel: formatInt(val) + " " + unitPluralFromDenom(p1Tier.unitDenom),
        subQtyLabel: "Tikrinti su gamyba",
        unitDenom: p1Tier.unitDenom || "vnt.",
        basePrice,
        sourceLabel: p1Tier.sourceLabel,
        sourceFile: p1Tier.sourceFile,
        url: p1Tier.url,
        checkedAt: p1Tier.checkedAt,
        interpolated: false,
        extrapolated: true,
        extrapolationBadge: badgeText,
        extrapolationMeta: {
          q1,
          p1: round2(p1),
          q2,
          p2: round2(p2),
          fixed: round2(fixed),
          varUnit,
          clampedFixed,
          minVol,
          q: val,
        },
      };

      if (p1Tier.productionType) {
        result.productionType = p1Tier.productionType;
        result.leadTime = p1Tier.leadTime;
        result.offsetFrom = p1Tier.offsetFrom;
      }

      return { exact: false, extrapolated: true, tier: result };
    }

    if (val < minVol || val > maxVol) {
      const minStr = isDecimal
        ? formatArea(minVol) + " m²"
        : allowLowExtrapolation
        ? "1"
        : formatInt(minVol);
      const maxStr = isDecimal ? formatArea(maxVol) + " m²" : formatInt(maxVol);
      return {
        error: "Įveskite reikšmę nuo " + minStr + " iki " + maxStr + ".",
      };
    }

    let lower = sorted[0];
    let upper = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (val > sorted[i].volume && val < sorted[i + 1].volume) {
        lower = sorted[i];
        upper = sorted[i + 1];
        break;
      }
    }

    const ratio = (val - lower.volume) / (upper.volume - lower.volume);
    const basePrice = round2(lower.basePrice + ratio * (upper.basePrice - lower.basePrice));

    const result = {
      key: "custom_" + val,
      volume: val,
      rawQty: isDecimal ? 1 : val,
      areaM2: isDecimal ? val : undefined,
      displayQtyLabel: isDecimal
        ? formatArea(val) + " m²"
        : formatInt(val) + " " + unitPluralFromDenom(upper.unitDenom),
      subQtyLabel: "Tiesinė interpoliacija",
      unitDenom: upper.unitDenom || "vnt.",
      basePrice,
      sourceLabel: upper.sourceLabel || lower.sourceLabel,
      sourceFile: upper.sourceFile || lower.sourceFile,
      url: upper.url || lower.url,
      checkedAt: upper.checkedAt || lower.checkedAt,
      interpolated: true,
      extrapolated: false,
      interpolatedFrom: [lower.volume, upper.volume],
    };

    if (upper.productionType || lower.productionType) {
      if (upper.offsetFrom != null) {
        const isOffset = val >= upper.offsetFrom;
        result.productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        result.leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";
        result.offsetFrom = upper.offsetFrom;
      } else {
        result.productionType = upper.productionType || lower.productionType;
        result.leadTime = upper.leadTime || lower.leadTime;
      }
    }

    return { exact: false, extrapolated: false, tier: result };
  }

  function evaluatePricing(basePrice, volume, settings) {
    const s = settings || {};
    const coeff = Math.max(0.1, Number(s.coeff) || 1);
    const isPartner = Boolean(s.isPartner);
    const discountPct = Math.max(0, Math.min(100, Number(s.discountPct) || 0));
    const costMode = s.costMode === "manual" ? "manual" : "pct";
    const rawCostVal = costMode === "manual" ? s.costManual : s.costPct;
    const hasCost =
      rawCostVal !== null &&
      rawCostVal !== undefined &&
      rawCostVal !== "" &&
      Number.isFinite(Number(rawCostVal)) &&
      Number(rawCostVal) >= 0;

    const priceBeforeDiscount = round2(basePrice * coeff);
    const netPrice = round2(priceBeforeDiscount * (1 - discountPct / 100));
    const discountAmount = round2(priceBeforeDiscount - netPrice);
    const vatAmount = round2(netPrice * VAT_RATE);
    const grossPrice = round2(netPrice + vatAmount);
    const unitNet = volume > 0 ? netPrice / volume : 0;

    let cost = null;
    let marginEur = null;
    let marginPct = null;
    let isBelowCost = false;
    let isLowMargin = false;

    if (hasCost) {
      const parsedCost = Number(rawCostVal);
      cost =
        costMode === "manual"
          ? round2(parsedCost)
          : round2(basePrice * (Math.min(200, parsedCost) / 100));
      marginEur = round2(netPrice - cost);
      marginPct = netPrice > 0 ? round1((marginEur / netPrice) * 100) : cost > 0 ? -100 : 0;
      isBelowCost = netPrice + 0.0001 < cost;
      isLowMargin = !isBelowCost && cost > 0 && marginPct > 0 && marginPct < 15;
    }

    return {
      basePrice: round2(basePrice),
      coeff,
      isPartner,
      discountPct,
      discountAmount,
      priceBeforeDiscount,
      netPrice,
      vatAmount,
      grossPrice,
      unitNet,
      hasCost,
      cost,
      marginEur,
      marginPct,
      isBelowCost,
      isLowMargin,
    };
  }

  function formatFormulaLine(pricing, baseLabel, extrapolationMeta) {
    const coeffStr = Number(pricing.coeff).toFixed(2).replace(".", ",");
    const discStr = String(pricing.discountPct).replace(".", ",");
    const discTag = pricing.isPartner ? "Partnerio nuolaida " + discStr + " %" : discStr + " %";
    const mainChain =
      " × " +
      coeffStr +
      " × (1 − " +
      discTag +
      ") = " +
      formatEur(pricing.netPrice) +
      " be PVM → + 21 % PVM (" +
      formatEur(pricing.vatAmount) +
      ") = " +
      formatEur(pricing.grossPrice) +
      " su PVM";

    if (extrapolationMeta) {
      const em = extrapolationMeta;
      const varStr = formatUnitEur(em.varUnit);
      return (
        "Ekstrapoliacija iš Q1=" +
        formatInt(em.q1) +
        " (" +
        formatEur(em.p1) +
        ") ir Q2=" +
        formatInt(em.q2) +
        " (" +
        formatEur(em.p2) +
        "): paruošimas " +
        formatEur(em.fixed) +
        " + " +
        varStr +
        " × " +
        formatInt(em.q) +
        " = " +
        formatEur(pricing.basePrice) +
        mainChain
      );
    }

    return (baseLabel || "Bazė") + " (" + formatEur(pricing.basePrice) + ")" + mainChain;
  }

  function formatInt(num) {
    return String(Math.round(Number(num))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  }

  function formatArea(num) {
    return Number(num).toFixed(2).replace(".", ",");
  }

  function formatEur(num, decimals) {
    const d = decimals == null ? 2 : decimals;
    return (
      Number(num)
        .toFixed(d)
        .replace(".", ",")
        .replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0€"
    );
  }

  function formatUnitEur(unitPrice) {
    const val = Number(unitPrice);
    if (val === 0) return formatEur(0, 2);
    const rounded3 = Math.round(val * 1000);
    const needs3 = val < 1 && rounded3 % 10 !== 0;
    return formatEur(val, needs3 ? 3 : 2);
  }

  // Strictly clean client offer text — ZERO internal cost, margin, coeff, ChromaPrint, or sirma.lt leaks!
  function buildClientOfferText(ctx) {
    const lines = ["Pasiūlymas — UAB „Indigo projektai“ (Indigo PRO)", ""];
    lines.push("Gaminys: " + ctx.productTitle);
    if (ctx.specLines && ctx.specLines.length) {
      for (const s of ctx.specLines) lines.push(s);
    }
    lines.push("Kiekis: " + ctx.qtyDisplay);
    if (ctx.leadTime) {
      lines.push("Gamybos terminas: " + ctx.leadTime);
    }
    if (ctx.pricing.isPartner && ctx.pricing.discountPct > 0) {
      lines.push("Taikyta partnerio nuolaida: " + String(ctx.pricing.discountPct).replace(".", ",") + " %");
    }
    lines.push("");
    lines.push("Kaina be PVM: " + formatEur(ctx.pricing.netPrice));
    lines.push("PVM (21 %): " + formatEur(ctx.pricing.vatAmount));
    lines.push("Kaina su PVM: " + formatEur(ctx.pricing.grossPrice));
    lines.push(
      "Vieneto kaina be PVM: " +
        formatUnitEur(ctx.pricing.unitNet) +
        " / " +
        (ctx.unitDenom || "vnt.")
    );
    return lines.join("\n");
  }

  function filterVisibleTiers(tiers, showLarge, activeKey) {
    if (!Array.isArray(tiers)) return { visible: [], hiddenCount: 0, maxHiddenQty: 0 };
    const largeTiers = tiers.filter((t) => {
      const q = t.rawQty != null ? t.rawQty : t.volume;
      return q > MAX_DEFAULT_QTY;
    });
    if (showLarge || !largeTiers.length) {
      return { visible: tiers, hiddenCount: 0, maxHiddenQty: 0 };
    }
    // Auto-include activeKey even if > 1000, otherwise cap cleanly at <= 1000
    const visible = tiers.filter((t) => {
      const q = t.rawQty != null ? t.rawQty : t.volume;
      return q <= MAX_DEFAULT_QTY || t.key === activeKey;
    });
    const maxHiddenQty = largeTiers.reduce((m, t) => Math.max(m, t.rawQty != null ? t.rawQty : t.volume), 0);
    return {
      visible: visible.length ? visible : tiers,
      hiddenCount: Math.max(0, tiers.length - visible.length),
      maxHiddenQty,
    };
  }

  root.IndigoEngine = {
    VAT_RATE,
    MAX_DEFAULT_QTY,
    DEFAULT_TAB_SETTINGS,
    TABS,
    FOIL_PRODUCTS,
    INDIGO_EXCEL_PRODUCTS,
    PARAM_LABELS,
    FORMAT_META,
    VALUE_LABELS,
    round2,
    round1,
    normalizeVal,
    getItemVal,
    getValueLabel,
    makeFoilVariantKey,
    getFoilTiers,
    reconcileFoilSelection,
    getFoilOptionGroups,
    reconcileSirmaVariant,
    computeSirmaTiers,
    getAvailableUnitsForSirma,
    computeIndigoExcelProduct,
    filterVisibleTiers,
    interpolateTier,
    evaluatePricing,
    formatFormulaLine,
    formatInt,
    formatArea,
    formatEur,
    formatUnitEur,
    buildClientOfferText,
  };
})(typeof window !== "undefined" ? window : globalThis);
