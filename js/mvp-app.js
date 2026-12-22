(function () {
  "use strict";

  const E = window.IndigoEngine;

  const STORAGE_KEYS = {
    foil: "indigo_mvp2_settings_foil",
    exact: "indigo_mvp2_settings_standard",
    market: "indigo_mvp2_settings_market",
  };

  const DEFAULT_SETTINGS = {
    foil: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 100, costManual: 0 },
    exact: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 55, costManual: 0 },
    market: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 55, costManual: 0 },
  };

  function loadSettings(bucket) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS[bucket]);
      if (raw) return { ...DEFAULT_SETTINGS[bucket], ...JSON.parse(raw) };
    } catch (_e) {}
    return { ...DEFAULT_SETTINGS[bucket] };
  }

  function saveSettings(bucket, settings) {
    try {
      localStorage.setItem(STORAGE_KEYS[bucket], JSON.stringify(settings));
    } catch (_e) {}
  }

  const state = {
    category: "all", // 'all' | 'print' | 'outdoor' | 'foil_ready'
    search: "",
    productId: "flyers",
    layer: "standard", // 'standard' | 'uv3d' | 'foil'
    selectedVolume: 1000,
    shopsExpanded: false,
    productConfigs: {
      flyers: { format: "A5", color: "4+4", folding: "none", tech: "digital", uvThickness: "61mic" },
      cards: { color: "4+4", lamination: "none", uv3d: "none", rounding: false, tech: "digital" },
      folded_flyers: { variantId: "A4_4_4_folded", color: "4+4", tech: "digital", uvThickness: "61mic" },
      letterheads: { variantId: "A4_90", tech: "digital" },
      posters: { variantId: "A3", tech: "digital", widthCm: 70, heightCm: 100 },
      invitations: { variantId: "std_A6", color: "4+4", tech: "digital", uvThickness: "61mic" },
      postcards: { variantId: "A6", color: "4+4", tech: "digital", uvThickness: "61mic" },
      folders: { variantId: "crease_2", color: "4+0", tech: "offset" },
      uv3d_service: { uvThickness: "61mic" },
      calendars: { variantId: "wall_2027_3part", tech: "digital" },
      catalogs: { variantId: "A5", pages: 24, tech: "digital" },
      booklets: { variantId: "A5", pages: 12, tech: "digital" },
      notepads: { variantId: "A6_50", tech: "offset" },
      stickers: { variantId: "paper", tech: "digital" },
      canvas: { variantId: "framed_3cm", tech: "wide_format", widthCm: 60, heightCm: 90 },
      banners: { variantId: "pvc_510", tech: "wide_format", widthCm: 150, heightCm: 300 },
      flags: { variantId: "classic_115", tech: "wide_format", widthCm: 100, heightCm: 200 },
      vinyl_stickers: { variantId: "pvc_std", tech: "wide_format", widthCm: 150, heightCm: 100 },
      plotter_cutting: { variantId: "oracal_color", tech: "wide_format", widthCm: 100, heightCm: 100 },
    },
    foilParamsBySlug: {},
    customQtys: {},
    settingsByBucket: {
      foil: loadSettings("foil"),
      exact: loadSettings("exact"),
      market: loadSettings("market"),
    },
    activeBucket: "exact",
    cache: {},
    fallbackBundlePromise: null,
    currentOfferCtx: null,
  };

  for (const fp of E.FOIL_PRODUCTS) {
    state.foilParamsBySlug[fp.slug] = { ...fp.defaults };
  }

  const dom = {
    headerConfidence: document.getElementById("headerConfidence"),
    headerMeta: document.getElementById("headerMeta"),
    catFilters: document.getElementById("catFilters"),
    productSearchInput: document.getElementById("productSearchInput"),
    productStrip: document.getElementById("productStrip"),
    configPanel: document.getElementById("configPanel"),
    internalBar: document.getElementById("internalBar"),
    coeffInput: document.getElementById("coeffInput"),
    discountInput: document.getElementById("discountInput"),
    costInput: document.getElementById("costInput"),
    gbbBox: document.getElementById("gbbBox"),
    gbbSub: document.getElementById("gbbSub"),
    gbbGrid: document.getElementById("gbbGrid"),
    marketStats: document.getElementById("marketStats"),
    marketPos: document.getElementById("marketPos"),
    btnToggleShops: document.getElementById("btnToggleShops"),
    marketShopsWrap: document.getElementById("marketShopsWrap"),
    marketShopsBody: document.getElementById("marketShopsBody"),
    customQtyForm: document.getElementById("customQtyForm"),
    customQtyInput: document.getElementById("customQtyInput"),
    customQtyErr: document.getElementById("customQtyErr"),
    internalColHead: document.getElementById("internalColHead"),
    tierList: document.getElementById("tierList"),
    footerProdLine: document.getElementById("footerProdLine"),
    footerSpecLine: document.getElementById("footerSpecLine"),
    footerNet: document.getElementById("footerNet"),
    footerVat: document.getElementById("footerVat"),
    footerGross: document.getElementById("footerGross"),
    footerMargin: document.getElementById("footerMargin"),
    btnCopyOffer: document.getElementById("btnCopyOffer"),
    btnCopyLink: document.getElementById("btnCopyLink"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove("is-visible"), 2200);
  }

  function getProdMeta(pid) {
    return E.CATALOG_PRODUCTS.find((p) => p.id === (pid || state.productId)) || E.CATALOG_PRODUCTS[0];
  }

  function getFoilMeta(slug) {
    return E.FOIL_PRODUCTS.find((p) => p.slug === slug) || E.FOIL_PRODUCTS[0];
  }

  function currentContextKey() {
    return state.productId + ":" + state.layer;
  }

  function getCustomQtys() {
    return state.customQtys[currentContextKey()] || [];
  }

  function loadLocalFallbackBundle() {
    if (window.INDIGO_MVP_BUNDLE) return Promise.resolve(window.INDIGO_MVP_BUNDLE);
    if (!state.fallbackBundlePromise) {
      state.fallbackBundlePromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "data/local-fallback-bundle.js";
        script.onload = () =>
          window.INDIGO_MVP_BUNDLE
            ? resolve(window.INDIGO_MVP_BUNDLE)
            : reject(new Error("Nepavyko užkrauti lokalaus duomenų paketo."));
        script.onerror = () => reject(new Error("Nepavyko įkelti data/local-fallback-bundle.js"));
        document.head.appendChild(script);
      });
    }
    return state.fallbackBundlePromise;
  }

  async function fetchJson(fileName) {
    if (state.cache[fileName]) return state.cache[fileName];
    const url = "data/" + fileName;
    try {
      const resp = await fetch(url, { cache: "no-cache" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const data = await resp.json();
      state.cache[fileName] = data;
      return data;
    } catch (_err) {
      const bundle = await loadLocalFallbackBundle();
      const key = fileName.replace(/\.json$/, "");
      if (!bundle[key]) throw new Error("Nerastas kainynas: " + fileName);
      state.cache[fileName] = bundle[key];
      return bundle[key];
    }
  }

  function buildFormatSvg(code) {
    const meta = E.FORMAT_META[code];
    if (!meta) {
      return '<svg width="24" height="30" viewBox="0 0 24 30" fill="none" aria-hidden="true"><rect x="2" y="2" width="20" height="26" rx="1.5" stroke="currentColor" stroke-width="1.6"/></svg>';
    }
    if (meta.kind === "folder") {
      return (
        '<svg width="28" height="32" viewBox="0 0 30 34" fill="none" aria-hidden="true">' +
        '<path d="M4 3h16l6 5v23H4V3z" stroke="currentColor" stroke-width="1.6"/>' +
        '<path d="M4 22h16v9" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/>' +
        "</svg>"
      );
    }
    const maxSide = 30;
    const scale = maxSide / Math.max(meta.w, meta.h);
    const rw = Math.max(12, Math.round(meta.w * scale));
    const rh = Math.max(10, Math.round(meta.h * scale));
    const vw = rw + 4;
    const vh = rh + 4;
    return (
      '<svg width="' + vw + '" height="' + vh + '" viewBox="0 0 ' + vw + " " + vh + '" fill="none" aria-hidden="true">' +
      '<rect x="2" y="2" width="' + rw + '" height="' + rh + '" rx="1.5" stroke="currentColor" stroke-width="1.6"/>' +
      "</svg>"
    );
  }

  function syncInternalBarUI() {
    const s = state.settingsByBucket[state.activeBucket];
    dom.coeffInput.value = Number(s.coeff).toFixed(2);
    dom.discountInput.value = String(s.discountPct);
    dom.costInput.value = String(s.costMode === "manual" ? s.costManual : s.costPct);

    dom.internalBar.querySelectorAll("[data-coeff]").forEach((btn) => {
      btn.classList.toggle("is-active", Math.abs(Number(btn.dataset.coeff) - Number(s.coeff)) < 0.001);
    });
    dom.internalBar.querySelectorAll("[data-discount]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.discount) === Number(s.discountPct));
    });
    dom.internalBar.querySelectorAll("[data-cost-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.costMode === s.costMode);
    });
  }

  function renderCatalogStrip() {
    dom.catFilters.querySelectorAll("[data-cat]").forEach((btn) => {
      const active = btn.dataset.cat === state.category;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const q = state.search.trim().toLowerCase();
    const filtered = E.CATALOG_PRODUCTS.filter((p) => {
      if (state.category === "print" && p.category !== "print") return false;
      if (state.category === "outdoor" && p.category !== "outdoor") return false;
      if (state.category === "foil_ready" && !p.foilSlug) return false;
      if (q) {
        const hay = (p.name + " " + (p.keywords || "")).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      dom.productStrip.innerHTML = '<span style="font-size:12.5px;color:var(--ink-muted);">Gaminių pagal paiešką nerasta.</span>';
      return;
    }

    dom.productStrip.innerHTML = filtered
      .map((p) => {
        const active = p.id === state.productId;
        return (
          '<button type="button" class="prod-pill' +
          (active ? " is-active" : "") +
          '" data-prod-id="' +
          p.id +
          '" role="radio" aria-checked="' +
          active +
          '">' +
          (p.foilSlug ? '<span class="prod-dot" title="Palaiko aukso foliją"></span>' : "") +
          p.name +
          "</button>"
        );
      })
      .join("");
  }

  function renderLayerSwitcherHtml(prodMeta) {
    if (!prodMeta.layers || prodMeta.layers.length <= 1) return "";
    const metaInfo = {
      standard: {
        name: "Standartinė spauda",
        source: prodMeta.exactKey ? "Tikslus kainynas" : "Rinkos orientyras",
      },
      uv3d: {
        name: "+ 3D UV lakas",
        source: prodMeta.id === "cards" ? "Tikslus kainynas (44 mic)" : "Su A3 3D UV baze",
      },
      foil: {
        name: "+ Aukso folija",
        source: "Folijos bazė (Chroma)",
      },
    };

    return (
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Apdailos sluoksnis</h2><span class="block-hint">Perjungiama 1 paspaudimu</span></div>' +
      '<div class="layer-grid" role="radiogroup" aria-label="Apdailos sluoksnis">' +
      prodMeta.layers
        .map((ly) => {
          const active = ly === state.layer;
          const info = metaInfo[ly] || { name: ly, source: "" };
          return (
            '<button type="button" class="layer-card' +
            (active ? " is-active" : "") +
            '" data-layer="' +
            ly +
            '" role="radio" aria-checked="' +
            active +
            '">' +
            '<span class="layer-name">' +
            info.name +
            "</span>" +
            '<span class="layer-source">' +
            info.source +
            "</span>" +
            "</button>"
          );
        })
        .join("") +
      "</div></div>"
    );
  }

  function renderTechSelectorHtml(prodMeta, currentTech) {
    if (!prodMeta.technologies || prodMeta.technologies.length <= 1) return "";
    return (
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Spaudos technologija</h2></div>' +
      '<div class="option-grid" role="radiogroup" aria-label="Spaudos technologija">' +
      prodMeta.technologies
        .map((tid) => {
          const t = E.TECHNOLOGIES[tid];
          const active = currentTech === tid;
          return (
            '<button type="button" class="opt-card' +
            (active ? " is-active" : "") +
            '" data-cfg-key="tech" data-cfg-val="' +
            tid +
            '" role="radio" aria-checked="' +
            active +
            '">' +
            '<span class="opt-card-title">' +
            t.label +
            "</span>" +
            '<span class="opt-card-sub">' +
            t.leadTime +
            "</span>" +
            "</button>"
          );
        })
        .join("") +
      "</div></div>"
    );
  }

  function renderAreaControlsHtml(prodMeta, cfg) {
    const w = Math.max(5, Number(cfg.widthCm) || prodMeta.defaultWidthCm || 100);
    const h = Math.max(5, Number(cfg.heightCm) || prodMeta.defaultHeightCm || 100);
    const areaM2 = (w * h) / 10000;
    const needsWeld =
      prodMeta.maxSeamlessWidthCm &&
      Math.min(w, h) > prodMeta.maxSeamlessWidthCm;

    return (
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Matmenys ir plotas (m²)</h2><span class="block-hint">' +
      (prodMeta.maxSeamlessWidthCm ? "Spaudos plotis iki 1,6 m be suvirinimo" : "Automatinis m² skaičiavimas") +
      "</span></div>" +
      '<div class="area-presets">' +
      (prodMeta.areaPresets || [])
        .map(
          (pr) =>
            '<button type="button" class="mini-btn' +
            (w === pr.w && h === pr.h ? " is-active" : "") +
            '" data-area-w="' +
            pr.w +
            '" data-area-h="' +
            pr.h +
            '">' +
            pr.label +
            "</button>"
        )
        .join("") +
      "</div>" +
      '<div class="area-grid">' +
      '<div class="area-field"><label for="widthCmInput">Plotis (cm)</label><input type="number" id="widthCmInput" min="5" max="3000" step="1" value="' +
      w +
      '"></div>' +
      '<div class="area-field"><label for="heightCmInput">Aukštis (cm)</label><input type="number" id="heightCmInput" min="5" max="3000" step="1" value="' +
      h +
      '"></div>' +
      '<div class="area-total-pill">' +
      areaM2.toFixed(2).replace(".", ",") +
      " m²</div>" +
      "</div>" +
      (needsWeld
        ? '<div class="tech-warn">Abu matmenys viršija 160 cm (1,6 m) — gamyboje reikalingas tento suvirinimas.</div>'
        : "") +
      "</div>"
    );
  }

  function renderFoilConfigBlocks(prodMeta, foilMeta, foilDataset) {
    const activeParams = state.foilParamsBySlug[foilMeta.slug];
    const groups = E.getFoilOptionGroups(foilDataset, foilMeta.paramOrder, activeParams);
    let html = renderLayerSwitcherHtml(prodMeta);

    for (const grp of groups) {
      const isFormat =
        grp.key === "paperFormat" ||
        grp.key === "paperFormatFolded" ||
        grp.key === "folderFormat" ||
        grp.key === "planoFormat";

      html += '<div class="config-block">';
      html +=
        '<div class="block-head"><h2 class="block-title">' +
        grp.label +
        '</h2><span class="block-hint">' +
        grp.options.filter((o) => !o.disabled).length +
        " galimi</span></div>";

      if (isFormat) {
        html += '<div class="format-grid" role="radiogroup" aria-label="' + grp.label + '">';
        for (const opt of grp.options) {
          const fm = E.FORMAT_META[opt.value] || { name: opt.label, dims: "" };
          html +=
            '<button type="button" class="format-card' +
            (opt.active ? " is-active" : "") +
            '" data-foil-key="' +
            grp.key +
            '" data-foil-val="' +
            opt.value +
            '"' +
            (opt.disabled ? " disabled" : "") +
            ' role="radio" aria-checked="' +
            opt.active +
            '">' +
            '<div class="format-svg-box">' +
            buildFormatSvg(opt.value) +
            "</div>" +
            '<span class="format-name">' +
            fm.name +
            "</span>" +
            '<span class="format-dims">' +
            fm.dims +
            "</span></button>";
        }
        html += "</div>";
      } else {
        const gridClass =
          grp.key === "color" || grp.key === "foil"
            ? "option-grid cols-2"
            : grp.key === "varnish"
            ? "option-grid cols-3"
            : "option-grid";
        html += '<div class="' + gridClass + '" role="radiogroup" aria-label="' + grp.label + '">';
        for (const opt of grp.options) {
          html +=
            '<button type="button" class="opt-card' +
            (opt.active ? " is-active" : "") +
            '" data-foil-key="' +
            grp.key +
            '" data-foil-val="' +
            opt.value +
            '"' +
            (opt.disabled ? " disabled" : "") +
            ' role="radio" aria-checked="' +
            opt.active +
            '"><span class="opt-card-title">' +
            opt.label +
            "</span></button>";
        }
        html += "</div>";
      }
      html += "</div>";
    }

    html +=
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Aukso folija</h2><span class="block-hint">Folijos bazė (Chroma)</span></div>' +
      '<div class="fixed-spec-bar"><span>Selektyvi aukso folija</span><strong>1+0 (vienpusė)</strong></div>' +
      '<p class="tech-note">' +
      foilMeta.note +
      "</p></div>";

    return html;
  }

  function renderUvThicknessBlockHtml(uvData, currentThickness, noteOverride) {
    return (
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">3D UV lako storis (A3 bazė)</h2><span class="block-hint">1+0 · iki 10 % ploto</span></div>' +
      '<div class="option-grid" role="radiogroup" aria-label="3D UV lako storis">' +
      uvData.thicknesses
        .map((th) => {
          const active = th.id === currentThickness;
          return (
            '<button type="button" class="opt-card' +
            (active ? " is-active" : "") +
            '" data-cfg-key="uvThickness" data-cfg-val="' +
            th.id +
            '" role="radio" aria-checked="' +
            active +
            '"><span class="opt-card-title">' +
            th.label +
            '</span><span class="opt-card-sub">nuo ' +
            E.formatEur(th.prices[0]) +
            " / A3</span></button>"
          );
        })
        .join("") +
      "</div>" +
      '<p class="tech-note">' +
      (noteOverride || uvData.conditions + ".") +
      "</p></div>"
    );
  }

  /**
   * Computes current product's tiers, config HTML, market context, and Good/Better/Best options.
   */
  async function computeActiveProductView(changedFoilKey) {
    const prodMeta = getProdMeta(state.productId);
    if (!prodMeta.layers.includes(state.layer)) {
      state.layer = prodMeta.layers[0];
    }

    const [stdData, uvData, shopsData] = await Promise.all([
      fetchJson("standartine-spauda.json"),
      fetchJson("3d-uv-lakavimas.json"),
      fetchJson("spaustuves-lt.json"),
    ]);

    const cfg = state.productConfigs[prodMeta.id] || {};
    let foilDataset = null;
    if (prodMeta.foilSlug) {
      // Load foil JSON when foil layer active OR for Good/Better/Best preview
      foilDataset = await fetchJson(prodMeta.foilSlug + ".json");
    }

    let tiers = [];
    let configHtml = "";
    let confidence = E.CONFIDENCE.MARKET;
    let summaryParts = [];
    let specLines = [];
    let marketCtx = { qty: state.selectedVolume, tech: cfg.tech || prodMeta.defaultTech, layer: state.layer };
    let headerMetaText = "";

    // CASE 1: GOLD FOIL LAYER (any of the 7 foil-supported products)
    if (state.layer === "foil" && prodMeta.foilSlug && foilDataset) {
      const foilMeta = getFoilMeta(prodMeta.foilSlug);
      const rec = E.reconcileFoilSelection(
        foilDataset,
        foilMeta.paramOrder,
        state.foilParamsBySlug[foilMeta.slug],
        changedFoilKey
      );
      state.foilParamsBySlug[foilMeta.slug] = rec.params;
      tiers = E.getFoilTiers(foilDataset, rec.item);
      confidence = E.CONFIDENCE.FOIL;
      state.activeBucket = "foil";
      configHtml = renderFoilConfigBlocks(prodMeta, foilMeta, foilDataset);

      summaryParts = foilMeta.paramOrder.map((k) => E.getValueLabel(k, rec.params[k]));
      summaryParts.push("Aukso folija 1+0");
      specLines = foilMeta.paramOrder.map(
        (k) => (E.PARAM_LABELS[k] || k) + ": " + E.getValueLabel(k, rec.params[k])
      );
      specLines.push("Aukso folija: selektyvi 1+0 (vienpusė)");
      marketCtx = {
        ...marketCtx,
        layer: "foil",
        sides: rec.params.color === "4-0" ? "4+0" : "4+4",
        format:
          rec.params.paperFormat === "format-a3-pion"
            ? "A3"
            : rec.params.paperFormat === "format-a4-pion"
            ? "A4"
            : rec.params.paperFormat === "format-a6-pion"
            ? "A6"
            : "A5",
      };
      headerMetaText = foilMeta.id + " · " + foilDataset.total_variants + " variantų · EUR be PVM";
    }
    // CASE 2: STANDALONE 3D UV SERVICE (A3 exact price list)
    else if (prodMeta.id === "uv3d_service") {
      const comp = E.computeUv3dProduct(uvData, cfg.uvThickness || "61mic");
      tiers = comp.tiers;
      confidence = E.CONFIDENCE.EXACT;
      state.activeBucket = "exact";
      configHtml =
        renderUvThicknessBlockHtml(uvData, comp.thickness.id) +
        '<div class="config-block"><div class="fixed-spec-bar"><span>Formatas</span><strong>A3 lakštas · 1+0 (vienpusis)</strong></div></div>';
      summaryParts = comp.summaryParts;
      specLines = [
        "Formatas: A3 lakštas, 1+0 (vienpusis)",
        "Lako storis: " + comp.thickness.label,
        "Techninės sąlygos: " + comp.conditions,
      ];
      marketCtx = { ...marketCtx, variantFactor: comp.thickness.prices[4] / 50 };
      headerMetaText = "3D UV A3 kainynas · EUR be PVM";
    }
    // CASE 3: BUSINESS CARDS (standard or +3D UV layer -> exact price list unless silkscreen)
    else if (prodMeta.id === "cards") {
      if (state.layer === "uv3d" && cfg.uv3d === "none") cfg.uv3d = "1+0";
      if (state.layer === "standard" && cfg.uv3d !== "none") cfg.uv3d = "none";

      const isSilk = cfg.tech === "silkscreen";
      const comp = E.computeStandardProduct(stdData, "business_cards", cfg);
      const rc = comp.resolvedConfig;
      Object.assign(cfg, rc);

      if (isSilk) {
        tiers = E.computeMarketTiers(shopsData, prodMeta, {
          sides: rc.color,
          tech: "silkscreen",
          layer: state.layer,
        });
        confidence = E.CONFIDENCE.MARKET;
        state.activeBucket = "market";
      } else {
        tiers = comp.tiers;
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
      }

      const prod = stdData.products.business_cards;
      configHtml =
        renderLayerSwitcherHtml(prodMeta) +
        renderTechSelectorHtml(prodMeta, cfg.tech) +
        '<div class="config-block"><div class="fixed-spec-bar"><span>90 × 50 mm · 350 g kreidinis silk</span><strong>' +
        (isSilk ? "4–5 d. d." : comp.leadTime) +
        "</strong></div></div>" +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>' +
        '<div class="option-grid cols-2">' +
        ["4+4", "4+0"]
          .map(
            (c) =>
              '<button type="button" class="opt-card' +
              (rc.color === c ? " is-active" : "") +
              '" data-cfg-key="color" data-cfg-val="' +
              c +
              '"><span class="opt-card-title">' +
              (c === "4+4" ? "4+4 dvipusė spalvota" : "4+0 vienpusė spalvota") +
              "</span></button>"
          )
          .join("") +
        "</div></div>" +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Laminavimas 1+1</h2><span class="block-hint">Su priedu: 3–4 d. d.</span></div>' +
        '<div class="option-grid cols-3">' +
        Object.entries(prod.addons.lamination)
          .map(
            ([k, obj]) =>
              '<button type="button" class="opt-card' +
              (rc.lamination === k ? " is-active" : "") +
              '" data-cfg-key="lamination" data-cfg-val="' +
              k +
              '"><span class="opt-card-title">' +
              obj.label +
              "</span></button>"
          )
          .join("") +
        "</div></div>" +
        (state.layer === "uv3d"
          ? '<div class="config-block"><div class="block-head"><h2 class="block-title">3D UV lakas (44 mic)</h2></div>' +
            '<div class="option-grid cols-2">' +
            ["1+0", "1+1"]
              .map(
                (u) =>
                  '<button type="button" class="opt-card' +
                  (rc.uv3d === u ? " is-active" : "") +
                  '" data-cfg-key="uv3d" data-cfg-val="' +
                  u +
                  '"><span class="opt-card-title">3D UV 44 mic (' +
                  u +
                  ")</span></button>"
              )
              .join("") +
            "</div></div>"
          : "") +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Kampų apvalinimas</h2></div>' +
        '<div class="option-grid cols-2">' +
        [
          { val: "false", title: "Standartiniai kampai" },
          { val: "true", title: "Kampų apvalinimas" },
        ]
          .map(
            (o) =>
              '<button type="button" class="opt-card' +
              (String(rc.rounding) === o.val ? " is-active" : "") +
              '" data-cfg-key="rounding" data-cfg-val="' +
              o.val +
              '"><span class="opt-card-title">' +
              o.title +
              "</span></button>"
          )
          .join("") +
        "</div></div>";

      summaryParts = comp.summaryParts;
      specLines = [
        "Formatas ir popierius: 90 × 50 mm, 350 g kreidinis silk",
        "Spalvingumas: " + rc.color,
      ];
      if (rc.lamination !== "none") specLines.push("Laminavimas: " + prod.addons.lamination[rc.lamination].label);
      if (rc.uv3d !== "none") specLines.push("3D UV lakas: " + prod.addons.uv3d[rc.uv3d].label);
      if (rc.rounding) specLines.push("Papildomai: Kampų apvalinimas");
      marketCtx = { ...marketCtx, sides: rc.color, tech: cfg.tech, layer: state.layer };
      headerMetaText = isSilk ? "Šilkografija · Rinkos orientyras" : "Vizitinių kainynas (2025-02-26) · EUR be PVM";
    }
    // CASE 4: FLYERS (exact 130 g table + optional 3D UV sheet add-on)
    else if (prodMeta.id === "flyers") {
      const comp = E.computeStandardProduct(stdData, "flyers", cfg);
      const rc = comp.resolvedConfig;
      Object.assign(cfg, rc);

      if (state.layer === "uv3d") {
        const perA3 = prodMeta.sheetYieldPerA3[rc.format] || 4;
        tiers = comp.tiers.map((t) => ({
          ...t,
          basePrice: E.round2(t.basePrice + E.estimateUv3dAddonFromSheets(uvData, t.volume, perA3, cfg.uvThickness)),
          leadTime: "3–4 d. d.",
          confidence: E.CONFIDENCE.EXACT,
          cheaperHint: null,
        }));
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
      } else {
        tiers = comp.tiers;
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
      }

      configHtml =
        renderLayerSwitcherHtml(prodMeta) +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas</h2><span class="block-hint">130 g kreidinis popierius</span></div>' +
        '<div class="format-grid">' +
        ["A6", "A5", "A4", "A3"]
          .map((f) => {
            const fm = E.FORMAT_META[f];
            const active = rc.format === f;
            return (
              '<button type="button" class="format-card' +
              (active ? " is-active" : "") +
              '" data-cfg-key="format" data-cfg-val="' +
              f +
              '"><div class="format-svg-box">' +
              buildFormatSvg(f) +
              '</div><span class="format-name">' +
              fm.name +
              '</span><span class="format-dims">' +
              fm.dims +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>" +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>' +
        '<div class="option-grid cols-2">' +
        ["4+4", "4+0"]
          .map((c) => {
            const disabled = !comp.validColors.includes(c);
            const active = rc.color === c;
            return (
              '<button type="button" class="opt-card' +
              (active ? " is-active" : "") +
              '" data-cfg-key="color" data-cfg-val="' +
              c +
              '"' +
              (disabled ? " disabled" : "") +
              '><span class="opt-card-title">' +
              (c === "4+4" ? "4+4 dvipusė spalvota" : "4+0 vienpusė spalvota") +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>" +
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Lenkimas</h2><span class="block-hint">Tik A4 4+4</span></div>' +
        '<div class="option-grid cols-2">' +
        [
          { val: "none", title: "Be lenkimo" },
          { val: "1_2_folds", title: "1 arba 2 lenkimai" },
        ]
          .map((o) => {
            const disabled = !comp.validFoldings.includes(o.val);
            const active = rc.folding === o.val;
            return (
              '<button type="button" class="opt-card' +
              (active ? " is-active" : "") +
              '" data-cfg-key="folding" data-cfg-val="' +
              o.val +
              '"' +
              (disabled ? " disabled" : "") +
              '><span class="opt-card-title">' +
              o.title +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>" +
        (state.layer === "uv3d"
          ? renderUvThicknessBlockHtml(
              uvData,
              cfg.uvThickness || "61mic",
              "Pridedamas A3 3D UV lakavimas pagal tiražui reikalingą A3 lakštų kiekį."
            )
          : "");

      summaryParts = comp.summaryParts.slice();
      if (state.layer === "uv3d") summaryParts.push("3D UV " + (cfg.uvThickness || "61mic"));
      specLines = [
        "Formatas: " + comp.summaryParts[0],
        "Popierius: " + comp.summaryParts[1],
        "Spalvingumas: " + rc.color,
        "Lenkimas: " + comp.summaryParts[3],
      ];
      if (state.layer === "uv3d") specLines.push("Apdaila: 3D UV lakas (" + (cfg.uvThickness || "61mic") + ", 1+0)");
      marketCtx = { ...marketCtx, format: rc.format, sides: rc.color, folding: rc.folding, layer: state.layer };
      headerMetaText = "Skrajučių kainynas (2025-02-26) · EUR be PVM";
    }
    // CASE 5: FOLDED FLYERS, LETTERHEADS, POSTERS & ALL OTHER CATALOG PRODUCTS (EXACT + MARKET)
    else {
      const variants = prodMeta.variants || [];
      const activeVar = variants.find((v) => v.id === cfg.variantId) || variants[0] || { id: "default", name: prodMeta.name, factor: 1.0 };
      cfg.variantId = activeVar.id;

      const useArea = prodMeta.unitMode === "m2" || Boolean(activeVar.useArea);
      const wCm = Math.max(5, Number(cfg.widthCm) || prodMeta.defaultWidthCm || 100);
      const hCm = Math.max(5, Number(cfg.heightCm) || prodMeta.defaultHeightCm || 100);
      const areaM2 = useArea ? (wCm * hCm) / 10000 : 1.0;

      // Check if an exact price-list table applies!
      if (prodMeta.id === "folded_flyers" && activeVar.id === "A4_4_4_folded") {
        const comp = E.computeStandardProduct(stdData, "flyers", { format: "A4", color: "4+4", folding: "1_2_folds" });
        tiers =
          state.layer === "uv3d"
            ? comp.tiers.map((t) => ({
                ...t,
                basePrice: E.round2(t.basePrice + E.estimateUv3dAddonFromSheets(uvData, t.volume, 2, cfg.uvThickness)),
                leadTime: "3–4 d. d.",
                confidence: E.CONFIDENCE.EXACT,
              }))
            : comp.tiers;
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
        headerMetaText = "Lankstinukų A4 kainynas (2025-02-26) · EUR be PVM";
      } else if (prodMeta.id === "letterheads" && activeVar.id === "A4_90") {
        const comp = E.computeStandardProduct(stdData, "letterheads", {});
        tiers = comp.tiers;
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
        headerMetaText = "Blankų A4 90 g kainynas (2025-02-26) · EUR be PVM";
      } else if (prodMeta.id === "posters" && activeVar.id === "A3" && cfg.tech !== "wide_format") {
        const comp = E.computeStandardProduct(stdData, "flyers", { format: "A3", color: "4+0", folding: "none" });
        // Prepend small digital runs (1, 10, 50) marked as Market + exact 100–10000 marked as Exact
        const smallTiers = [1, 10, 50].map((qty) => {
          const bm = E.computeMarketBenchmark(shopsData, "posters", { qty, variantFactor: 1.0, tech: "digital" });
          return {
            volume: qty,
            basePrice: bm.median,
            productionType: "Skaitmeninė",
            leadTime: "1–2 d. d.",
            confidence: E.CONFIDENCE.MARKET,
            interpolated: false,
          };
        });
        tiers = smallTiers.concat(comp.tiers);
        confidence = E.CONFIDENCE.EXACT;
        state.activeBucket = "exact";
        headerMetaText = "Plakatai A3 (100+ tikslus kainynas, 1–50 orientyras)";
      } else {
        marketCtx = {
          variantFactor: activeVar.factor || 1.0,
          sides: cfg.color || "4+4",
          tech: cfg.tech || prodMeta.defaultTech,
          pages: cfg.pages || prodMeta.defaultPages || 16,
          areaM2,
          useArea,
          layer: state.layer,
        };
        tiers = E.computeMarketTiers(shopsData, prodMeta, marketCtx);
        if (state.layer === "uv3d") {
          tiers = tiers.map((t) => ({
            ...t,
            basePrice: E.round2(t.basePrice + E.estimateUv3dAddonFromSheets(uvData, t.volume, 4, cfg.uvThickness)),
            leadTime: "3–4 d. d.",
          }));
        }
        confidence = E.CONFIDENCE.MARKET;
        state.activeBucket = "market";
        headerMetaText = "Rinkos orientyras (14 LT spaustuvių mediana) · EUR be PVM";
      }

      // Build configurator HTML
      configHtml = renderLayerSwitcherHtml(prodMeta) + renderTechSelectorHtml(prodMeta, cfg.tech || prodMeta.defaultTech);

      if (variants.length) {
        configHtml +=
          '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas / Variantas</h2><span class="block-hint">' +
          variants.length +
          " var.</span></div>" +
          '<div class="format-grid">' +
          variants
            .map((v) => {
              const active = v.id === activeVar.id;
              return (
                '<button type="button" class="format-card' +
                (active ? " is-active" : "") +
                '" data-cfg-key="variantId" data-cfg-val="' +
                v.id +
                '"><div class="format-svg-box">' +
                buildFormatSvg(v.svg || "A4") +
                '</div><span class="format-name">' +
                v.name +
                '</span><span class="format-dims">' +
                (v.dims || "") +
                "</span></button>"
              );
            })
            .join("") +
          "</div></div>";
      }

      if (prodMeta.hasPages) {
        const activePages = cfg.pages || prodMeta.defaultPages;
        configHtml +=
          '<div class="config-block"><div class="block-head"><h2 class="block-title">Puslapių skaičius</h2></div>' +
          '<div class="option-grid">' +
          prodMeta.pageOptions
            .map(
              (pg) =>
                '<button type="button" class="opt-card' +
                (activePages === pg ? " is-active" : "") +
                '" data-cfg-key="pages" data-cfg-val="' +
                pg +
                '"><span class="opt-card-title">' +
                pg +
                " psl.</span></button>"
            )
            .join("") +
          "</div></div>";
      }

      if (useArea) {
        configHtml += renderAreaControlsHtml(prodMeta, cfg);
      }

      if (state.layer === "uv3d") {
        configHtml += renderUvThicknessBlockHtml(
          uvData,
          cfg.uvThickness || "61mic",
          "Pridedamas A3 3D UV lakavimas pagal tiražo A3 lakštų kiekį."
        );
      }

      summaryParts = [activeVar.name];
      if (prodMeta.hasPages) summaryParts.push((cfg.pages || prodMeta.defaultPages) + " psl.");
      if (useArea) summaryParts.push(wCm + " × " + hCm + " cm (" + areaM2.toFixed(2).replace(".", ",") + " m²)");
      if (state.layer === "uv3d") summaryParts.push("3D UV " + (cfg.uvThickness || "61mic"));

      specLines = ["Variantas: " + activeVar.name];
      if (prodMeta.hasPages) specLines.push("Apimtis: " + (cfg.pages || prodMeta.defaultPages) + " psl.");
      if (useArea) specLines.push("Matmenys: " + wCm + " × " + hCm + " cm (" + areaM2.toFixed(2).replace(".", ",") + " m²)");
      if (state.layer === "uv3d") specLines.push("Apdaila: 3D UV lakas (" + (cfg.uvThickness || "61mic") + ", 1+0)");

      marketCtx = {
        variantFactor: activeVar.factor || 1.0,
        sides: cfg.color || "4+4",
        tech: cfg.tech || prodMeta.defaultTech,
        pages: cfg.pages || prodMeta.defaultPages || 16,
        areaM2,
        useArea,
        layer: state.layer,
      };
    }

    return {
      prodMeta,
      stdData,
      uvData,
      shopsData,
      foilDataset,
      tiers,
      configHtml,
      confidence,
      summaryParts,
      specLines,
      marketCtx,
      headerMetaText,
    };
  }

  /**
   * Builds Good / Better / Best comparison strip for the active volume.
   */
  function renderGoodBetterBest(view, activeTier) {
    const prod = view.prodMeta;
    if (!prod.layers || prod.layers.length < 2 || !activeTier) {
      dom.gbbBox.classList.add("is-hidden");
      return;
    }

    const qty = activeTier.volume;
    const cfg = state.productConfigs[prod.id] || {};
    const cards = [];

    // 1) GOOD (Standartas)
    let stdBase = null;
    let stdQty = qty;
    let stdConf = E.CONFIDENCE.MARKET;
    if (prod.id === "flyers") {
      const comp = E.computeStandardProduct(view.stdData, "flyers", cfg);
      const t = E.interpolateTier(comp.tiers, Math.max(100, Math.min(10000, qty)));
      if (t.tier) { stdBase = t.tier.basePrice; stdQty = t.tier.volume; stdConf = E.CONFIDENCE.EXACT; }
    } else if (prod.id === "cards") {
      const comp = E.computeStandardProduct(view.stdData, "business_cards", { ...cfg, uv3d: "none" });
      const t = E.interpolateTier(comp.tiers, Math.max(100, Math.min(1000, qty)));
      if (t.tier) { stdBase = t.tier.basePrice; stdQty = t.tier.volume; stdConf = E.CONFIDENCE.EXACT; }
    } else if (prod.id === "folded_flyers") {
      const comp = E.computeStandardProduct(view.stdData, "flyers", { format: "A4", color: "4+4", folding: "1_2_folds" });
      const t = E.interpolateTier(comp.tiers, Math.max(100, Math.min(10000, qty)));
      if (t.tier) { stdBase = t.tier.basePrice; stdQty = t.tier.volume; stdConf = E.CONFIDENCE.EXACT; }
    } else {
      const bm = E.computeMarketBenchmark(view.shopsData, prod.id, { ...view.marketCtx, qty, layer: "standard" });
      stdBase = bm.median;
    }

    const stdBucket = stdConf.id === "exact" ? "exact" : "market";
    const stdEval = stdBase != null ? E.evaluatePricing(stdBase, stdQty, state.settingsByBucket[stdBucket]) : null;
    if (stdEval) {
      cards.push({
        tierLabel: "Good",
        layer: "standard",
        name: "Standartas",
        price: stdEval.netPrice,
        qty: stdQty,
        meta: stdConf.label,
      });
    }

    // 2) BETTER (+ 3D UV)
    if (prod.layers.includes("uv3d")) {
      let uvBase = null;
      let uvQty = stdQty;
      let uvMeta = "Su 3D UV laku";
      if (prod.id === "cards") {
        const comp = E.computeStandardProduct(view.stdData, "business_cards", {
          ...cfg,
          uv3d: cfg.uv3d && cfg.uv3d !== "none" ? cfg.uv3d : "1+0",
        });
        const t = E.interpolateTier(comp.tiers, Math.max(100, Math.min(1000, qty)));
        if (t.tier) { uvBase = t.tier.basePrice; uvQty = t.tier.volume; uvMeta = "Tikslus (44 mic)"; }
      } else if (stdBase != null) {
        const perA3 = (prod.sheetYieldPerA3 && prod.sheetYieldPerA3[cfg.format]) || 4;
        uvBase = E.round2(stdBase + E.estimateUv3dAddonFromSheets(view.uvData, stdQty, perA3, cfg.uvThickness || "61mic"));
        uvMeta = "A3 3D UV " + (cfg.uvThickness || "61mic");
      }
      if (uvBase != null) {
        const uvEval = E.evaluatePricing(uvBase, uvQty, state.settingsByBucket[stdBucket]);
        const delta = stdEval ? E.round2(uvEval.netPrice - stdEval.netPrice) : 0;
        cards.push({
          tierLabel: "Better",
          layer: "uv3d",
          name: "+ 3D UV lakas",
          price: uvEval.netPrice,
          qty: uvQty,
          meta: (delta > 0 ? "+" + E.formatEur(delta) + " · " : "") + uvMeta,
        });
      }
    }

    // 3) BEST (+ Aukso folija)
    if (prod.foilSlug && view.foilDataset) {
      const foilMeta = getFoilMeta(prod.foilSlug);
      const previewParams = { ...state.foilParamsBySlug[foilMeta.slug] };
      if (state.layer !== "foil") {
        // Align Good/Better/Best foil preview format & color to active standard spec for apples-to-apples comparison
        if (prod.id === "flyers") {
          const fmtMap = { A6: "format-a6-pion", A5: "format-a5-pion", A4: "format-a4-pion", A3: "format-a3-pion" };
          if (fmtMap[cfg.format]) previewParams.paperFormat = fmtMap[cfg.format];
          previewParams.color = cfg.color === "4+0" ? "4-0" : "4-4";
          previewParams.varnish = "none";
        } else if (prod.id === "cards") {
          previewParams.color = cfg.color === "4+0" ? "4-0" : "4-4";
          previewParams.varnish = "none";
        }
      }
      const rec = E.reconcileFoilSelection(
        view.foilDataset,
        foilMeta.paramOrder,
        previewParams
      );
      const fTiers = E.getFoilTiers(view.foilDataset, rec.item);
      if (fTiers.length) {
        const minF = fTiers[0].volume;
        const maxF = fTiers[fTiers.length - 1].volume;
        const clampedQty = Math.max(minF, Math.min(maxF, qty));
        const ft = E.interpolateTier(fTiers, clampedQty);
        if (ft.tier) {
          const foilEval = E.evaluatePricing(ft.tier.basePrice, clampedQty, state.settingsByBucket.foil);
          const delta = stdEval && clampedQty === stdQty ? E.round2(foilEval.netPrice - stdEval.netPrice) : null;
          cards.push({
            tierLabel: "Best",
            layer: "foil",
            name: "+ Aukso folija",
            price: foilEval.netPrice,
            qty: clampedQty,
            meta:
              clampedQty !== qty
                ? "prie " + E.formatInt(clampedQty) + " vnt."
                : delta != null && delta > 0
                ? "+" + E.formatEur(delta) + " · Soft Skin"
                : "Folijos bazė",
          });
        }
      }
    }

    if (cards.length < 2) {
      dom.gbbBox.classList.add("is-hidden");
      return;
    }

    dom.gbbBox.classList.remove("is-hidden");
    dom.gbbSub.textContent = "Prie " + E.formatInt(qty) + " " + prod.unitLabel + " (EUR be PVM)";
    dom.gbbGrid.style.gridTemplateColumns = "repeat(" + cards.length + ", minmax(0, 1fr))";
    dom.gbbGrid.innerHTML = cards
      .map((c) => {
        const active = c.layer === state.layer;
        return (
          '<button type="button" class="gbb-card' +
          (active ? " is-active" : "") +
          '" data-layer="' +
          c.layer +
          '">' +
          '<span class="gbb-tier-lbl">' +
          c.tierLabel +
          "</span>" +
          '<span class="gbb-name">' +
          c.name +
          "</span>" +
          '<span class="gbb-price">' +
          E.formatEur(c.price) +
          "</span>" +
          '<span class="gbb-meta">' +
          c.meta +
          "</span></button>"
        );
      })
      .join("");
  }

  function renderMarketBenchmark(view, activeTier, activePricing) {
    const bm = E.computeMarketBenchmark(
      view.shopsData,
      view.prodMeta.id,
      { ...view.marketCtx, qty: activeTier.volume },
      activePricing.netPrice
    );

    dom.marketStats.innerHTML =
      '<span class="market-stat"><span class="market-stat-lbl">K_min</span><span class="market-stat-val">' +
      E.formatEur(bm.min) +
      "</span></span>" +
      '<span class="market-stat"><span class="market-stat-lbl">K_vid</span><span class="market-stat-val">' +
      E.formatEur(bm.avg) +
      "</span></span>" +
      '<span class="market-stat"><span class="market-stat-lbl">K_med</span><span class="market-stat-val">' +
      E.formatEur(bm.median) +
      "</span></span>" +
      '<span class="market-stat"><span class="market-stat-lbl">K_max</span><span class="market-stat-val">' +
      E.formatEur(bm.max) +
      "</span></span>";

    dom.marketPos.textContent = bm.positionLabel;
    dom.marketPos.classList.toggle("is-good", bm.positionVsMedianPct <= -5);
    dom.marketPos.classList.toggle("is-high", bm.positionVsMedianPct >= 5);

    dom.btnToggleShops.textContent =
      bm.totalCount + " spaustuvių (" + bm.externalCount + " konk.)" + (state.shopsExpanded ? " ▲" : " ▼");
    dom.btnToggleShops.setAttribute("aria-expanded", String(state.shopsExpanded));
    dom.marketShopsWrap.classList.toggle("is-hidden", !state.shopsExpanded);

    dom.marketShopsBody.innerHTML = bm.shopRows
      .map(
        (s) =>
          '<tr class="' +
          (s.isSelf ? "is-self-row" : "") +
          '">' +
          "<td>" +
          s.name +
          (s.isSelf ? '<span class="self-tag">SAVAS</span>' : "") +
          '<span class="shop-domain">' +
          s.domain +
          " · " +
          s.city +
          "</span></td>" +
          "<td>" +
          s.segment +
          "</td>" +
          '<td><span class="mode-tag">' +
          (s.pricingMode === "exact" ? "Tiksli (exact)" : "Pagal užklausą") +
          "</span></td>" +
          '<td class="num">' +
          s.lastChecked +
          "</td>" +
          '<td class="align-right">' +
          E.formatEur(s.price) +
          "</td></tr>"
      )
      .join("");
  }

  function renderTiersAndFooter(view) {
    const settings = state.settingsByBucket[state.activeBucket];
    const baseTiers = view.tiers.slice();

    const allTiers = baseTiers.slice();
    for (const cq of getCustomQtys()) {
      if (!allTiers.some((t) => t.volume === cq)) {
        const res = E.interpolateTier(baseTiers, cq);
        if (!res.error && res.tier) allTiers.push(res.tier);
      }
    }
    allTiers.sort((a, b) => a.volume - b.volume);

    if (!allTiers.some((t) => t.volume === state.selectedVolume)) {
      const pref = view.prodMeta.defaultVolume;
      state.selectedVolume = allTiers.some((t) => t.volume === pref)
        ? pref
        : allTiers[Math.min(2, allTiers.length - 1)]?.volume || allTiers[0]?.volume;
    }

    const unitSuffix = view.prodMeta.unitLabel === "lapų" ? "lap." : "vnt.";

    dom.tierList.innerHTML = allTiers
      .map((tier) => {
        const pr = E.evaluatePricing(tier.basePrice, tier.volume, settings);
        const active = tier.volume === state.selectedVolume;
        const marginClass = pr.isBelowCost
          ? "margin-warn"
          : pr.marginEur > 0
          ? "margin-ok"
          : "margin-neutral";

        const conf = tier.confidence || view.confidence;
        let line1 = "";
        if (conf.id === "foil") {
          line1 = "Chroma neto: " + E.formatEur(tier.basePrice);
        } else if (tier.uvLabel) {
          line1 = tier.uvLabel;
        } else if (tier.productionType && tier.leadTime) {
          line1 = tier.productionType + " · " + tier.leadTime;
        } else {
          line1 = conf.label;
        }

        const sign = pr.marginEur > 0 ? "+" : "";
        const line2 = pr.isBelowCost
          ? "Žemiau savikainos (" + E.formatEur(pr.marginEur) + ")"
          : "Marža: " + sign + E.formatEur(pr.marginEur) + " (" + pr.marginPct.toFixed(1).replace(".", ",") + " %)";

        let hintHtml = "";
        if (tier.cheaperHint) {
          const tPr = E.evaluatePricing(tier.cheaperHint.targetBasePrice, tier.cheaperHint.targetQty, settings);
          hintHtml =
            '<span class="tier-hint-pill">' +
            E.formatInt(tier.cheaperHint.targetQty) +
            " vnt. ofsetu pigiau (" +
            E.formatEur(tPr.netPrice, tPr.netPrice % 1 === 0 ? 0 : 2) +
            ")</span>";
        } else if (tier.offsetFrom != null && tier.volume === tier.offsetFrom) {
          hintHtml = '<span class="tier-tag">Ofseto lūžis</span>';
        }

        return (
          '<div class="tier-card' +
          (active ? " is-active" : "") +
          (pr.isBelowCost ? " is-below-cost" : "") +
          '" data-tier-vol="' +
          tier.volume +
          '" role="radio" aria-checked="' +
          active +
          '" tabindex="0">' +
          '<div class="tier-col-qty">' +
          '<div class="tier-qty">' +
          E.formatInt(tier.volume) +
          " " +
          view.prodMeta.unitLabel +
          (tier.interpolated
            ? '<button type="button" class="remove-custom-btn" data-remove-qty="' + tier.volume + '" title="Pašalinti">×</button>'
            : "") +
          "</div>" +
          (tier.interpolated ? '<span class="tier-tag">Interpoliuota</span>' : "") +
          hintHtml +
          "</div>" +
          '<div class="tier-col-price">' +
          '<span class="price-main">' +
          E.formatEur(pr.netPrice) +
          "</span>" +
          '<span class="price-vat">(' +
          E.formatEur(pr.grossPrice) +
          " su PVM)</span>" +
          "</div>" +
          '<div class="tier-col-unit"><span class="unit-price">' +
          E.formatUnitEur(pr.unitNet) +
          " / " +
          unitSuffix +
          "</span></div>" +
          '<div class="tier-col-internal">' +
          '<span class="row-conf">' +
          conf.label +
          "</span>" +
          '<span class="internal-line">' +
          line1 +
          "</span>" +
          '<span class="internal-line ' +
          marginClass +
          '">' +
          line2 +
          "</span>" +
          "</div></div>"
        );
      })
      .join("");

    const activeTier = allTiers.find((t) => t.volume === state.selectedVolume) || allTiers[0];
    if (!activeTier) return;
    const activePr = E.evaluatePricing(activeTier.basePrice, activeTier.volume, settings);
    const activeConf = activeTier.confidence || view.confidence;

    // Header confidence pill
    dom.headerConfidence.textContent = activeConf.label;
    dom.headerConfidence.className = "confidence-pill is-" + activeConf.id;
    dom.headerMeta.textContent = view.headerMetaText;

    // Render GBB + Market Benchmark
    renderGoodBetterBest(view, activeTier);
    renderMarketBenchmark(view, activeTier, activePr);

    // Sticky footer
    const layerTag =
      state.layer === "foil" ? " · Aukso folija" : state.layer === "uv3d" && view.prodMeta.id !== "uv3d_service" ? " · 3D UV" : "";
    dom.footerProdLine.textContent =
      view.prodMeta.name +
      layerTag +
      " · " +
      E.formatInt(activeTier.volume) +
      " " +
      view.prodMeta.unitLabel +
      (activeTier.interpolated ? " (interpoliuota)" : "");

    const footerSpecs = view.summaryParts.slice();
    if (activeTier.leadTime) footerSpecs.push((activeTier.productionType ? activeTier.productionType + " · " : "") + activeTier.leadTime);
    footerSpecs.push(activeConf.label);
    dom.footerSpecLine.textContent = footerSpecs.join(" · ");

    dom.footerNet.textContent = E.formatEur(activePr.netPrice);
    dom.footerVat.textContent = E.formatEur(activePr.vatAmount);
    dom.footerGross.textContent = E.formatEur(activePr.grossPrice);

    const sign = activePr.marginEur > 0 ? "+" : "";
    dom.footerMargin.textContent =
      sign + E.formatEur(activePr.marginEur) + " (" + activePr.marginPct.toFixed(1).replace(".", ",") + " %)";
    dom.footerMargin.classList.toggle("is-danger", activePr.isBelowCost);
    dom.footerMargin.classList.toggle("is-ok", !activePr.isBelowCost && activePr.marginEur > 0);

    state.currentOfferCtx = {
      productTitle: view.prodMeta.name + layerTag,
      specLines: view.specLines,
      volume: activeTier.volume,
      unitLabel: view.prodMeta.unitLabel,
      interpolated: Boolean(activeTier.interpolated),
      leadTime: activeTier.leadTime || null,
      pricing: activePr,
    };
  }

  async function renderAll(changedFoilKey) {
    renderCatalogStrip();
    dom.customQtyErr.classList.add("is-hidden");

    try {
      const activeId = document.activeElement ? document.activeElement.id : null;
      const view = await computeActiveProductView(changedFoilKey);
      syncInternalBarUI();
      dom.configPanel.innerHTML = view.configHtml;
      if (activeId === "widthCmInput" || activeId === "heightCmInput") {
        const el = document.getElementById(activeId);
        if (el) {
          el.focus();
          const len = el.value.length;
          if (el.setSelectionRange) {
            try { el.setSelectionRange(len, len); } catch (_e) {}
          }
        }
      }
      dom.internalColHead.textContent =
        state.layer === "foil" ? "Chroma neto / Marža" : "Šaltinis / Terminas / Marža";
      renderTiersAndFooter(view);
    } catch (err) {
      dom.headerMeta.textContent = "Klaida: " + err.message;
      dom.tierList.innerHTML =
        '<div class="config-block" style="color:var(--danger);">Nepavyko užkrauti duomenų: ' + err.message + "</div>";
    }
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(okMsg)).catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(okMsg);
    } catch (_e) {
      showToast("Nepavyko nukopijuoti.");
    }
    document.body.removeChild(ta);
  }

  function buildShareUrl() {
    const p = new URLSearchParams();
    p.set("prod", state.productId);
    p.set("layer", state.layer);
    p.set("v", String(state.selectedVolume));
    const meta = getProdMeta();
    if (state.layer === "foil" && meta.foilSlug) {
      for (const [k, v] of Object.entries(state.foilParamsBySlug[meta.foilSlug] || {})) {
        p.set("f_" + k, String(v));
      }
    } else {
      for (const [k, v] of Object.entries(state.productConfigs[state.productId] || {})) {
        p.set("c_" + k, String(v));
      }
    }
    return window.location.href.split("?")[0] + "?" + p.toString();
  }

  function hydrateFromUrl() {
    const q = new URLSearchParams(window.location.search);
    const prod = q.get("prod");
    if (prod && E.CATALOG_PRODUCTS.some((p) => p.id === prod)) {
      state.productId = prod;
    }
    const ly = q.get("layer");
    const meta = getProdMeta();
    if (ly && meta.layers.includes(ly)) {
      state.layer = ly;
    }
    const v = Number(q.get("v"));
    if (Number.isFinite(v) && v > 0) {
      state.selectedVolume = Math.round(v);
      state.customQtys[currentContextKey()] = [Math.round(v)];
    }
    if (state.layer === "foil" && meta.foilSlug) {
      for (const [k, val] of q.entries()) {
        if (k.startsWith("f_")) state.foilParamsBySlug[meta.foilSlug][k.slice(2)] = val;
      }
    } else {
      const cfg = state.productConfigs[state.productId];
      if (cfg) {
        for (const [k, val] of q.entries()) {
          if (k.startsWith("c_")) {
            const key = k.slice(2);
            cfg[key] =
              key === "rounding"
                ? val === "true"
                : key === "pages" || key === "widthCm" || key === "heightCm"
                ? Number(val)
                : val;
          }
        }
      }
    }
  }

  // Event listeners
  dom.catFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderCatalogStrip();
  });

  dom.productSearchInput.addEventListener("input", () => {
    state.search = dom.productSearchInput.value;
    renderCatalogStrip();
  });

  dom.productStrip.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-prod-id]");
    if (!btn) return;
    const pid = btn.dataset.prodId;
    if (pid === state.productId) return;
    state.productId = pid;
    const meta = getProdMeta(pid);
    if (state.category === "foil_ready" && meta.foilSlug) {
      state.layer = "foil";
    } else {
      state.layer = meta.layers[0];
    }
    state.selectedVolume = meta.defaultVolume;
    renderAll();
  });

  dom.configPanel.addEventListener("click", (e) => {
    const layerBtn = e.target.closest("[data-layer]");
    if (layerBtn) {
      state.layer = layerBtn.dataset.layer;
      renderAll();
      return;
    }

    const foilBtn = e.target.closest("[data-foil-key]");
    if (foilBtn && !foilBtn.disabled) {
      const meta = getProdMeta();
      const k = foilBtn.dataset.foilKey;
      state.foilParamsBySlug[meta.foilSlug][k] = foilBtn.dataset.foilVal;
      renderAll(k);
      return;
    }

    const cfgBtn = e.target.closest("[data-cfg-key]");
    if (cfgBtn && !cfgBtn.disabled) {
      const k = cfgBtn.dataset.cfgKey;
      const raw = cfgBtn.dataset.cfgVal;
      const cfg = state.productConfigs[state.productId];
      cfg[k] = k === "rounding" ? raw === "true" : k === "pages" ? Number(raw) : raw;
      renderAll();
      return;
    }

    const areaBtn = e.target.closest("[data-area-w]");
    if (areaBtn) {
      const cfg = state.productConfigs[state.productId];
      cfg.widthCm = Number(areaBtn.dataset.areaW);
      cfg.heightCm = Number(areaBtn.dataset.areaH);
      renderAll();
    }
  });

  dom.configPanel.addEventListener("input", (e) => {
    if (e.target.id === "widthCmInput") {
      const val = Number(e.target.value);
      if (val >= 5) {
        state.productConfigs[state.productId].widthCm = val;
        renderAll();
      }
    } else if (e.target.id === "heightCmInput") {
      const val = Number(e.target.value);
      if (val >= 5) {
        state.productConfigs[state.productId].heightCm = val;
        renderAll();
      }
    }
  });

  dom.gbbGrid.addEventListener("click", (e) => {
    const card = e.target.closest("[data-layer]");
    if (!card) return;
    state.layer = card.dataset.layer;
    renderAll();
  });

  dom.btnToggleShops.addEventListener("click", () => {
    state.shopsExpanded = !state.shopsExpanded;
    dom.marketShopsWrap.classList.toggle("is-hidden", !state.shopsExpanded);
    dom.btnToggleShops.setAttribute("aria-expanded", String(state.shopsExpanded));
    dom.btnToggleShops.textContent =
      dom.btnToggleShops.textContent.replace(/[▲▼]/g, "").trim() + (state.shopsExpanded ? " ▲" : " ▼");
  });

  dom.tierList.addEventListener("click", (e) => {
    const rmBtn = e.target.closest("[data-remove-qty]");
    if (rmBtn) {
      e.stopPropagation();
      const qty = Number(rmBtn.dataset.removeQty);
      const ck = currentContextKey();
      state.customQtys[ck] = (state.customQtys[ck] || []).filter((q) => q !== qty);
      renderAll();
      return;
    }
    const card = e.target.closest("[data-tier-vol]");
    if (!card) return;
    state.selectedVolume = Number(card.dataset.tierVol);
    renderAll();
  });

  dom.tierList.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest("[data-tier-vol]");
    if (!card) return;
    e.preventDefault();
    state.selectedVolume = Number(card.dataset.tierVol);
    renderAll();
  });

  dom.coeffInput.addEventListener("input", () => {
    const s = state.settingsByBucket[state.activeBucket];
    const val = Number(dom.coeffInput.value);
    if (Number.isFinite(val) && val >= 0.1) {
      s.coeff = val;
      saveSettings(state.activeBucket, s);
      renderAll();
    }
  });

  dom.discountInput.addEventListener("input", () => {
    const s = state.settingsByBucket[state.activeBucket];
    s.discountPct = Math.max(0, Math.min(90, Number(dom.discountInput.value) || 0));
    saveSettings(state.activeBucket, s);
    renderAll();
  });

  dom.costInput.addEventListener("input", () => {
    const s = state.settingsByBucket[state.activeBucket];
    const val = Math.max(0, Number(dom.costInput.value) || 0);
    if (s.costMode === "manual") s.costManual = val;
    else s.costPct = Math.min(200, val);
    saveSettings(state.activeBucket, s);
    renderAll();
  });

  dom.internalBar.addEventListener("click", (e) => {
    const s = state.settingsByBucket[state.activeBucket];
    const cBtn = e.target.closest("[data-coeff]");
    if (cBtn) {
      s.coeff = Number(cBtn.dataset.coeff);
      saveSettings(state.activeBucket, s);
      renderAll();
      return;
    }
    const dBtn = e.target.closest("[data-discount]");
    if (dBtn) {
      s.discountPct = Number(dBtn.dataset.discount);
      saveSettings(state.activeBucket, s);
      renderAll();
      return;
    }
    const mBtn = e.target.closest("[data-cost-mode]");
    if (mBtn) {
      s.costMode = mBtn.dataset.costMode;
      saveSettings(state.activeBucket, s);
      renderAll();
    }
  });

  dom.customQtyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = dom.customQtyInput.value;
    dom.customQtyErr.classList.add("is-hidden");

    const view = await computeActiveProductView();
    const res = E.interpolateTier(view.tiers, raw);
    if (res.error) {
      dom.customQtyErr.textContent = res.error;
      dom.customQtyErr.classList.remove("is-hidden");
      return;
    }

    const qty = res.tier.volume;
    if (!res.exact) {
      const ck = currentContextKey();
      const list = state.customQtys[ck] || [];
      if (!list.includes(qty)) list.push(qty);
      state.customQtys[ck] = list;
    }
    state.selectedVolume = qty;
    dom.customQtyInput.value = "";
    renderAll();
    showToast(
      res.exact
        ? "Pasirinktas standartinis tiražas (" + E.formatInt(qty) + ")."
        : "Pridėtas interpoliuotas tiražas (" + E.formatInt(qty) + ")."
    );
  });

  dom.btnCopyOffer.addEventListener("click", () => {
    if (!state.currentOfferCtx) return;
    copyText(E.buildClientOfferText(state.currentOfferCtx), "Pasiūlymas nukopijuotas klientui.");
  });

  dom.btnCopyLink.addEventListener("click", () => {
    copyText(buildShareUrl(), "Nuoroda su konfigūracija nukopijuota.");
  });

  hydrateFromUrl();
  renderAll();
})();
