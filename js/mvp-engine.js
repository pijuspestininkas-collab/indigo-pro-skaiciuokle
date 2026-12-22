(function (root) {
  "use strict";

  const VAT_RATE = 0.21;

  const FOIL_PRODUCTS = [
    {
      slug: "lankstinukai-aukso-folija",
      id: "prod_13b",
      title: "Lankstinukai / Kuponai / Sertifikatai",
      shortTitle: "Lankstinukai / Kuponai / Sertifikatai",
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
      title: "Plakatai (SRA3 / A2+ / B2+)",
      shortTitle: "Plakatai (SRA3 / A2+ / B2+)",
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
    A6: { name: "A6", dims: "105 × 148 mm", w: 105, h: 148 },
    A5: { name: "A5", dims: "148 × 210 mm", w: 148, h: 210 },
    A4: { name: "A4", dims: "210 × 297 mm", w: 210, h: 297 },
    A3: { name: "A3", dims: "297 × 420 mm", w: 297, h: 420 },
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
      const rank = {
        none: 0,
        "uv-3d-selective-front": 1,
        "uv-3d-selective-both-sides": 2,
      };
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

  function getFoilTiers(dataset, item) {
    if (!dataset || !item) return [];
    if (Array.isArray(dataset.volumes) && Array.isArray(item.prices)) {
      return dataset.volumes.map((volume, idx) => ({
        volume,
        basePrice: Number(item.prices[idx]),
        interpolated: false,
      }));
    }
    if (Array.isArray(item.tiers)) {
      return item.tiers.map(([volume, basePrice]) => ({
        volume: Number(volume),
        basePrice: Number(basePrice),
        interpolated: false,
      }));
    }
    return [];
  }

  /**
   * Reconciles a requested foil parameter object against actual valid items in dataset.
   * Never returns null/empty as long as dataset.items is non-empty.
   * If changedKey is provided, anchors changedKey first (if valid anywhere in dataset)
   * and picks the closest valid combination for remaining parameters.
   */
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
      if (anchored.length) {
        pool = anchored;
      }
    }

    // Score each candidate in pool by matching desired params (higher weight for earlier keys)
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
          // Graceful downgrade from 1+1 UV to 1+0 UV instead of dropping UV entirely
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

  /**
   * For each parameter in paramOrder, computes all distinct values present in dataset
   * and whether each value is directly available given the upstream parameters.
   */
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

  /**
   * Standard Print tier computation (flyers, business_cards, letterheads).
   */
  function computeStandardProduct(stdData, productId, config) {
    if (!stdData || !stdData.products) return { tiers: [], summaryParts: [], resolvedConfig: config };

    if (productId === "flyers") {
      const prod = stdData.products.flyers;
      const variants = prod.variants;

      const format = config.format || "A5";
      let color = config.color || "4+4";
      let folding = config.folding || "none";

      // Valid combinations check: A3 only has 4+0; folding only on A4 4+4
      const formatVariants = variants.filter((v) => v.format === format);
      const validColors = Array.from(new Set(formatVariants.map((v) => v.color)));
      if (!validColors.includes(color)) color = validColors[0];

      const colorVariants = formatVariants.filter((v) => v.color === color);
      const validFoldings = Array.from(new Set(colorVariants.map((v) => v.folding)));
      if (!validFoldings.includes(folding)) folding = validFoldings[0];

      const variant =
        colorVariants.find((v) => v.folding === folding) || colorVariants[0] || variants[0];

      const tiers = prod.volumes.map((vol, idx) => {
        const basePrice = Number(variant.prices[idx]);
        const isOffset = variant.offsetFrom != null && vol >= variant.offsetFrom;
        const productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        const leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";

        let cheaperHint = null;
        if (idx + 1 < prod.volumes.length && Number(variant.prices[idx + 1]) < basePrice) {
          cheaperHint = {
            targetQty: prod.volumes[idx + 1],
            targetBasePrice: Number(variant.prices[idx + 1]),
          };
        }

        return {
          volume: vol,
          basePrice,
          productionType,
          leadTime,
          offsetFrom: variant.offsetFrom,
          cheaperHint,
          interpolated: false,
        };
      });

      const summaryParts = [
        variant.format + " (" + variant.dims + ")",
        prod.paper,
        variant.color,
        variant.folding === "1_2_folds" ? "1 arba 2 lenkimai" : "Be lenkimo",
      ];

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        resolvedConfig: { format: variant.format, color: variant.color, folding: variant.folding },
        validColors,
        validFoldings,
        tiers,
        summaryParts,
        offsetFrom: variant.offsetFrom,
      };
    }

    if (productId === "business_cards") {
      const prod = stdData.products.business_cards;
      const color = config.color === "4+0" ? "4+0" : "4+4";
      const lamination = prod.addons.lamination[config.lamination] ? config.lamination : "none";
      const uv3d = prod.addons.uv3d[config.uv3d] ? config.uv3d : "none";
      const rounding = Boolean(config.rounding);

      const hasAddon = lamination !== "none" || uv3d !== "none" || rounding;
      const leadTime = hasAddon ? prod.addon_lead_time : prod.base_lead_time;
      const productionType = "Skaitmeninė";

      const baseArr = prod.base_prices[color];
      const lamArr = prod.addons.lamination[lamination].prices;
      const uvArr = prod.addons.uv3d[uv3d].prices;
      const rndArr = rounding ? prod.addons.rounding.prices : [0, 0, 0, 0, 0];

      const tiers = prod.volumes.map((vol, idx) => ({
        volume: vol,
        basePrice: round2(baseArr[idx] + lamArr[idx] + uvArr[idx] + rndArr[idx]),
        productionType,
        leadTime,
        offsetFrom: null,
        interpolated: false,
      }));

      const summaryParts = [prod.format, prod.paper, color];
      if (lamination !== "none") summaryParts.push("Laminavimas: " + prod.addons.lamination[lamination].label);
      if (uv3d !== "none") summaryParts.push(prod.addons.uv3d[uv3d].label);
      if (rounding) summaryParts.push(prod.addons.rounding.label);

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        resolvedConfig: { color, lamination, uv3d, rounding },
        tiers,
        summaryParts,
        leadTime,
        offsetFrom: null,
      };
    }

    if (productId === "letterheads") {
      const prod = stdData.products.letterheads;
      const tiers = prod.volumes.map((vol, idx) => {
        const isOffset = vol >= prod.offsetFrom;
        return {
          volume: vol,
          basePrice: Number(prod.prices[idx]),
          productionType: isOffset ? "Ofsetinė" : "Skaitmeninė",
          leadTime: isOffset ? "3–4 d. d." : "1–2 d. d.",
          offsetFrom: prod.offsetFrom,
          interpolated: false,
        };
      });

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        resolvedConfig: {},
        tiers,
        summaryParts: [prod.format + " (" + prod.dims + ")", prod.paper, prod.color],
        offsetFrom: prod.offsetFrom,
      };
    }

    return { tiers: [], summaryParts: [], resolvedConfig: config };
  }

  /**
   * 3D UV Varnishing (A3) tier computation.
   */
  function computeUv3dProduct(uvData, thicknessId) {
    if (!uvData || !uvData.thicknesses) return { tiers: [], summaryParts: [] };
    const thickness =
      uvData.thicknesses.find((t) => t.id === thicknessId) || uvData.thicknesses[2];

    const tiers = uvData.volumes.map((vol, idx) => ({
      volume: vol,
      basePrice: Number(thickness.prices[idx]),
      uvLabel: thickness.short + " · 1+0",
      interpolated: false,
    }));

    return {
      productTitle: uvData.name,
      unitLabel: uvData.unit_label,
      conditions: uvData.conditions,
      thickness,
      tiers,
      summaryParts: ["A3 lakštas (1+0)", "Lako storis: " + thickness.label, "Iki 10 % dengimo"],
    };
  }

  /**
   * Linear interpolation between adjacent tiers for any intermediate custom quantity.
   */
  function interpolateTier(tiers, rawQty) {
    const qty = Math.round(Number(rawQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: "Įveskite teigiamą sveiką tiražo skaičių." };
    }
    if (!tiers || !tiers.length) {
      return { error: "Nėra bazinių tiražų interpoliacijai." };
    }

    const sorted = tiers.slice().sort((a, b) => a.volume - b.volume);
    const exact = sorted.find((t) => t.volume === qty);
    if (exact) {
      return { exact: true, tier: exact };
    }

    const minVol = sorted[0].volume;
    const maxVol = sorted[sorted.length - 1].volume;
    if (qty < minVol || qty > maxVol) {
      return {
        error:
          "Įveskite tarpinį kiekį nuo " +
          formatInt(minVol) +
          " iki " +
          formatInt(maxVol) +
          ".",
      };
    }

    let lower = sorted[0];
    let upper = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (qty > sorted[i].volume && qty < sorted[i + 1].volume) {
        lower = sorted[i];
        upper = sorted[i + 1];
        break;
      }
    }

    const ratio = (qty - lower.volume) / (upper.volume - lower.volume);
    const basePrice = round2(lower.basePrice + ratio * (upper.basePrice - lower.basePrice));

    const result = {
      volume: qty,
      basePrice,
      interpolated: true,
      interpolatedFrom: [lower.volume, upper.volume],
    };

    if (upper.productionType || lower.productionType) {
      if (upper.offsetFrom != null) {
        const isOffset = qty >= upper.offsetFrom;
        result.productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        result.leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";
        result.offsetFrom = upper.offsetFrom;
      } else {
        result.productionType = upper.productionType || lower.productionType;
        result.leadTime = upper.leadTime || lower.leadTime;
      }
    }
    if (upper.uvLabel) {
      result.uvLabel = upper.uvLabel;
    }

    return { exact: false, tier: result };
  }

  /**
   * Computes final ex-VAT, VAT 21%, incl. VAT, unit price, cost, margin, and warning flags.
   */
  function evaluatePricing(basePrice, volume, settings) {
    const coeff = Math.max(0.1, Number(settings.coeff) || 1);
    const discountPct = Math.max(0, Math.min(90, Number(settings.discountPct) || 0));
    const costMode = settings.costMode === "manual" ? "manual" : "pct";
    const costPct = Math.max(0, Math.min(200, Number(settings.costPct) ?? 100));
    const costManual = Math.max(0, Number(settings.costManual) || 0);

    const priceBeforeDiscount = round2(basePrice * coeff);
    const netPrice = round2(priceBeforeDiscount * (1 - discountPct / 100));
    const vatAmount = round2(netPrice * VAT_RATE);
    const grossPrice = round2(netPrice + vatAmount);
    const unitNet = volume > 0 ? netPrice / volume : 0;

    const cost = costMode === "manual" ? round2(costManual) : round2(basePrice * (costPct / 100));
    const marginEur = round2(netPrice - cost);
    const marginPct =
      netPrice > 0 ? round1((marginEur / netPrice) * 100) : cost > 0 ? -100 : 0;

    const isBelowCost = netPrice + 0.0001 < cost;
    const isLowMargin = !isBelowCost && cost > 0 && marginPct > 0 && marginPct < 15;

    return {
      basePrice: round2(basePrice),
      priceBeforeDiscount,
      netPrice,
      vatAmount,
      grossPrice,
      unitNet,
      cost,
      marginEur,
      marginPct,
      isBelowCost,
      isLowMargin,
    };
  }

  function formatInt(num) {
    return String(Math.round(Number(num))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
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
    // Show 3 decimals if < 1 and third decimal is non-zero (e.g. 0,272 €), otherwise 2 decimals (0,50 €, 0,62 €)
    const rounded3 = Math.round(val * 1000);
    const needs3 = val < 1 && rounded3 % 10 !== 0;
    return formatEur(val, needs3 ? 3 : 2);
  }

  /**
   * Builds clean, client-ready Lithuanian quote text.
   * Strictly omits internal cost, margin, coefficient, and ChromaPrint references.
   */
  function buildClientOfferText(ctx) {
    const lines = ["Pasiūlymas — UAB „Indigo projektai“ (Indigo PRO)", ""];
    lines.push("Gaminys: " + ctx.productTitle);
    if (ctx.specLines && ctx.specLines.length) {
      for (const s of ctx.specLines) {
        lines.push(s);
      }
    }
    lines.push(
      "Tiražas: " +
        formatInt(ctx.volume) +
        " " +
        (ctx.unitLabel || "vnt.") +
        (ctx.interpolated ? " (interpoliuotas kiekis)" : "")
    );
    if (ctx.leadTime) {
      lines.push("Gamybos terminas: " + ctx.leadTime);
    }
    lines.push("");
    lines.push("Kaina be PVM: " + formatEur(ctx.pricing.netPrice));
    lines.push("PVM (21 %): " + formatEur(ctx.pricing.vatAmount));
    lines.push("Kaina su PVM: " + formatEur(ctx.pricing.grossPrice));
    lines.push(
      "Vieneto kaina be PVM: " +
        formatUnitEur(ctx.pricing.unitNet) +
        " / " +
        (ctx.unitLabel === "lapų" ? "lapas" : "vnt.")
    );
    return lines.join("\n");
  }

  root.IndigoEngine = {
    VAT_RATE,
    FOIL_PRODUCTS,
    PARAM_LABELS,
    FORMAT_META,
    VALUE_LABELS,
    round2,
    round1,
    normalizeVal,
    getItemVal,
    getValueLabel,
    getFoilTiers,
    reconcileFoilSelection,
    getFoilOptionGroups,
    computeStandardProduct,
    computeUv3dProduct,
    interpolateTier,
    evaluatePricing,
    formatInt,
    formatEur,
    formatUnitEur,
    buildClientOfferText,
  };
})(typeof window !== "undefined" ? window : globalThis);
