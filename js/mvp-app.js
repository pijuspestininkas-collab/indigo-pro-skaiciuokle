(function () {
  "use strict";

  const E = window.IndigoEngine;

  const STORAGE_KEYS = {
    foil: "indigo_mvp2_settings_foil",
    standard: "indigo_mvp2_settings_standard",
    uv3d: "indigo_mvp2_settings_uv3d",
  };

  const DEFAULT_SETTINGS = {
    foil: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 100, costManual: 0 },
    standard: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 55, costManual: 0 },
    uv3d: { coeff: 1.0, discountPct: 0, costMode: "pct", costPct: 55, costManual: 0 },
  };

  const STANDARD_PRODUCTS = [
    { id: "flyers", title: "Skrajutės / Lankstinukai (130 g)" },
    { id: "business_cards", title: "Vizitinės kortelės (350 g silk)" },
    { id: "letterheads", title: "Firminiai blankai (A4, 90 g)" },
  ];

  function loadSettings(section) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS[section]);
      if (raw) {
        return { ...DEFAULT_SETTINGS[section], ...JSON.parse(raw) };
      }
    } catch (_e) {
      // ignore storage restrictions
    }
    return { ...DEFAULT_SETTINGS[section] };
  }

  function saveSettings(section, settings) {
    try {
      localStorage.setItem(STORAGE_KEYS[section], JSON.stringify(settings));
    } catch (_e) {
      // ignore storage restrictions
    }
  }

  const state = {
    section: "foil", // 'foil' | 'standard' | 'uv3d'
    foilSlug: E.FOIL_PRODUCTS[0].slug,
    foilParams: { ...E.FOIL_PRODUCTS[0].defaults },
    standardProd: "flyers",
    standardConfig: {
      flyers: { format: "A5", color: "4+4", folding: "none" },
      business_cards: { color: "4+4", lamination: "none", uv3d: "none", rounding: false },
      letterheads: {},
    },
    uv3dThickness: "61mic",
    selectedVolume: 1000,
    customQtys: {}, // map key -> array of integer quantities
    settingsBySection: {
      foil: loadSettings("foil"),
      standard: loadSettings("standard"),
      uv3d: loadSettings("uv3d"),
    },
    cache: {},
    fallbackBundlePromise: null,
    currentOfferCtx: null,
  };

  const dom = {
    headerMeta: document.getElementById("headerMeta"),
    sectionTabs: document.querySelectorAll(".section-tab"),
    productStripWrap: document.getElementById("productStripWrap"),
    productStrip: document.getElementById("productStrip"),
    configPanel: document.getElementById("configPanel"),
    coeffInput: document.getElementById("coeffInput"),
    discountInput: document.getElementById("discountInput"),
    costInput: document.getElementById("costInput"),
    internalBar: document.getElementById("internalBar"),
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

  function currentContextKey() {
    if (state.section === "foil") return "foil:" + state.foilSlug;
    if (state.section === "standard") return "standard:" + state.standardProd;
    return "uv3d:" + state.uv3dThickness;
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
      return '<svg width="26" height="32" viewBox="0 0 26 32" fill="none" aria-hidden="true"><rect x="2" y="2" width="22" height="28" rx="1.5" stroke="currentColor" stroke-width="1.6"/></svg>';
    }

    if (meta.kind === "folder") {
      return (
        '<svg width="30" height="34" viewBox="0 0 30 34" fill="none" aria-hidden="true">' +
        '<path d="M4 3h16l6 5v23H4V3z" stroke="currentColor" stroke-width="1.6"/>' +
        '<path d="M4 22h16v9" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/>' +
        "</svg>"
      );
    }

    const maxSide = 32;
    const scale = maxSide / Math.max(meta.w, meta.h);
    const rw = Math.max(12, Math.round(meta.w * scale));
    const rh = Math.max(10, Math.round(meta.h * scale));
    const vw = rw + 4;
    const vh = rh + 4;
    return (
      '<svg width="' +
      vw +
      '" height="' +
      vh +
      '" viewBox="0 0 ' +
      vw +
      " " +
      vh +
      '" fill="none" aria-hidden="true">' +
      '<rect x="2" y="2" width="' +
      rw +
      '" height="' +
      rh +
      '" rx="1.5" stroke="currentColor" stroke-width="1.6"/>' +
      "</svg>"
    );
  }

  function syncInternalBarUI() {
    const s = state.settingsBySection[state.section];
    dom.coeffInput.value = Number(s.coeff).toFixed(2);
    dom.discountInput.value = String(s.discountPct);
    dom.costInput.value = String(s.costMode === "manual" ? s.costManual : s.costPct);

    dom.internalBar.querySelectorAll("[data-coeff]").forEach((btn) => {
      btn.classList.toggle(
        "is-active",
        Math.abs(Number(btn.dataset.coeff) - Number(s.coeff)) < 0.001
      );
    });
    dom.internalBar.querySelectorAll("[data-discount]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.discount) === Number(s.discountPct));
    });
    dom.internalBar.querySelectorAll("[data-cost-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.costMode === s.costMode);
    });
  }

  function renderSectionHeader() {
    dom.sectionTabs.forEach((btn) => {
      const active = btn.dataset.section === state.section;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    if (state.section === "foil") {
      dom.productStripWrap.classList.remove("is-hidden");
      dom.productStrip.innerHTML = E.FOIL_PRODUCTS.map((p) => {
        const active = p.slug === state.foilSlug;
        return (
          '<button type="button" class="prod-pill' +
          (active ? " is-active" : "") +
          '" data-foil-slug="' +
          p.slug +
          '" role="radio" aria-checked="' +
          active +
          '">' +
          p.title +
          "</button>"
        );
      }).join("");
      dom.internalColHead.textContent = "Chroma neto / Marža";
    } else if (state.section === "standard") {
      dom.productStripWrap.classList.remove("is-hidden");
      dom.productStrip.innerHTML = STANDARD_PRODUCTS.map((p) => {
        const active = p.id === state.standardProd;
        return (
          '<button type="button" class="prod-pill' +
          (active ? " is-active" : "") +
          '" data-std-prod="' +
          p.id +
          '" role="radio" aria-checked="' +
          active +
          '">' +
          p.title +
          "</button>"
        );
      }).join("");
      dom.internalColHead.textContent = "Terminas / Marža";
    } else {
      dom.productStripWrap.classList.add("is-hidden");
      dom.productStrip.innerHTML = "";
      dom.internalColHead.textContent = "Lakas / Marža";
    }
  }

  function renderFoilConfigurator(meta, dataset) {
    const groups = E.getFoilOptionGroups(dataset, meta.paramOrder, state.foilParams);
    let html = "";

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
            "</span>" +
            "</button>";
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
            '">' +
            '<span class="opt-card-title">' +
            opt.label +
            "</span>" +
            "</button>";
        }
        html += "</div>";
      }

      html += "</div>";
    }

    html +=
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Aukso folija</h2><span class="block-hint">Įskaičiuota</span></div>' +
      '<div class="fixed-spec-bar"><span>Selektyvi aukso folija</span><strong>1+0 (vienpusė)</strong></div>' +
      '<p class="tech-note" style="margin-top:10px;">' +
      meta.note +
      "</p>" +
      "</div>";

    dom.configPanel.innerHTML = html;
  }

  function renderStandardConfigurator(stdData, computed) {
    const pid = state.standardProd;
    let html = "";

    if (pid === "flyers") {
      const cfg = computed.resolvedConfig;
      const formats = ["A6", "A5", "A4", "A3"];
      html += '<div class="config-block">';
      html +=
        '<div class="block-head"><h2 class="block-title">Formatas</h2><span class="block-hint">130 g kreidinis popierius</span></div>';
      html += '<div class="format-grid" role="radiogroup" aria-label="Formatas">';
      for (const f of formats) {
        const fm = E.FORMAT_META[f];
        const active = cfg.format === f;
        html +=
          '<button type="button" class="format-card' +
          (active ? " is-active" : "") +
          '" data-std-key="format" data-std-val="' +
          f +
          '" role="radio" aria-checked="' +
          active +
          '">' +
          '<div class="format-svg-box">' +
          buildFormatSvg(f) +
          "</div>" +
          '<span class="format-name">' +
          fm.name +
          "</span>" +
          '<span class="format-dims">' +
          fm.dims +
          "</span>" +
          "</button>";
      }
      html += "</div></div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>';
      html += '<div class="option-grid cols-2" role="radiogroup" aria-label="Spalvingumas">';
      for (const c of [
        { val: "4+4", title: "4+4 dvipusė spalvota" },
        { val: "4+0", title: "4+0 vienpusė spalvota" },
      ]) {
        const disabled = !computed.validColors.includes(c.val);
        const active = cfg.color === c.val;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="color" data-std-val="' +
          c.val +
          '"' +
          (disabled ? " disabled" : "") +
          ' role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          c.title +
          "</span></button>";
      }
      html += "</div></div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">Lenkimas</h2><span class="block-hint">Tik A4 4+4</span></div>';
      html += '<div class="option-grid cols-2" role="radiogroup" aria-label="Lenkimas">';
      for (const f of [
        { val: "none", title: "Be lenkimo" },
        { val: "1_2_folds", title: "1 arba 2 lenkimai" },
      ]) {
        const disabled = !computed.validFoldings.includes(f.val);
        const active = cfg.folding === f.val;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="folding" data-std-val="' +
          f.val +
          '"' +
          (disabled ? " disabled" : "") +
          ' role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          f.title +
          "</span></button>";
      }
      html += "</div></div>";
    } else if (pid === "business_cards") {
      const prod = stdData.products.business_cards;
      const cfg = computed.resolvedConfig;

      html +=
        '<div class="config-block">' +
        '<div class="block-head"><h2 class="block-title">Formatas ir popierius</h2></div>' +
        '<div class="fixed-spec-bar"><span>90 × 50 mm · 350 g kreidinis silk</span><strong>' +
        computed.leadTime +
        "</strong></div>" +
        "</div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>';
      html += '<div class="option-grid cols-2" role="radiogroup" aria-label="Spalvingumas">';
      for (const c of [
        { val: "4+4", title: "4+4 dvipusė spalvota" },
        { val: "4+0", title: "4+0 vienpusė spalvota" },
      ]) {
        const active = cfg.color === c.val;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="color" data-std-val="' +
          c.val +
          '" role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          c.title +
          "</span></button>";
      }
      html += "</div></div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">Laminavimas 1+1</h2><span class="block-hint">Su priedu: 3–4 d. d.</span></div>';
      html += '<div class="option-grid cols-3" role="radiogroup" aria-label="Laminavimas">';
      for (const [k, obj] of Object.entries(prod.addons.lamination)) {
        const active = cfg.lamination === k;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="lamination" data-std-val="' +
          k +
          '" role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          obj.label +
          "</span></button>";
      }
      html += "</div></div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">3D UV lakas (44 mic)</h2></div>';
      html += '<div class="option-grid cols-3" role="radiogroup" aria-label="3D UV lakas">';
      for (const [k, obj] of Object.entries(prod.addons.uv3d)) {
        const active = cfg.uv3d === k;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="uv3d" data-std-val="' +
          k +
          '" role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          (k === "none" ? "Be 3D UV" : "3D UV " + k) +
          "</span></button>";
      }
      html += "</div></div>";

      html += '<div class="config-block">';
      html += '<div class="block-head"><h2 class="block-title">Kampų apvalinimas</h2></div>';
      html += '<div class="option-grid cols-2" role="radiogroup" aria-label="Kampų apvalinimas">';
      for (const opt of [
        { val: "false", title: "Standartiniai kampai" },
        { val: "true", title: "Kampų apvalinimas" },
      ]) {
        const active = String(cfg.rounding) === opt.val;
        html +=
          '<button type="button" class="opt-card' +
          (active ? " is-active" : "") +
          '" data-std-key="rounding" data-std-val="' +
          opt.val +
          '" role="radio" aria-checked="' +
          active +
          '"><span class="opt-card-title">' +
          opt.title +
          "</span></button>";
      }
      html += "</div></div>";
    } else if (pid === "letterheads") {
      const prod = stdData.products.letterheads;
      html +=
        '<div class="config-block">' +
        '<div class="block-head"><h2 class="block-title">Firminiai blankai — specifikacija</h2></div>' +
        '<div class="format-grid" style="grid-template-columns: 140px 1fr;">' +
        '<div class="format-card is-active" style="cursor:default;">' +
        '<div class="format-svg-box">' +
        buildFormatSvg("A4") +
        '</div><span class="format-name">A4</span><span class="format-dims">210 × 297 mm</span></div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:center;">' +
        '<div class="fixed-spec-bar"><span>Popierius</span><strong>' +
        prod.paper +
        "</strong></div>" +
        '<div class="fixed-spec-bar"><span>Spalvingumas</span><strong>' +
        prod.color +
        " (vienpusė)</strong></div>" +
        '<div class="fixed-spec-bar"><span>Terminas</span><strong>100–2 000: 1–2 d. d. · 3 000+: 3–4 d. d.</strong></div>' +
        "</div></div></div>";
    }

    dom.configPanel.innerHTML = html;
  }

  function renderUv3dConfigurator(uvData) {
    let html = '<div class="config-block">';
    html +=
      '<div class="block-head"><h2 class="block-title">3D UV lako storis</h2><span class="block-hint">5 storiai</span></div>';
    html += '<div class="option-grid" role="radiogroup" aria-label="3D UV lako storis">';
    for (const th of uvData.thicknesses) {
      const active = th.id === state.uv3dThickness;
      html +=
        '<button type="button" class="opt-card' +
        (active ? " is-active" : "") +
        '" data-uv-thickness="' +
        th.id +
        '" role="radio" aria-checked="' +
        active +
        '">' +
        '<span class="opt-card-title">' +
        th.label +
        "</span>" +
        '<span class="opt-card-sub">nuo ' +
        E.formatEur(th.prices[0]) +
        "</span>" +
        "</button>";
    }
    html += "</div></div>";

    html +=
      '<div class="config-block">' +
      '<div class="block-head"><h2 class="block-title">Techninės sąlygos</h2></div>' +
      '<div class="fixed-spec-bar"><span>Formatas</span><strong>A3 lakštas · 1+0 (vienpusis)</strong></div>' +
      '<p class="tech-note" style="margin-top:10px;">' +
      uvData.conditions +
      ".</p>" +
      "</div>";

    dom.configPanel.innerHTML = html;
  }

  function renderTiersAndFooter(opts) {
    const settings = state.settingsBySection[state.section];
    const baseTiers = opts.tiers.slice();

    // Merge custom interpolated quantities into sorted tier list
    const allTiers = baseTiers.slice();
    for (const cq of getCustomQtys()) {
      if (!allTiers.some((t) => t.volume === cq)) {
        const res = E.interpolateTier(baseTiers, cq);
        if (!res.error && res.tier) {
          allTiers.push(res.tier);
        }
      }
    }
    allTiers.sort((a, b) => a.volume - b.volume);

    if (!allTiers.some((t) => t.volume === state.selectedVolume)) {
      const pref = opts.defaultVolume;
      state.selectedVolume = allTiers.some((t) => t.volume === pref)
        ? pref
        : allTiers[Math.min(2, allTiers.length - 1)]?.volume || allTiers[0]?.volume;
    }

    const unitSuffix = opts.unitLabel === "lapų" ? "lap." : "vnt.";

    dom.tierList.innerHTML = allTiers
      .map((tier) => {
        const pr = E.evaluatePricing(tier.basePrice, tier.volume, settings);
        const active = tier.volume === state.selectedVolume;
        const marginClass = pr.isBelowCost
          ? "margin-warn"
          : pr.marginEur > 0
          ? "margin-ok"
          : "margin-neutral";

        let internalLine1 = "";
        if (state.section === "foil") {
          internalLine1 = "Chroma neto: " + E.formatEur(tier.basePrice);
        } else if (state.section === "standard") {
          internalLine1 = tier.productionType + " · " + tier.leadTime;
        } else {
          internalLine1 = tier.uvLabel || "";
        }

        const marginSign = pr.marginEur > 0 ? "+" : "";
        const internalLine2 = pr.isBelowCost
          ? "Žemiau savikainos (" + E.formatEur(pr.marginEur) + ")"
          : "Marža: " +
            marginSign +
            E.formatEur(pr.marginEur) +
            " (" +
            pr.marginPct.toFixed(1).replace(".", ",") +
            " %)";

        let hintHtml = "";
        if (tier.cheaperHint) {
          const targetPr = E.evaluatePricing(
            tier.cheaperHint.targetBasePrice,
            tier.cheaperHint.targetQty,
            settings
          );
          hintHtml =
            '<span class="tier-hint-pill">' +
            E.formatInt(tier.cheaperHint.targetQty) +
            " vnt. kainuoja pigiau (" +
            E.formatEur(targetPr.netPrice, targetPr.netPrice % 1 === 0 ? 0 : 2) +
            ")</span>";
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
          opts.unitLabel +
          (tier.interpolated
            ? '<button type="button" class="remove-custom-btn" data-remove-qty="' +
              tier.volume +
              '" title="Pašalinti">×</button>'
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
          '<div class="tier-col-unit">' +
          '<span class="unit-price">' +
          E.formatUnitEur(pr.unitNet) +
          " / " +
          unitSuffix +
          "</span>" +
          "</div>" +
          '<div class="tier-col-internal">' +
          '<span class="internal-line">' +
          internalLine1 +
          "</span>" +
          '<span class="internal-line ' +
          marginClass +
          '">' +
          internalLine2 +
          "</span>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    // Update sticky footer with active tier
    const activeTier = allTiers.find((t) => t.volume === state.selectedVolume) || allTiers[0];
    if (!activeTier) return;
    const activePr = E.evaluatePricing(activeTier.basePrice, activeTier.volume, settings);

    dom.footerProdLine.textContent =
      opts.productTitle +
      " · " +
      E.formatInt(activeTier.volume) +
      " " +
      opts.unitLabel +
      (activeTier.interpolated ? " (interpoliuota)" : "");

    const footerSpecs = opts.summaryParts.slice();
    if (activeTier.leadTime) {
      footerSpecs.push(activeTier.productionType + " · " + activeTier.leadTime);
    }
    dom.footerSpecLine.textContent = footerSpecs.join(" · ");

    dom.footerNet.textContent = E.formatEur(activePr.netPrice);
    dom.footerVat.textContent = E.formatEur(activePr.vatAmount);
    dom.footerGross.textContent = E.formatEur(activePr.grossPrice);

    const sign = activePr.marginEur > 0 ? "+" : "";
    dom.footerMargin.textContent =
      sign +
      E.formatEur(activePr.marginEur) +
      " (" +
      activePr.marginPct.toFixed(1).replace(".", ",") +
      " %)";
    dom.footerMargin.classList.toggle("is-danger", activePr.isBelowCost);
    dom.footerMargin.classList.toggle("is-ok", !activePr.isBelowCost && activePr.marginEur > 0);

    state.currentOfferCtx = {
      productTitle: opts.productTitle,
      specLines: opts.specLines,
      volume: activeTier.volume,
      unitLabel: opts.unitLabel,
      interpolated: Boolean(activeTier.interpolated),
      leadTime: activeTier.leadTime || null,
      pricing: activePr,
    };
  }

  async function renderAll(changedFoilKey) {
    renderSectionHeader();
    syncInternalBarUI();
    dom.customQtyErr.classList.add("is-hidden");

    try {
      if (state.section === "foil") {
        const meta =
          E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug) || E.FOIL_PRODUCTS[0];
        dom.headerMeta.textContent = "Kraunama " + meta.slug + ".json...";
        const dataset = await fetchJson(meta.slug + ".json");
        dom.headerMeta.textContent =
          meta.id + " · " + dataset.total_variants + " variantų · EUR be PVM";

        const rec = E.reconcileFoilSelection(
          dataset,
          meta.paramOrder,
          state.foilParams,
          changedFoilKey
        );
        state.foilParams = rec.params;
        const tiers = E.getFoilTiers(dataset, rec.item);

        renderFoilConfigurator(meta, dataset);

        const summaryParts = meta.paramOrder.map((k) => E.getValueLabel(k, state.foilParams[k]));
        summaryParts.push("Aukso folija 1+0");
        const specLines = meta.paramOrder.map(
          (k) => (E.PARAM_LABELS[k] || k) + ": " + E.getValueLabel(k, state.foilParams[k])
        );
        specLines.push("Aukso folija: selektyvi 1+0 (vienpusė)");

        renderTiersAndFooter({
          productTitle: meta.title,
          unitLabel: meta.unitLabel,
          tiers,
          defaultVolume: meta.defaultVolume,
          summaryParts,
          specLines,
        });
      } else if (state.section === "standard") {
        const stdData = await fetchJson("standartine-spauda.json");
        dom.headerMeta.textContent = "Standartinės spaudos kainynas · EUR be PVM";

        const cfg = state.standardConfig[state.standardProd] || {};
        const computed = E.computeStandardProduct(stdData, state.standardProd, cfg);
        state.standardConfig[state.standardProd] = computed.resolvedConfig;

        renderStandardConfigurator(stdData, computed);

        const specLines = computed.summaryParts.map((part, idx) =>
          idx === 0 ? "Specifikacija: " + part : "Papildomai: " + part
        );
        if (state.standardProd === "flyers") {
          specLines.length = 0;
          specLines.push("Formatas: " + computed.summaryParts[0]);
          specLines.push("Popierius: " + computed.summaryParts[1]);
          specLines.push("Spalvingumas: " + computed.summaryParts[2]);
          specLines.push("Lenkimas: " + computed.summaryParts[3]);
        } else if (state.standardProd === "business_cards") {
          specLines.length = 0;
          specLines.push("Formatas ir popierius: " + computed.summaryParts[0] + ", " + computed.summaryParts[1]);
          specLines.push("Spalvingumas: " + computed.summaryParts[2]);
          if (computed.summaryParts.length > 3) {
            specLines.push("Apdaila: " + computed.summaryParts.slice(3).join(", "));
          }
        } else if (state.standardProd === "letterheads") {
          specLines.length = 0;
          specLines.push("Formatas: " + computed.summaryParts[0]);
          specLines.push("Popierius: " + computed.summaryParts[1]);
          specLines.push("Spalvingumas: " + computed.summaryParts[2]);
        }

        renderTiersAndFooter({
          productTitle: computed.productTitle,
          unitLabel: computed.unitLabel,
          tiers: computed.tiers,
          defaultVolume: state.standardProd === "business_cards" ? 500 : 1000,
          summaryParts: computed.summaryParts,
          specLines,
        });
      } else {
        const uvData = await fetchJson("3d-uv-lakavimas.json");
        dom.headerMeta.textContent = "3D UV lakavimas (A3) · EUR be PVM";

        const computed = E.computeUv3dProduct(uvData, state.uv3dThickness);
        renderUv3dConfigurator(uvData);

        const specLines = [
          "Formatas: A3 lakštas, 1+0 (vienpusis)",
          "Lako storis: " + computed.thickness.label,
          "Techninės sąlygos: " + computed.conditions,
        ];

        renderTiersAndFooter({
          productTitle: computed.productTitle,
          unitLabel: computed.unitLabel,
          tiers: computed.tiers,
          defaultVolume: 100,
          summaryParts: computed.summaryParts,
          specLines,
        });
      }
    } catch (err) {
      dom.headerMeta.textContent = "Klaida: " + err.message;
      dom.tierList.innerHTML =
        '<div class="config-block" style="color:var(--danger);">Nepavyko užkrauti duomenų: ' +
        err.message +
        "</div>";
    }
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(okMsg))
        .catch(() => fallbackCopy(text, okMsg));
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
    const params = new URLSearchParams();
    params.set("s", state.section);
    params.set("v", String(state.selectedVolume));
    if (state.section === "foil") {
      params.set("p", state.foilSlug);
      for (const [k, v] of Object.entries(state.foilParams)) {
        params.set("f_" + k, v);
      }
    } else if (state.section === "standard") {
      params.set("p", state.standardProd);
      const cfg = state.standardConfig[state.standardProd] || {};
      for (const [k, v] of Object.entries(cfg)) {
        params.set("c_" + k, String(v));
      }
    } else {
      params.set("th", state.uv3dThickness);
    }
    const base = window.location.href.split("?")[0];
    return base + "?" + params.toString();
  }

  function hydrateFromUrl() {
    const q = new URLSearchParams(window.location.search);
    const sec = q.get("s");
    if (sec === "foil" || sec === "standard" || sec === "uv3d") {
      state.section = sec;
    }
    const v = Number(q.get("v"));
    if (Number.isFinite(v) && v > 0) {
      state.selectedVolume = Math.round(v);
    }

    if (state.section === "foil") {
      const slug = q.get("p");
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === slug);
      if (meta) {
        state.foilSlug = meta.slug;
        state.foilParams = { ...meta.defaults };
      }
      for (const [k, val] of q.entries()) {
        if (k.startsWith("f_")) {
          state.foilParams[k.slice(2)] = val;
        }
      }
    } else if (state.section === "standard") {
      const prod = q.get("p");
      if (STANDARD_PRODUCTS.some((p) => p.id === prod)) {
        state.standardProd = prod;
      }
      const cfg = state.standardConfig[state.standardProd];
      if (cfg) {
        for (const [k, val] of q.entries()) {
          if (k.startsWith("c_")) {
            const key = k.slice(2);
            cfg[key] = key === "rounding" ? val === "true" : val;
          }
        }
      }
    } else if (state.section === "uv3d") {
      const th = q.get("th");
      if (th) state.uv3dThickness = th;
    }

    // If URL has a custom interpolated volume, preserve it
    if (Number.isFinite(v) && v > 0) {
      const ck = currentContextKey();
      state.customQtys[ck] = [Math.round(v)];
    }
  }

  // Event listeners
  dom.sectionTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.section;
      if (next === state.section) return;
      state.section = next;
      renderAll();
    });
  });

  dom.productStrip.addEventListener("click", (e) => {
    const foilBtn = e.target.closest("[data-foil-slug]");
    if (foilBtn) {
      const slug = foilBtn.dataset.foilSlug;
      if (slug === state.foilSlug) return;
      state.foilSlug = slug;
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === slug);
      state.foilParams = { ...meta.defaults };
      state.selectedVolume = meta.defaultVolume;
      renderAll();
      return;
    }

    const stdBtn = e.target.closest("[data-std-prod]");
    if (stdBtn) {
      const pid = stdBtn.dataset.stdProd;
      if (pid === state.standardProd) return;
      state.standardProd = pid;
      state.selectedVolume = pid === "business_cards" ? 500 : 1000;
      renderAll();
    }
  });

  dom.configPanel.addEventListener("click", (e) => {
    const foilBtn = e.target.closest("[data-foil-key]");
    if (foilBtn && !foilBtn.disabled) {
      const k = foilBtn.dataset.foilKey;
      state.foilParams[k] = foilBtn.dataset.foilVal;
      renderAll(k);
      return;
    }

    const stdBtn = e.target.closest("[data-std-key]");
    if (stdBtn && !stdBtn.disabled) {
      const k = stdBtn.dataset.stdKey;
      const raw = stdBtn.dataset.stdVal;
      const cfg = state.standardConfig[state.standardProd];
      cfg[k] = k === "rounding" ? raw === "true" : raw;
      renderAll();
      return;
    }

    const uvBtn = e.target.closest("[data-uv-thickness]");
    if (uvBtn) {
      state.uv3dThickness = uvBtn.dataset.uvThickness;
      renderAll();
    }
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

  // Internal pricing bar listeners
  dom.coeffInput.addEventListener("input", () => {
    const s = state.settingsBySection[state.section];
    const val = Number(dom.coeffInput.value);
    if (Number.isFinite(val) && val >= 0.1) {
      s.coeff = val;
      saveSettings(state.section, s);
      renderAll();
    }
  });

  dom.discountInput.addEventListener("input", () => {
    const s = state.settingsBySection[state.section];
    const val = Math.max(0, Math.min(90, Number(dom.discountInput.value) || 0));
    s.discountPct = val;
    saveSettings(state.section, s);
    renderAll();
  });

  dom.costInput.addEventListener("input", () => {
    const s = state.settingsBySection[state.section];
    const val = Math.max(0, Number(dom.costInput.value) || 0);
    if (s.costMode === "manual") {
      s.costManual = val;
    } else {
      s.costPct = Math.min(200, val);
    }
    saveSettings(state.section, s);
    renderAll();
  });

  dom.internalBar.addEventListener("click", (e) => {
    const s = state.settingsBySection[state.section];
    const cBtn = e.target.closest("[data-coeff]");
    if (cBtn) {
      s.coeff = Number(cBtn.dataset.coeff);
      saveSettings(state.section, s);
      renderAll();
      return;
    }
    const dBtn = e.target.closest("[data-discount]");
    if (dBtn) {
      s.discountPct = Number(dBtn.dataset.discount);
      saveSettings(state.section, s);
      renderAll();
      return;
    }
    const mBtn = e.target.closest("[data-cost-mode]");
    if (mBtn) {
      s.costMode = mBtn.dataset.costMode;
      saveSettings(state.section, s);
      renderAll();
    }
  });

  // Custom interpolated quantity form
  dom.customQtyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = dom.customQtyInput.value;
    dom.customQtyErr.classList.add("is-hidden");

    // Get current base tiers to validate interpolation bounds
    let baseTiers = [];
    if (state.section === "foil") {
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug);
      const ds = await fetchJson(meta.slug + ".json");
      const rec = E.reconcileFoilSelection(ds, meta.paramOrder, state.foilParams);
      baseTiers = E.getFoilTiers(ds, rec.item);
    } else if (state.section === "standard") {
      const stdData = await fetchJson("standartine-spauda.json");
      baseTiers = E.computeStandardProduct(
        stdData,
        state.standardProd,
        state.standardConfig[state.standardProd]
      ).tiers;
    } else {
      const uvData = await fetchJson("3d-uv-lakavimas.json");
      baseTiers = E.computeUv3dProduct(uvData, state.uv3dThickness).tiers;
    }

    const res = E.interpolateTier(baseTiers, raw);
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
    const text = E.buildClientOfferText(state.currentOfferCtx);
    copyText(text, "Pasiūlymas nukopijuotas klientui.");
  });

  dom.btnCopyLink.addEventListener("click", () => {
    copyText(buildShareUrl(), "Nuoroda su konfigūracija nukopijuota.");
  });

  // Init
  hydrateFromUrl();
  renderAll();
})();
