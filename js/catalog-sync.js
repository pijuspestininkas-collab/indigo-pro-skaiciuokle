(function (root) {
  "use strict";

  const API_URL_STORAGE_KEY = "indigo_pro_api_url_v1";
  const LOCAL_LIVE_KEY = "indigo_pro_local_catalog_live_v1";
  const LOCAL_BACKUP_KEY = "indigo_pro_local_catalog_backup_v1";
  const DEFAULT_TIMEOUT_MS = 3500;

  function deepClone(obj) {
    return obj == null ? obj : JSON.parse(JSON.stringify(obj));
  }

  function getApiBase(explicitBase) {
    if (explicitBase != null) return String(explicitBase).trim().replace(/\/+$/, "");
    try {
      const saved = localStorage.getItem(API_URL_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().replace(/\/+$/, "");
    } catch (_) {}
    if (typeof window !== "undefined" && window.INDIGO_API_BASE) {
      return String(window.INDIGO_API_BASE).trim().replace(/\/+$/, "");
    }
    return "";
  }

  function setApiBase(url) {
    const clean = String(url || "").trim().replace(/\/+$/, "");
    try {
      if (clean) localStorage.setItem(API_URL_STORAGE_KEY, clean);
      else localStorage.removeItem(API_URL_STORAGE_KEY);
    } catch (_) {}
    return clean;
  }

  function formatTimestampLt(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return y + "-" + m + "-" + day + " " + hh + ":" + mm;
    } catch (_) {
      return String(iso);
    }
  }

  function isValidPrice(val) {
    return typeof val === "number" && Number.isFinite(val) && val >= 0;
  }

  function isValidQty(val) {
    return typeof val === "number" && Number.isFinite(val) && val > 0;
  }

  function validateCatalogPayload(catalog) {
    const errors = [];
    if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
      return ["Neteisinga katalogo struktūra."];
    }

    if (catalog.standartineSpauda && catalog.standartineSpauda.products) {
      const prods = catalog.standartineSpauda.products;
      if (prods.flyers) {
        if (!Array.isArray(prods.flyers.volumes) || !prods.flyers.volumes.every(isValidQty)) {
          errors.push("Skrajutės: tiražai privalo būti teigiami skaičiai.");
        }
        for (const v of prods.flyers.variants || []) {
          if (!Array.isArray(v.prices) || v.prices.length !== prods.flyers.volumes.length) {
            errors.push("Skrajutės (" + v.label + "): kainų ir tiražų kiekis nesutampa.");
          } else if (!v.prices.every(isValidPrice)) {
            errors.push("Skrajutės (" + v.label + "): kaina negali būti neigiama ar tuščia.");
          }
        }
      }
      if (prods.business_cards) {
        const bc = prods.business_cards;
        if (!Array.isArray(bc.volumes) || !bc.volumes.every(isValidQty)) {
          errors.push("Vizitinės kortelės: neteisingi tiražai.");
        }
        for (const side of Object.keys(bc.base_prices || {})) {
          if (!bc.base_prices[side].every(isValidPrice)) {
            errors.push("Vizitinės kortelės (" + side + "): kaina negali būti neigiama ar tuščia.");
          }
        }
        if (bc.addons) {
          for (const grp of ["lamination", "uv3d"]) {
            for (const key of Object.keys(bc.addons[grp] || {})) {
              if (!bc.addons[grp][key].prices.every(isValidPrice)) {
                errors.push("Vizitinės (" + key + "): priedo kaina negali būti neigiama.");
              }
            }
          }
          if (bc.addons.rounding && !bc.addons.rounding.prices.every(isValidPrice)) {
            errors.push("Vizitinės (kampų apvalinimas): kaina negali būti neigiama.");
          }
        }
      }
      if (prods.letterheads) {
        const lh = prods.letterheads;
        if (!Array.isArray(lh.volumes) || !lh.volumes.every(isValidQty)) {
          errors.push("Firminiai blankai: neteisingi tiražai.");
        }
        if (!Array.isArray(lh.prices) || !lh.prices.every(isValidPrice)) {
          errors.push("Firminiai blankai: kaina negali būti neigiama ar tuščia.");
        }
      }
    }

    if (catalog.uv3dLakavimas) {
      const uv = catalog.uv3dLakavimas;
      if (!Array.isArray(uv.volumes) || !uv.volumes.every(isValidQty)) {
        errors.push("3D UV lakavimas (A3): neteisingi lapų kiekiai.");
      }
      for (const th of uv.thicknesses || []) {
        if (!Array.isArray(th.prices) || th.prices.length !== uv.volumes.length || !th.prices.every(isValidPrice)) {
          errors.push("3D UV lakavimas (" + th.label + "): kaina negali būti neigiama ar tuščia.");
        }
      }
    }

    if (catalog.sirmaKainos) {
      const list = catalog.sirmaKainos.products;
      if (!Array.isArray(list)) {
        errors.push("sirma.lt duomenys: trūksta gaminių sąrašo.");
      } else {
        for (const prod of list) {
          if (!prod.hasPublicPrices) continue;
          if (!Array.isArray(prod.variants) || !prod.variants.length) {
            errors.push(prod.name + ": pažymėtas su kaina, bet nėra nė vieno varianto.");
            continue;
          }
          for (const v of prod.variants) {
            for (const e of v.entries || []) {
              if (!isValidQty(Number(e.qty))) {
                errors.push(prod.name + ": tuščias arba neteisingas tiražas.");
              }
              if (!isValidPrice(Number(e.priceNet))) {
                errors.push(prod.name + " (" + e.qty + "): kaina negali būti neigiama ar tuščia.");
              }
              if (!e.checkedAt || !(e.url || e.source)) {
                errors.push(prod.name + ": privaloma nurodyti datą ir šaltinį.");
              }
            }
          }
        }
      }
    }

    if (catalog.foilOverrides && typeof catalog.foilOverrides === "object") {
      for (const slug of Object.keys(catalog.foilOverrides)) {
        const variants = catalog.foilOverrides[slug] || {};
        for (const vKey of Object.keys(variants)) {
          const volMap = variants[vKey] || {};
          for (const vol of Object.keys(volMap)) {
            if (!isValidQty(Number(vol)) || !isValidPrice(volMap[vol])) {
              errors.push("Aukso folija (" + slug + ", " + vol + "): neteisinga kaina arba tiražas.");
            }
          }
        }
      }
    }

    return errors;
  }

  // ==================== DRAFT STATE & UNDO MANAGER ====================

  function createDraftManager(baseCatalog) {
    const original = deepClone(baseCatalog);
    let draft = deepClone(baseCatalog);
    const history = []; // Undo stack of { description, snapshot }

    function pushUndo(description) {
      history.push({
        description: description || "Kainos pakeitimas",
        snapshot: deepClone(draft),
      });
      if (history.length > 100) history.shift();
    }

    function undoLast() {
      if (!history.length) return { undone: false, description: null };
      const prev = history.pop();
      draft = prev.snapshot;
      return { undone: true, description: prev.description };
    }

    function resetAll() {
      if (!history.length && computeDiff().length === 0) return false;
      pushUndo("Atstatyti visi juodraščio pakeitimai");
      draft = deepClone(original);
      return true;
    }

    function setIndigoFlyerPrice(variantId, qtyIdx, newVal) {
      const v = (draft.standartineSpauda.products.flyers.variants || []).find((x) => x.id === variantId);
      if (!v || qtyIdx < 0 || qtyIdx >= v.prices.length) return false;
      if (v.prices[qtyIdx] === newVal) return false;
      pushUndo("Skrajutės " + v.label + " (" + draft.standartineSpauda.products.flyers.volumes[qtyIdx] + " vnt.)");
      v.prices[qtyIdx] = newVal;
      return true;
    }

    function setIndigoCardPrice(group, key, qtyIdx, newVal) {
      const bc = draft.standartineSpauda.products.business_cards;
      let arr = null;
      let label = "";
      if (group === "base") {
        arr = bc.base_prices[key];
        label = "Vizitinės " + key;
      } else if (group === "lamination" || group === "uv3d") {
        arr = bc.addons[group][key] && bc.addons[group][key].prices;
        label = "Vizitinės " + (bc.addons[group][key] ? bc.addons[group][key].label : key);
      } else if (group === "rounding") {
        arr = bc.addons.rounding.prices;
        label = "Vizitinės kampų apvalinimas";
      }
      if (!arr || qtyIdx < 0 || qtyIdx >= arr.length || arr[qtyIdx] === newVal) return false;
      pushUndo(label + " (" + bc.volumes[qtyIdx] + " vnt.)");
      arr[qtyIdx] = newVal;
      return true;
    }

    function setIndigoLetterheadPrice(qtyIdx, newVal) {
      const lh = draft.standartineSpauda.products.letterheads;
      if (qtyIdx < 0 || qtyIdx >= lh.prices.length || lh.prices[qtyIdx] === newVal) return false;
      pushUndo("Firminiai blankai (" + lh.volumes[qtyIdx] + " vnt.)");
      lh.prices[qtyIdx] = newVal;
      return true;
    }

    function setUv3dPrice(thicknessId, qtyIdx, newVal) {
      const th = (draft.uv3dLakavimas.thicknesses || []).find((x) => x.id === thicknessId);
      if (!th || qtyIdx < 0 || qtyIdx >= th.prices.length || th.prices[qtyIdx] === newVal) return false;
      pushUndo("3D UV A3 " + th.short + " (" + draft.uv3dLakavimas.volumes[qtyIdx] + " lapų)");
      th.prices[qtyIdx] = newVal;
      return true;
    }

    function setSirmaPrice(productId, variantId, entryIdx, newVal, editedDate) {
      const prod = (draft.sirmaKainos.products || []).find((p) => p.id === productId);
      const variant = prod && (prod.variants || []).find((v) => v.id === variantId);
      const entry = variant && variant.entries && variant.entries[entryIdx];
      if (!entry || entry.priceNet === newVal) return false;
      pushUndo(prod.name + " · " + (entry.dimsCm || entry.format) + " (" + entry.qty + " vnt.)");
      entry.priceNet = newVal;
      if (editedDate) entry.checkedAt = editedDate;
      return true;
    }

    function addQuoteOnlyPrice(productId, rec) {
      const prod = (draft.sirmaKainos.products || []).find((p) => p.id === productId);
      if (!prod) return { ok: false, error: "Gaminys nerastas." };
      const qty = Number(rec.qty);
      const priceNet = Number(rec.priceNet);
      const format = String(rec.format || "").trim();
      const paper = String(rec.paper || "").trim();
      const color = String(rec.color || "4+0").trim();
      const checkedAt = String(rec.checkedAt || "").trim();
      const source = String(rec.source || "").trim();
      const areaM2 = rec.areaM2 != null && rec.areaM2 !== "" ? Number(rec.areaM2) : null;

      if (!format) return { ok: false, error: "Įveskite formatą arba dydį." };
      if (!paper) return { ok: false, error: "Įveskite popierių arba medžiagą." };
      if (!isValidQty(qty)) return { ok: false, error: "Tiražas turi būti teigiamas skaičius." };
      if (!isValidPrice(priceNet)) return { ok: false, error: "Kaina (be PVM) negali būti neigiama ar tuščia." };
      if (!checkedAt) return { ok: false, error: "Nurodykite tikrinimo datą (YYYY-MM-DD)." };
      if (!source) return { ok: false, error: "Nurodykite kainos šaltinį (pvz., URL arba vidinis kainynas)." };

      pushUndo("Pridėta kaina: " + prod.name + " (" + format + ", " + qty + ")");

      prod.hasPublicPrices = true;
      prod.mode = "qty_tiers";
      prod.checkedAt = checkedAt;
      if (source.startsWith("http")) prod.url = source;
      if (!Array.isArray(prod.variants)) prod.variants = [];

      const varKey = (format + "_" + paper + "_" + color).toLowerCase().replace(/[^a-z0-9]+/g, "_");
      let variant = prod.variants.find((v) => v.format === format && v.paper === paper && v.color === color);
      if (!variant) {
        variant = {
          id: prod.id + "_" + varKey,
          formatId: format.replace(/\s+/g, "_"),
          format,
          paper,
          color,
          entries: [],
        };
        prod.variants.push(variant);
      }

      const newEntry = {
        product: prod.name,
        format,
        paper,
        color,
        qty,
        unit: prod.unitLabel || "vnt.",
        priceNet: Math.round((priceNet + Number.EPSILON) * 100) / 100,
        checkedAt,
        url: source.startsWith("http") ? source : prod.url || "https://www.sirma.lt/",
        source,
      };
      if (areaM2 && areaM2 > 0) newEntry.areaM2 = areaM2;

      const existingIdx = variant.entries.findIndex((e) => Number(e.qty) === qty);
      if (existingIdx >= 0) variant.entries[existingIdx] = newEntry;
      else variant.entries.push(newEntry);

      variant.entries.sort((a, b) => a.qty - b.qty);
      if (!prod.defaultSelection) {
        prod.defaultSelection = { formatId: variant.formatId, paper, color };
        prod.defaultQty = qty;
      }

      // Keep summary counts accurate
      if (draft.sirmaKainos.summary) {
        const priced = draft.sirmaKainos.products.filter((p) => p.hasPublicPrices).length;
        draft.sirmaKainos.summary.pricedProducts = priced;
        draft.sirmaKainos.summary.quoteOnlyProducts = draft.sirmaKainos.products.length - priced;
      }

      return { ok: true };
    }

    function setFoilOverridePrice(slug, variantKey, volume, newVal, originalVal) {
      if (!draft.foilOverrides) draft.foilOverrides = {};
      if (!draft.foilOverrides[slug]) draft.foilOverrides[slug] = {};
      if (!draft.foilOverrides[slug][variantKey]) draft.foilOverrides[slug][variantKey] = {};
      const volKey = String(volume);
      const cur = draft.foilOverrides[slug][variantKey][volKey];
      if (cur === newVal) return false;
      pushUndo("Aukso folija " + slug + " (" + volKey + " vnt.)");
      if (originalVal != null && Math.abs(newVal - originalVal) < 0.0001) {
        delete draft.foilOverrides[slug][variantKey][volKey];
        if (!Object.keys(draft.foilOverrides[slug][variantKey]).length) {
          delete draft.foilOverrides[slug][variantKey];
        }
        if (!Object.keys(draft.foilOverrides[slug]).length) {
          delete draft.foilOverrides[slug];
        }
      } else {
        draft.foilOverrides[slug][variantKey][volKey] = newVal;
      }
      return true;
    }

    function revertSingleDiff(diffItem) {
      if (!diffItem) return false;
      if (diffItem.kind === "indigo_flyer") {
        return setIndigoFlyerPrice(diffItem.variantId, diffItem.qtyIdx, diffItem.oldVal);
      }
      if (diffItem.kind === "indigo_card") {
        return setIndigoCardPrice(diffItem.group, diffItem.key, diffItem.qtyIdx, diffItem.oldVal);
      }
      if (diffItem.kind === "indigo_lh") {
        return setIndigoLetterheadPrice(diffItem.qtyIdx, diffItem.oldVal);
      }
      if (diffItem.kind === "uv3d") {
        return setUv3dPrice(diffItem.thicknessId, diffItem.qtyIdx, diffItem.oldVal);
      }
      if (diffItem.kind === "sirma_price") {
        return setSirmaPrice(diffItem.productId, diffItem.variantId, diffItem.entryIdx, diffItem.oldVal);
      }
      if (diffItem.kind === "foil_override") {
        return setFoilOverridePrice(
          diffItem.slug,
          diffItem.variantKey,
          diffItem.volume,
          diffItem.oldVal,
          diffItem.oldVal
        );
      }
      return false;
    }

    // Compute "Sena vs. Nauja" diff list between original and draft
    function computeDiff() {
      const diffs = [];

      // 1. Indigo flyers
      const oFly = original.standartineSpauda && original.standartineSpauda.products.flyers;
      const dFly = draft.standartineSpauda && draft.standartineSpauda.products.flyers;
      if (oFly && dFly) {
        for (let vi = 0; vi < dFly.variants.length; vi++) {
          const ov = oFly.variants[vi];
          const dv = dFly.variants[vi];
          for (let qi = 0; qi < dv.prices.length; qi++) {
            if (ov.prices[qi] !== dv.prices[qi]) {
              diffs.push({
                kind: "indigo_flyer",
                section: "Indigo PRO (2025-02-26)",
                label: "Skrajutės · " + dv.label + " · " + dFly.volumes[qi] + " vnt.",
                variantId: dv.id,
                qtyIdx: qi,
                oldVal: ov.prices[qi],
                newVal: dv.prices[qi],
              });
            }
          }
        }
      }

      // 2. Indigo business cards
      const oBc = original.standartineSpauda && original.standartineSpauda.products.business_cards;
      const dBc = draft.standartineSpauda && draft.standartineSpauda.products.business_cards;
      if (oBc && dBc) {
        for (const side of Object.keys(dBc.base_prices)) {
          for (let qi = 0; qi < dBc.volumes.length; qi++) {
            if (oBc.base_prices[side][qi] !== dBc.base_prices[side][qi]) {
              diffs.push({
                kind: "indigo_card",
                section: "Indigo PRO (2025-02-26)",
                label: "Vizitinės " + side + " · " + dBc.volumes[qi] + " vnt.",
                group: "base",
                key: side,
                qtyIdx: qi,
                oldVal: oBc.base_prices[side][qi],
                newVal: dBc.base_prices[side][qi],
              });
            }
          }
        }
        for (const grp of ["lamination", "uv3d"]) {
          for (const key of Object.keys(dBc.addons[grp])) {
            for (let qi = 0; qi < dBc.volumes.length; qi++) {
              const ov = oBc.addons[grp][key].prices[qi];
              const dv = dBc.addons[grp][key].prices[qi];
              if (ov !== dv) {
                diffs.push({
                  kind: "indigo_card",
                  section: "Indigo PRO (2025-02-26)",
                  label: "Vizitinės · " + dBc.addons[grp][key].label + " · " + dBc.volumes[qi] + " vnt.",
                  group: grp,
                  key,
                  qtyIdx: qi,
                  oldVal: ov,
                  newVal: dv,
                });
              }
            }
          }
        }
        for (let qi = 0; qi < dBc.volumes.length; qi++) {
          if (oBc.addons.rounding.prices[qi] !== dBc.addons.rounding.prices[qi]) {
            diffs.push({
              kind: "indigo_card",
              section: "Indigo PRO (2025-02-26)",
              label: "Vizitinės · Kampų apvalinimas · " + dBc.volumes[qi] + " vnt.",
              group: "rounding",
              key: "rounding",
              qtyIdx: qi,
              oldVal: oBc.addons.rounding.prices[qi],
              newVal: dBc.addons.rounding.prices[qi],
            });
          }
        }
      }

      // 3. Indigo letterheads
      const oLh = original.standartineSpauda && original.standartineSpauda.products.letterheads;
      const dLh = draft.standartineSpauda && draft.standartineSpauda.products.letterheads;
      if (oLh && dLh) {
        for (let qi = 0; qi < dLh.prices.length; qi++) {
          if (oLh.prices[qi] !== dLh.prices[qi]) {
            diffs.push({
              kind: "indigo_lh",
              section: "Indigo PRO (2025-02-26)",
              label: "Firminiai blankai A4 · " + dLh.volumes[qi] + " vnt.",
              qtyIdx: qi,
              oldVal: oLh.prices[qi],
              newVal: dLh.prices[qi],
            });
          }
        }
      }

      // 4. 3D UV A3
      const oUv = original.uv3dLakavimas;
      const dUv = draft.uv3dLakavimas;
      if (oUv && dUv) {
        for (let ti = 0; ti < dUv.thicknesses.length; ti++) {
          const ot = oUv.thicknesses[ti];
          const dt = dUv.thicknesses[ti];
          for (let qi = 0; qi < dt.prices.length; qi++) {
            if (ot.prices[qi] !== dt.prices[qi]) {
              diffs.push({
                kind: "uv3d",
                section: "3D UV A3",
                label: "3D UV A3 " + dt.short + " · " + dUv.volumes[qi] + " lapų",
                thicknessId: dt.id,
                qtyIdx: qi,
                oldVal: ot.prices[qi],
                newVal: dt.prices[qi],
              });
            }
          }
        }
      }

      // 5. Sirma.lt edits & added quote-only prices
      const oProds = (original.sirmaKainos && original.sirmaKainos.products) || [];
      const dProds = (draft.sirmaKainos && draft.sirmaKainos.products) || [];
      const oById = Object.fromEntries(oProds.map((p) => [p.id, p]));
      for (const dp of dProds) {
        const op = oById[dp.id];
        if (!op) continue;
        for (const dv of dp.variants || []) {
          const ov = (op.variants || []).find((v) => v.id === dv.id);
          for (let ei = 0; ei < (dv.entries || []).length; ei++) {
            const de = dv.entries[ei];
            const oe = ov && ov.entries ? ov.entries[ei] : null;
            if (!oe) {
              diffs.push({
                kind: "sirma_added",
                section: "Pridėta kaina",
                label: dp.name + " · " + (de.dimsCm || de.format) + " · " + de.qty + " " + (de.unit || "vnt."),
                productId: dp.id,
                oldVal: null,
                newVal: de.priceNet,
                source: de.source || de.url,
                checkedAt: de.checkedAt,
              });
            } else if (oe.priceNet !== de.priceNet) {
              diffs.push({
                kind: "sirma_price",
                section: "sirma.lt",
                label: dp.name + " · " + (de.dimsCm || de.format) + " (" + dv.color + ") · " + de.qty + " vnt.",
                productId: dp.id,
                variantId: dv.id,
                entryIdx: ei,
                oldVal: oe.priceNet,
                newVal: de.priceNet,
              });
            }
          }
        }
      }

      // 6. Foil overrides
      const oFoil = original.foilOverrides || {};
      const dFoil = draft.foilOverrides || {};
      const slugs = new Set([...Object.keys(oFoil), ...Object.keys(dFoil)]);
      for (const slug of slugs) {
        const ovMap = oFoil[slug] || {};
        const dvMap = dFoil[slug] || {};
        const vKeys = new Set([...Object.keys(ovMap), ...Object.keys(dvMap)]);
        for (const vk of vKeys) {
          const oVols = ovMap[vk] || {};
          const dVols = dvMap[vk] || {};
          const vols = new Set([...Object.keys(oVols), ...Object.keys(dVols)]);
          for (const vol of vols) {
            if (oVols[vol] !== dVols[vol]) {
              diffs.push({
                kind: "foil_override",
                section: "Aukso folija",
                label: slug + " · " + vol + " vnt.",
                slug,
                variantKey: vk,
                volume: Number(vol),
                oldVal: oVols[vol] ?? null,
                newVal: dVols[vol] ?? null,
              });
            }
          }
        }
      }

      return diffs;
    }

    function round2(n) {
      return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    }

    function applyAiDraftChanges(changes, summaryLabel) {
      const check = validateAiDraftChanges(draft, changes);
      if (!check.ok) {
        return { ok: false, error: check.errors[0], errors: check.errors };
      }
      if (!check.validChanges.length) {
        return { ok: false, error: "AI nepateikė jokių naujų kainų pakeitimų." };
      }

      const today = new Date().toISOString().slice(0, 10);
      pushUndo("AI juodraštis: " + (summaryLabel || check.validChanges.length + " pozic."));

      let appliedCount = 0;
      for (const ch of check.validChanges) {
        const val = round2(ch.newVal);
        if (ch.kind === "indigo_flyer") {
          const v = draft.standartineSpauda.products.flyers.variants.find((x) => x.id === ch.variantId);
          if (v && v.prices[ch.qtyIdx] !== val) {
            v.prices[ch.qtyIdx] = val;
            appliedCount++;
          }
        } else if (ch.kind === "indigo_card") {
          const bc = draft.standartineSpauda.products.business_cards;
          let arr = null;
          if (ch.group === "base") arr = bc.base_prices[ch.key];
          else if (ch.group === "lamination" || ch.group === "uv3d") arr = bc.addons[ch.group][ch.key].prices;
          else if (ch.group === "rounding") arr = bc.addons.rounding.prices;
          if (arr && arr[ch.qtyIdx] !== val) {
            arr[ch.qtyIdx] = val;
            appliedCount++;
          }
        } else if (ch.kind === "indigo_lh") {
          const lh = draft.standartineSpauda.products.letterheads;
          if (lh.prices[ch.qtyIdx] !== val) {
            lh.prices[ch.qtyIdx] = val;
            appliedCount++;
          }
        } else if (ch.kind === "uv3d") {
          const th = draft.uv3dLakavimas.thicknesses.find((x) => x.id === ch.thicknessId);
          if (th && th.prices[ch.qtyIdx] !== val) {
            th.prices[ch.qtyIdx] = val;
            appliedCount++;
          }
        } else if (ch.kind === "sirma_price") {
          const prod = draft.sirmaKainos.products.find((p) => p.id === ch.productId);
          const variant = prod && prod.variants.find((v) => v.id === ch.variantId);
          const entry = variant && variant.entries[ch.entryIdx];
          if (entry && entry.priceNet !== val) {
            entry.priceNet = val;
            entry.checkedAt = today;
            appliedCount++;
          }
        }
      }

      if (appliedCount === 0) {
        history.pop();
        return { ok: false, error: "Visos AI pasiūlytos kainos jau sutampa su dabartiniu juodraščiu." };
      }

      return { ok: true, appliedCount };
    }

    return {
      getDraft: () => draft,
      getOriginal: () => original,
      getUndoCount: () => history.length,
      undoLast,
      resetAll,
      setIndigoFlyerPrice,
      setIndigoCardPrice,
      setIndigoLetterheadPrice,
      setUv3dPrice,
      setSirmaPrice,
      addQuoteOnlyPrice,
      setFoilOverridePrice,
      applyAiDraftChanges,
      revertSingleDiff,
      computeDiff,
    };
  }

  // ==================== NETWORK SYNC (CLOUDFLARE WORKER + FALLBACK) ====================

  async function fetchWithTimeout(fetchFn, url, options, timeoutMs) {
    const ms = timeoutMs || DEFAULT_TIMEOUT_MS;
    if (typeof AbortController === "undefined") {
      return fetchFn(url, options);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetchFn(url, { ...(options || {}), signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function loadLocalSavedSnapshot() {
    try {
      const liveRaw = localStorage.getItem(LOCAL_LIVE_KEY);
      const backupRaw = localStorage.getItem(LOCAL_BACKUP_KEY);
      return {
        live: liveRaw ? JSON.parse(liveRaw) : null,
        backup: backupRaw ? JSON.parse(backupRaw) : null,
      };
    } catch (_) {
      return { live: null, backup: null };
    }
  }

  function saveLocalSnapshot(catalog, updatedBy, note) {
    const cur = loadLocalSavedSnapshot();
    let backupMeta = cur.backup ? cur.backup.meta : null;
    if (cur.live && cur.live.catalog) {
      localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(cur.live));
      backupMeta = cur.live.meta || null;
    }
    const prevVer = cur.live && cur.live.meta ? Number(cur.live.meta.version || 0) : 0;
    const meta = {
      version: prevVer + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || "Vietinis redaktorius",
      note: note || "Išsaugota naršyklėje",
    };
    localStorage.setItem(LOCAL_LIVE_KEY, JSON.stringify({ catalog, meta }));
    return { ok: true, mode: "local", meta, backupMeta };
  }

  function restoreLocalSnapshot(restoredBy) {
    const cur = loadLocalSavedSnapshot();
    if (!cur.backup || !cur.backup.catalog) {
      return { ok: false, error: "Vietinės ankstesnės versijos (backup) nėra." };
    }
    if (cur.live && cur.live.catalog) {
      localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(cur.live));
    }
    const prevVer = cur.live && cur.live.meta ? Number(cur.live.meta.version || 0) : 0;
    const meta = {
      version: prevVer + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: restoredBy || "Vietinis redaktorius",
      restoredFrom: cur.backup.meta ? cur.backup.meta.updatedAt : "",
      note: "Atkurta ankstesnė vietinė versija",
    };
    localStorage.setItem(LOCAL_LIVE_KEY, JSON.stringify({ catalog: cur.backup.catalog, meta }));
    return {
      ok: true,
      mode: "local",
      catalog: cur.backup.catalog,
      meta,
      backupMeta: cur.live ? cur.live.meta : null,
    };
  }

  async function loadCatalog(opts) {
    const o = opts || {};
    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(window) : null);
    const apiBase = getApiBase(o.apiBase);

    if (apiBase && fetchFn) {
      try {
        const resp = await fetchWithTimeout(
          fetchFn,
          apiBase + "/api/catalog",
          { method: "GET", headers: { Accept: "application/json" } },
          o.timeoutMs || DEFAULT_TIMEOUT_MS
        );
        if (resp && resp.ok) {
          const data = await resp.json();
          if (data && data.ok && data.catalog) {
            return {
              source: "remote",
              apiBase,
              catalog: data.catalog,
              meta: data.meta || null,
              backupMeta: data.backupMeta || null,
              statusLabel:
                "Bendras kainoraštis · atnaujinta " +
                formatTimestampLt(data.meta && data.meta.updatedAt),
            };
          }
          // Worker reachable, KV empty yet -> use static local JSON but note server connected
          return {
            source: "remote_empty",
            apiBase,
            catalog: null,
            meta: null,
            backupMeta: data ? data.backupMeta || null : null,
            statusLabel: "Bendras serveris prijungtas (dar nepublikuota)",
          };
        }
      } catch (_) {
        // Fall through cleanly to local copy
      }
    }

    // Fallback: local browser snapshot (if saved offline) or static JSON files
    const localSnap = o.skipLocalStorage ? { live: null, backup: null } : loadLocalSavedSnapshot();
    if (localSnap.live && localSnap.live.catalog) {
      return {
        source: "local_override",
        apiBase,
        catalog: localSnap.live.catalog,
        meta: localSnap.live.meta || null,
        backupMeta: localSnap.backup ? localSnap.backup.meta : null,
        statusLabel:
          "Vietinė kopija (neprisijungta prie serverio) · " +
          formatTimestampLt(localSnap.live.meta && localSnap.live.meta.updatedAt),
      };
    }

    return {
      source: "local",
      apiBase,
      catalog: null,
      meta: null,
      backupMeta: null,
      statusLabel: "Vietinė kopija (neprisijungta prie serverio)",
    };
  }

  async function verifyAdminPassword(password, opts) {
    const o = opts || {};
    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(window) : null);
    const apiBase = getApiBase(o.apiBase);

    if (!apiBase || !fetchFn) {
      return { ok: false, offline: true, error: "Cloudflare Worker adresas nesukonfigūruotas." };
    }
    try {
      const resp = await fetchWithTimeout(
        fetchFn,
        apiBase + "/api/auth/verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Password": String(password || ""),
          },
          body: "{}",
        },
        o.timeoutMs || 5000
      );
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return {
          ok: true,
          backupMeta: data.backupMeta || null,
          aiConfigured: Boolean(data.aiConfigured),
          aiProvider: data.aiProvider || null,
        };
      }
      return { ok: false, status: resp.status, error: data.error || "Neteisingas slaptažodis." };
    } catch (_) {
      return {
        ok: false,
        offline: true,
        error: "Nepavyko pasiekti serverio (" + apiBase + ").",
      };
    }
  }

  async function saveCatalog(catalog, password, updatedBy, opts) {
    const o = opts || {};
    const errors = validateCatalogPayload(catalog);
    if (errors.length) {
      return { ok: false, error: errors[0], errors };
    }

    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(window) : null);
    const apiBase = getApiBase(o.apiBase);

    if (o.localOnly || !apiBase || !fetchFn) {
      return saveLocalSnapshot(catalog, updatedBy, o.note);
    }

    try {
      const resp = await fetchWithTimeout(
        fetchFn,
        apiBase + "/api/catalog",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Password": String(password || ""),
          },
          body: JSON.stringify({
            catalog,
            updatedBy: updatedBy || "Administratorius",
            note: o.note || "Kainoraščio atnaujinimas",
          }),
        },
        o.timeoutMs || 8000
      );
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return {
          ok: true,
          mode: "remote",
          meta: data.meta,
          backupMeta: data.backupMeta || null,
        };
      }
      return {
        ok: false,
        status: resp.status,
        error: data.error || "Nepavyko išsaugoti serveryje (HTTP " + resp.status + ").",
      };
    } catch (_) {
      return {
        ok: false,
        offline: true,
        error: "Serveris nepasiekiamas. Galite atsisiųsti JSON kopiją arba išsaugoti vietoje.",
      };
    }
  }

  async function restoreCatalog(password, restoredBy, opts) {
    const o = opts || {};
    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(window) : null);
    const apiBase = getApiBase(o.apiBase);

    if (o.localOnly || !apiBase || !fetchFn) {
      return restoreLocalSnapshot(restoredBy);
    }

    try {
      const resp = await fetchWithTimeout(
        fetchFn,
        apiBase + "/api/catalog/restore",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Password": String(password || ""),
          },
          body: JSON.stringify({ updatedBy: restoredBy || "Administratorius" }),
        },
        o.timeoutMs || 8000
      );
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return {
          ok: true,
          mode: "remote",
          catalog: data.catalog,
          meta: data.meta,
          backupMeta: data.backupMeta || null,
        };
      }
      return {
        ok: false,
        status: resp.status,
        error: data.error || "Nepavyko atkurti ankstesnės versijos.",
      };
    } catch (_) {
      return { ok: false, offline: true, error: "Serveris nepasiekiamas." };
    }
  }

  function downloadCatalogBackupJson(catalog, meta) {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const payload = {
      exportedAt: new Date().toISOString(),
      meta: meta || null,
      catalog,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "indigo-pro-kainorastis-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ==================== AI DRAFT VALIDATION & REQUEST (DATA-ONLY) ====================

  const ALLOWED_AI_CHANGE_KINDS = new Set([
    "indigo_flyer",
    "indigo_card",
    "indigo_lh",
    "uv3d",
    "sirma_price",
  ]);

  function validateAiDraftChanges(catalog, changes) {
    const errors = [];
    const validChanges = [];
    if (!Array.isArray(changes)) {
      return { ok: false, errors: ["AI pakeitimų sąrašas privalo būti masyvas."], validChanges: [] };
    }

    const std = catalog && catalog.standartineSpauda && catalog.standartineSpauda.products;
    const uv = catalog && catalog.uv3dLakavimas;
    const sirmaProds = (catalog && catalog.sirmaKainos && catalog.sirmaKainos.products) || [];

    for (let i = 0; i < changes.length; i++) {
      const ch = changes[i];
      if (!ch || typeof ch !== "object") {
        errors.push("Pakeitimas #" + (i + 1) + ": neteisingas įrašas.");
        continue;
      }
      if (!ALLOWED_AI_CHANGE_KINDS.has(ch.kind)) {
        errors.push(
          "Neleidžiamas pakeitimo tipas („" +
            String(ch.kind || "") +
            "“). AI gali keisti tik kainoraščio kainas, ne kodą ar formules."
        );
        continue;
      }
      const newVal = Number(ch.newVal);
      if (!isValidPrice(newVal)) {
        errors.push(
          (ch.label || ch.kind) + ": AI pasiūlė neigiamą arba neteisingą kainą (" + ch.newVal + ")."
        );
        continue;
      }

      if (ch.kind === "indigo_flyer") {
        const v = std && std.flyers && (std.flyers.variants || []).find((x) => x.id === ch.variantId);
        const qi = Number(ch.qtyIdx);
        if (!v || !Number.isInteger(qi) || qi < 0 || qi >= v.prices.length) {
          errors.push("Skrajutės: nerasta pozicija (" + ch.variantId + ").");
          continue;
        }
        validChanges.push({ ...ch, qtyIdx: qi, oldVal: v.prices[qi], newVal });
      } else if (ch.kind === "indigo_card") {
        const bc = std && std.business_cards;
        const qi = Number(ch.qtyIdx);
        let arr = null;
        if (bc) {
          if (ch.group === "base") arr = bc.base_prices && bc.base_prices[ch.key];
          else if (ch.group === "lamination" || ch.group === "uv3d") {
            arr = bc.addons && bc.addons[ch.group] && bc.addons[ch.group][ch.key] && bc.addons[ch.group][ch.key].prices;
          } else if (ch.group === "rounding") {
            arr = bc.addons && bc.addons.rounding && bc.addons.rounding.prices;
          }
        }
        if (!arr || !Number.isInteger(qi) || qi < 0 || qi >= arr.length) {
          errors.push("Vizitinės: nerasta pozicija (" + ch.group + "/" + ch.key + ").");
          continue;
        }
        validChanges.push({ ...ch, qtyIdx: qi, oldVal: arr[qi], newVal });
      } else if (ch.kind === "indigo_lh") {
        const lh = std && std.letterheads;
        const qi = Number(ch.qtyIdx);
        if (!lh || !Number.isInteger(qi) || qi < 0 || qi >= lh.prices.length) {
          errors.push("Firminiai blankai: nerasta pozicija.");
          continue;
        }
        validChanges.push({ ...ch, qtyIdx: qi, oldVal: lh.prices[qi], newVal });
      } else if (ch.kind === "uv3d") {
        const th = uv && (uv.thicknesses || []).find((x) => x.id === ch.thicknessId);
        const qi = Number(ch.qtyIdx);
        if (!th || !Number.isInteger(qi) || qi < 0 || qi >= th.prices.length) {
          errors.push("3D UV lakavimas: nerasta pozicija (" + ch.thicknessId + ").");
          continue;
        }
        validChanges.push({ ...ch, qtyIdx: qi, oldVal: th.prices[qi], newVal });
      } else if (ch.kind === "sirma_price") {
        const prod = sirmaProds.find((p) => p.id === ch.productId && p.hasPublicPrices);
        const variant = prod && (prod.variants || []).find((v) => v.id === ch.variantId);
        const ei = Number(ch.entryIdx);
        const entry = variant && Number.isInteger(ei) && ei >= 0 ? variant.entries[ei] : null;
        if (!entry) {
          errors.push("sirma.lt: nerastas įrašas (" + ch.productId + ").");
          continue;
        }
        validChanges.push({ ...ch, entryIdx: ei, oldVal: entry.priceNet, newVal });
      }
    }

    return { ok: errors.length === 0, errors, validChanges };
  }

  async function requestAiDraft(prompt, catalog, password, opts) {
    const o = opts || {};
    const cleanPrompt = String(prompt || "").trim();
    if (!cleanPrompt) {
      return { ok: false, error: "Įveskite trumpą komandą AI asistentui." };
    }

    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(window) : null);
    const apiBase = getApiBase(o.apiBase);

    if (!apiBase || !fetchFn) {
      return {
        ok: false,
        unconfigured: true,
        error:
          "AI asistentas laukia Cloudflare Worker adreso ir AI API rakto nustatymo. Rankinis redagavimas ir juodraštis veikia įprastai.",
      };
    }

    try {
      const resp = await fetchWithTimeout(
        fetchFn,
        apiBase + "/api/assistant/draft",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Password": String(password || ""),
          },
          body: JSON.stringify({
            prompt: cleanPrompt,
            catalog,
            partnerDiscountPct: o.partnerDiscountPct != null ? Number(o.partnerDiscountPct) : 50,
            costPct: o.costPct != null ? Number(o.costPct) : 60,
          }),
        },
        o.timeoutMs || 20000
      );
      const data = await resp.json().catch(() => ({}));

      if (resp.status === 404 || (resp.status === 503 && data && data.configured === false)) {
        return {
          ok: false,
          unconfigured: true,
          status: resp.status,
          error:
            (data && data.error) ||
            "AI asistentas laukia Cloudflare Worker nustatymo (POST /api/assistant/draft ir AI API rakto). Rankinis redagavimas ir juodraštis veikia įprastai.",
        };
      }

      if (!resp.ok || !data || !data.ok) {
        return {
          ok: false,
          blocked: Boolean(data && data.blocked),
          status: resp.status,
          error: (data && data.error) || "AI užklausa nepavyko (HTTP " + resp.status + ").",
        };
      }

      const changes = Array.isArray(data.changes) ? data.changes : [];
      const validation = validateAiDraftChanges(catalog, changes);
      if (!validation.ok) {
        return {
          ok: false,
          validationErrors: validation.errors,
          error: "AI juodraštis atmestas validacijos metu: " + validation.errors[0],
        };
      }

      return {
        ok: true,
        provider: data.provider || null,
        summary: data.summary || "AI juodraštis paruoštas.",
        changes: validation.validChanges,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        auditFindings: Array.isArray(data.auditFindings) ? data.auditFindings : [],
        auditFindingsTotal: Number(data.auditFindingsTotal || 0),
      };
    } catch (_) {
      return {
        ok: false,
        offline: true,
        error:
          "Nepavyko pasiekti Cloudflare Worker AI asistento (" +
          apiBase +
          "). Rankinis redagavimas ir juodraštis veikia įprastai.",
      };
    }
  }

  // ==================== IMPROVEMENT HANDOFF TO ANTIGRAVITY ====================

  function getGithubRepo(explicitRepo) {
    if (explicitRepo != null) return String(explicitRepo).trim();
    if (typeof window !== "undefined" && window.INDIGO_GITHUB_REPO) {
      return String(window.INDIGO_GITHUB_REPO).trim();
    }
    return "";
  }

  function buildImprovementRequest(fields) {
    const f = fields || {};
    const description = String(f.description || "").trim();
    if (!description) {
      return { ok: false, error: "Įrašykite pageidaujamo pakeitimo aprašymą." };
    }

    const windowLabel = String(f.windowLabel || "Visi langai / Bendra sąsaja").trim();
    const productName = String(f.productName || "—").trim();
    const requestType = String(f.requestType || "Nauja funkcija / UI pakeitimas").trim();
    const screenshotNote = String(f.screenshotNote || "").trim();
    const reporter = String(f.reporter || "").trim();
    const pageUrl = String(f.pageUrl || (typeof window !== "undefined" ? window.location.href : "")).trim();
    const viewport =
      String(f.viewport || (typeof window !== "undefined" ? window.innerWidth + "×" + window.innerHeight + " px" : "")).trim();
    const dateStr = new Date().toISOString().slice(0, 16).replace("T", " ");

    const title = "[Indigo PRO tobulinimas] " + windowLabel + (productName && productName !== "—" ? " · " + productName : "");

    const lines = [
      "INDIGO PRO · TOBULINIMO UŽKLAUSA (ANTIGRAVITY)",
      "Data: " + dateStr,
      "Tipas: " + requestType,
      "Langas: " + windowLabel,
      "Gaminys / skiltis: " + productName,
    ];
    if (reporter) lines.push("Siūlo: " + reporter);
    if (viewport) lines.push("Ekranas: " + viewport);
    if (pageUrl) lines.push("Nuoroda: " + pageUrl);
    lines.push("", "Aprašymas:", description);
    if (screenshotNote) {
      lines.push("", "Ekrano nuotraukos pastaba:", screenshotNote);
    }
    lines.push(
      "",
      "Pastaba: kodo, dizaino, PVM ir formulių pakeitimai atliekami tik per Antigravity / GitHub (ne naršyklėje)."
    );

    const text = lines.join("\n");
    const repo = getGithubRepo(f.githubRepo);
    const githubIssueUrl = repo
      ? "https://github.com/" +
        repo +
        "/issues/new?title=" +
        encodeURIComponent(title) +
        "&body=" +
        encodeURIComponent(text)
      : "";

    return { ok: true, title, text, githubIssueUrl };
  }

  root.IndigoSync = {
    getApiBase,
    setApiBase,
    getGithubRepo,
    formatTimestampLt,
    validateCatalogPayload,
    validateAiDraftChanges,
    createDraftManager,
    loadCatalog,
    verifyAdminPassword,
    saveCatalog,
    restoreCatalog,
    requestAiDraft,
    buildImprovementRequest,
    downloadCatalogBackupJson,
    saveLocalSnapshot,
    restoreLocalSnapshot,
  };
})(typeof window !== "undefined" ? window : globalThis);
