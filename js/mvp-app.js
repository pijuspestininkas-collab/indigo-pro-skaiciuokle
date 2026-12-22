(function () {
  "use strict";

  const E = window.IndigoEngine;
  const S = window.IndigoSync;
  const Ed = window.IndigoEditor;
  if (!E || !S) return;

  const STORAGE_KEY = "indigo_pro_3tab_settings_v3";
  const INDIGO_ORDER = ["skrajutes", "lankstinukai", "vizitines", "blankai", "uv3d_a3"];

  const DEFAULT_SETTINGS = E.DEFAULT_TAB_SETTINGS;

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      const parsed = JSON.parse(raw);
      return {
        indigo: { ...DEFAULT_SETTINGS.indigo, ...(parsed.indigo || {}) },
        sirma: { ...DEFAULT_SETTINGS.sirma, ...(parsed.sirma || {}) },
        foil: { ...DEFAULT_SETTINGS.foil, ...(parsed.foil || {}) },
      };
    } catch (_) {
      return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  const state = {
    activeTab: "indigo", // "indigo" | "sirma" | "foil"
    settings: loadSettings(),
    showLargeTiers: false,

    // Sync state from Cloudflare Worker + KV loadCatalog()
    sync: {
      source: "local",
      apiBase: S.getApiBase(),
      meta: null,
      backupMeta: null,
      statusLabel: "Kraunamas kainoraštis...",
    },

    // Live datasets (updated dynamically by loadCatalog / publish / restore)
    stdData: null,
    uv3dData: null,
    sirmaData: null,
    foilCache: {},
    foilOverrides: {},
    fallbackLoaded: false,

    // Window 1: Indigo PRO kainoraštis
    indigoProductId: "skrajutes",
    indigoConfigs: {},
    indigoUnits: {},
    indigoActiveKeys: {},
    indigoCustomTiers: {},

    // Window 2: sirma.lt
    sirmaFilter: "all", // "all" | "priced" | "quote" | "outdoor"
    sirmaSearch: "",
    sirmaProductId: "skrajutes",
    sirmaSelections: {},
    sirmaAddons: {},
    sirmaUnits: {},
    sirmaActiveKeys: {},
    sirmaCustomTiers: {},

    // Window 3: chromaprint.lt · Aukso folija
    foilSlug: E.FOIL_PRODUCTS[0].slug,
    foilParams: { ...E.FOIL_PRODUCTS[0].defaults },
    foilActiveKey: String(E.FOIL_PRODUCTS[0].defaultVolume),
    foilCustomTiers: {},

    currentView: null,
  };

  const els = {
    syncStatusPill: document.getElementById("syncStatusPill"),
    headerSourcePill: document.getElementById("headerSourcePill"),
    headerMeta: document.getElementById("headerMeta"),
    btnOpenFeedback: document.getElementById("btnOpenFeedback"),
    btnOpenEditor: document.getElementById("btnOpenEditor"),
    mainTabs: document.getElementById("mainTabs"),
    windowContextLabel: document.getElementById("windowContextLabel"),
    windowContextLink: document.getElementById("windowContextLink"),
    sirmaToolbar: document.getElementById("sirmaToolbar"),
    sirmaFilters: document.getElementById("sirmaFilters"),
    sirmaSearchInput: document.getElementById("sirmaSearchInput"),
    productStrip: document.getElementById("productStrip"),
    tiersSection: document.getElementById("tiersSection"),
    qtySectionTitle: document.getElementById("qtySectionTitle"),
    qtyRangeHint: document.getElementById("qtyRangeHint"),
    btnToggleLargeTiers: document.getElementById("btnToggleLargeTiers"),
    customQtyForm: document.getElementById("customQtyForm"),
    customQtyInput: document.getElementById("customQtyInput"),
    customQtyBtn: document.getElementById("customQtyBtn"),
    customQtyErr: document.getElementById("customQtyErr"),
    tierList: document.getElementById("tierList"),
    configPanel: document.getElementById("configPanel"),
    internalBar: document.getElementById("internalBar"),
    coeffInput: document.getElementById("coeffInput"),
    discountInput: document.getElementById("discountInput"),
    discountLabel: document.getElementById("discountLabel"),
    costInput: document.getElementById("costInput"),
    formulaBar: document.getElementById("formulaBar"),
    formulaText: document.getElementById("formulaText"),
    activeSummaryCard: document.getElementById("activeSummaryCard"),
    footerProdLine: document.getElementById("footerProdLine"),
    footerSpecLine: document.getElementById("footerSpecLine"),
    footerNetLbl: document.getElementById("footerNetLbl"),
    footerNet: document.getElementById("footerNet"),
    footerVat: document.getElementById("footerVat"),
    footerGross: document.getElementById("footerGross"),
    footerMargin: document.getElementById("footerMargin"),
    btnCopyLink: document.getElementById("btnCopyLink"),
    btnCopyOffer: document.getElementById("btnCopyOffer"),
    editorModal: document.getElementById("editorModal"),
    editorModalSheet: document.getElementById("editorModalSheet"),
    toast: document.getElementById("toast"),
  };

  function getTabSettings() {
    return state.settings[state.activeTab] || state.settings.indigo;
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 2400);
  }

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadLocalFallbackScript() {
    if (window.INDIGO_MVP_BUNDLE) return Promise.resolve(window.INDIGO_MVP_BUNDLE);
    if (state.fallbackLoaded) return Promise.resolve(window.INDIGO_MVP_BUNDLE || null);
    state.fallbackLoaded = true;
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "data/local-fallback-bundle.js";
      s.onload = () => resolve(window.INDIGO_MVP_BUNDLE || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  async function fetchJsonWithFallback(slug) {
    try {
      const resp = await fetch("data/" + slug + ".json");
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return await resp.json();
    } catch (_) {
      const bundle = await loadLocalFallbackScript();
      if (bundle && bundle[slug]) return bundle[slug];
      throw new Error("Nepavyko užkrauti data/" + slug + ".json");
    }
  }

  async function ensureAllBaseCatalogs() {
    const tasks = [];
    if (!state.stdData) tasks.push(fetchJsonWithFallback("standartine-spauda").then((d) => (state.stdData = d)));
    if (!state.uv3dData) tasks.push(fetchJsonWithFallback("3d-uv-lakavimas").then((d) => (state.uv3dData = d)));
    if (!state.sirmaData) tasks.push(fetchJsonWithFallback("sirma-kainos").then((d) => (state.sirmaData = d)));
    if (tasks.length) await Promise.all(tasks);
  }

  async function ensureFoilData(slug) {
    if (state.foilCache[slug]) return state.foilCache[slug];
    const data = await fetchJsonWithFallback(slug);
    state.foilCache[slug] = data;
    return data;
  }

  function applySharedCatalogOverlay(catalog) {
    if (!catalog || typeof catalog !== "object") return;
    if (catalog.standartineSpauda) state.stdData = catalog.standartineSpauda;
    if (catalog.uv3dLakavimas) state.uv3dData = catalog.uv3dLakavimas;
    if (catalog.sirmaKainos) state.sirmaData = catalog.sirmaKainos;
    if (catalog.foilOverrides) state.foilOverrides = catalog.foilOverrides;
  }

  function renderSyncPill() {
    const label = state.sync.statusLabel || "Vietinė kopija (neprisijungta prie serverio)";
    const who =
      state.sync.meta && state.sync.meta.updatedBy ? " · " + state.sync.meta.updatedBy : "";
    els.syncStatusPill.textContent = label + (state.sync.source === "remote" ? who : "");
    els.syncStatusPill.classList.toggle("is-remote", state.sync.source === "remote");
  }

  function getIndigoConfig(productId) {
    const meta = E.INDIGO_EXCEL_PRODUCTS[productId];
    if (!state.indigoConfigs[productId]) {
      state.indigoConfigs[productId] = { ...(meta ? meta.defaultConfig : {}) };
    }
    return state.indigoConfigs[productId];
  }

  function renderFormatSvg(code) {
    const meta = E.FORMAT_META[code] || { w: 210, h: 297 };
    if (meta.kind === "folder") {
      return (
        '<svg width="30" height="32" viewBox="0 0 30 32" fill="none" aria-hidden="true">' +
        '<path d="M4 5h9l2.5 3H26v19H4V5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<line x1="15" y1="8" x2="15" y2="27" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" opacity="0.5"/>' +
        "</svg>"
      );
    }
    const maxDim = Math.max(meta.w, meta.h);
    const rw = Math.max(10, Math.round((meta.w / maxDim) * 26));
    const rh = Math.max(10, Math.round((meta.h / maxDim) * 26));
    const x = Math.round((32 - rw) / 2);
    const y = Math.round((32 - rh) / 2);
    return (
      '<svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<rect x="' + x + '" y="' + y + '" width="' + rw + '" height="' + rh + '" rx="1.5" stroke="currentColor" stroke-width="1.6"/>' +
      "</svg>"
    );
  }

  function formatBtnText(el, active) {
    el.classList.toggle("is-active", active);
  }

  // ==================== URL STATE SYNC ====================

  function applyUrlParams() {
    const sp = new URLSearchParams(window.location.search);
    const tab = sp.get("tab");
    if (tab === "indigo" || tab === "sirma" || tab === "foil") state.activeTab = tab;

    if (state.activeTab === "indigo") {
      const pid = sp.get("prod");
      if (pid && E.INDIGO_EXCEL_PRODUCTS[pid]) state.indigoProductId = pid;
      const cfg = getIndigoConfig(state.indigoProductId);
      const fmt = sp.get("fmt");
      const col = sp.get("col");
      const fld = sp.get("fld");
      const lam = sp.get("lam");
      const uv = sp.get("uv");
      const rnd = sp.get("rnd");
      const th = sp.get("th");
      if (fmt) cfg.format = fmt;
      if (col) cfg.color = col;
      if (fld) cfg.folding = fld;
      if (lam) cfg.lamination = lam;
      if (uv) cfg.uv3d = uv;
      if (rnd === "1") cfg.rounding = true;
      if (th) cfg.thickness = th;
      const unit = sp.get("unit");
      if (unit) state.indigoUnits[state.indigoProductId] = unit;
      const q = sp.get("qty");
      if (q) {
        state.indigoActiveKeys[state.indigoProductId] = q;
        if (Number(q) > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
      }
    } else if (state.activeTab === "sirma") {
      const pid = sp.get("prod");
      if (pid) state.sirmaProductId = pid;
      const fmt = sp.get("fmt");
      const pap = sp.get("pap");
      const col = sp.get("col");
      if (fmt || pap || col) {
        state.sirmaSelections[state.sirmaProductId] = {
          formatId: fmt || undefined,
          paper: pap || undefined,
          color: col || undefined,
        };
      }
      const unit = sp.get("unit");
      if (unit) state.sirmaUnits[state.sirmaProductId] = unit;
      const q = sp.get("qty");
      if (q) {
        state.sirmaActiveKeys[state.sirmaProductId] = q;
        if (Number(q) > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
      }
      const addons = sp.get("addons");
      if (addons) {
        const map = {};
        addons.split(",").filter(Boolean).forEach((id) => (map[id] = true));
        state.sirmaAddons[state.sirmaProductId] = map;
      }
    } else {
      const slug = sp.get("prod");
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === slug);
      if (meta) {
        state.foilSlug = meta.slug;
        state.foilParams = { ...meta.defaults };
        for (const k of meta.paramOrder) {
          const val = sp.get("p_" + k);
          if (val) state.foilParams[k] = val;
        }
        const q = sp.get("qty");
        if (q) {
          state.foilActiveKey = q;
          if (Number(q) > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
        }
      }
    }

    const s = getTabSettings();
    const partner = sp.get("partner");
    if (partner === "1") s.isPartner = true;
    if (partner === "0") s.isPartner = false;
    const disc = sp.get("disc");
    if (disc != null && disc !== "" && Number.isFinite(Number(disc))) {
      s.discountPct = Math.max(0, Math.min(100, Number(disc)));
    }
    const coeff = sp.get("coeff");
    if (coeff != null && coeff !== "" && Number.isFinite(Number(coeff))) {
      s.coeff = Math.max(0.1, Math.min(5, Number(coeff)));
    }
  }

  function buildShareUrl() {
    const u = new URL(window.location.href);
    const sp = new URLSearchParams();
    sp.set("tab", state.activeTab);
    const s = getTabSettings();
    if (s.isPartner) sp.set("partner", "1");
    if (s.discountPct > 0) sp.set("disc", String(s.discountPct));
    if (Math.abs(s.coeff - 1) > 0.001) sp.set("coeff", String(s.coeff));

    if (state.activeTab === "indigo") {
      sp.set("prod", state.indigoProductId);
      const cfg = getIndigoConfig(state.indigoProductId);
      if (cfg.format) sp.set("fmt", cfg.format);
      if (cfg.color) sp.set("col", cfg.color);
      if (cfg.folding && cfg.folding !== "none") sp.set("fld", cfg.folding);
      if (cfg.lamination && cfg.lamination !== "none") sp.set("lam", cfg.lamination);
      if (cfg.uv3d && cfg.uv3d !== "none") sp.set("uv", cfg.uv3d);
      if (cfg.rounding) sp.set("rnd", "1");
      if (cfg.thickness) sp.set("th", cfg.thickness);
      const unit = state.indigoUnits[state.indigoProductId];
      if (unit) sp.set("unit", unit);
      const q = state.indigoActiveKeys[state.indigoProductId];
      if (q) sp.set("qty", q);
    } else if (state.activeTab === "sirma") {
      sp.set("prod", state.sirmaProductId);
      const sel = state.sirmaSelections[state.sirmaProductId];
      if (sel) {
        if (sel.formatId) sp.set("fmt", sel.formatId);
        if (sel.paper) sp.set("pap", sel.paper);
        if (sel.color) sp.set("col", sel.color);
      }
      const ad = state.sirmaAddons[state.sirmaProductId] || {};
      const enabled = Object.keys(ad).filter((k) => ad[k]);
      if (enabled.length) sp.set("addons", enabled.join(","));
      const unit = state.sirmaUnits[state.sirmaProductId];
      if (unit) sp.set("unit", unit);
      const q = state.sirmaActiveKeys[state.sirmaProductId];
      if (q) sp.set("qty", q);
    } else {
      sp.set("prod", state.foilSlug);
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug);
      if (meta) {
        for (const k of meta.paramOrder) {
          if (state.foilParams[k] && state.foilParams[k] !== "none") sp.set("p_" + k, state.foilParams[k]);
        }
      }
      if (state.foilActiveKey) sp.set("qty", state.foilActiveKey);
    }

    u.search = sp.toString();
    return u.toString();
  }

  // ==================== SHARED RENDERERS ====================

  function syncInternalBarControls() {
    const s = getTabSettings();
    const activeEl = document.activeElement;

    els.internalBar.querySelectorAll("[data-partner-mode]").forEach((btn) => {
      formatBtnText(btn, (btn.dataset.partnerMode === "partner") === Boolean(s.isPartner));
    });
    els.discountLabel.textContent = s.isPartner ? "Partnerio nuolaida (%)" : "Nuolaida (%)";

    if (activeEl !== els.coeffInput) els.coeffInput.value = Number(s.coeff).toFixed(2);
    els.internalBar.querySelectorAll("[data-coeff]").forEach((btn) => {
      formatBtnText(btn, Math.abs(Number(btn.dataset.coeff) - Number(s.coeff)) < 0.001);
    });

    if (activeEl !== els.discountInput) els.discountInput.value = String(s.discountPct);
    els.internalBar.querySelectorAll("[data-discount]").forEach((btn) => {
      formatBtnText(btn, Number(btn.dataset.discount) === Number(s.discountPct));
    });

    els.internalBar.querySelectorAll("[data-cost-mode]").forEach((btn) => {
      formatBtnText(btn, btn.dataset.costMode === s.costMode);
    });
    if (activeEl !== els.costInput) {
      if (s.costMode === "manual") {
        els.costInput.value = s.costManual == null ? "" : String(s.costManual);
        els.costInput.placeholder = "€";
      } else {
        els.costInput.value = s.costPct == null ? "" : String(s.costPct);
        els.costInput.placeholder = "nenurodyta";
      }
    }
  }

  function renderTabsAndProductStrip() {
    els.mainTabs.querySelectorAll(".main-tab").forEach((btn) => {
      const isAct = btn.dataset.tab === state.activeTab;
      btn.classList.toggle("is-active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
      const badge = btn.querySelector(".tab-state");
      if (badge) badge.textContent = isAct ? "Aktyvus" : "Atidaryti";
    });

    // WINDOW 1: Indigo PRO kainoraštis
    if (state.activeTab === "indigo") {
      els.sirmaToolbar.classList.add("is-hidden");
      els.headerSourcePill.textContent = "1 · Indigo PRO kainoraštis";
      els.headerSourcePill.classList.remove("is-outline");
      els.windowContextLabel.textContent = "1 langas · Indigo PRO kainoraštis (5 gaminiai)";
      els.windowContextLink.innerHTML =
        "Šaltiniai: <code>kainynas 2025 02 26.xlsx</code> · <code>3D UV lakavimo kainos-IND-0.xls</code> · kainos be PVM";

      els.productStrip.innerHTML = INDIGO_ORDER.map((id) => {
        const meta = E.INDIGO_EXCEL_PRODUCTS[id];
        const active = id === state.indigoProductId;
        return (
          '<button type="button" class="prod-pill' +
          (active ? " is-active" : "") +
          '" data-indigo-prod="' +
          escHtml(id) +
          '" role="radio" aria-checked="' +
          (active ? "true" : "false") +
          '">' +
          escHtml(meta.name) +
          "</button>"
        );
      }).join("");
      return;
    }

    // WINDOW 3: chromaprint.lt · Aukso folija
    if (state.activeTab === "foil") {
      els.sirmaToolbar.classList.add("is-hidden");
      els.headerSourcePill.textContent = "3 · chromaprint.lt";
      els.headerSourcePill.classList.remove("is-outline");
      els.windowContextLabel.textContent = "3 langas · chromaprint.lt aukso folija (7 gaminiai)";
      els.windowContextLink.innerHTML =
        'Šaltinis: <a href="https://chromaprint.lt/lt/ulotki-zlocone" target="_blank" rel="noopener noreferrer">https://chromaprint.lt/lt/ulotki-zlocone</a> · kainos be PVM';

      els.productStrip.innerHTML = E.FOIL_PRODUCTS.map((p) => {
        const active = p.slug === state.foilSlug;
        return (
          '<button type="button" class="prod-pill' +
          (active ? " is-active" : "") +
          '" data-foil-slug="' +
          escHtml(p.slug) +
          '" role="radio" aria-checked="' +
          (active ? "true" : "false") +
          '">' +
          escHtml(p.shortTitle) +
          "</button>"
        );
      }).join("");
      return;
    }

    // WINDOW 2: sirma.lt
    els.sirmaToolbar.classList.remove("is-hidden");
    const products = (state.sirmaData && state.sirmaData.products) || [];
    const pricedCount = products.filter((p) => p.hasPublicPrices).length;
    const quoteCount = products.length - pricedCount;

    els.headerSourcePill.textContent = "2 · sirma.lt";
    els.headerSourcePill.classList.add("is-outline");
    els.windowContextLabel.textContent =
      "2 langas · sirma.lt (" + pricedCount + " su vieša kaina, " + quoteCount + " tik užklausa)";
    els.windowContextLink.innerHTML =
      'Šaltinis: <a href="https://www.sirma.lt/" target="_blank" rel="noopener noreferrer">https://www.sirma.lt/</a> · kainos be PVM';

    els.sirmaFilters.querySelectorAll(".filter-btn").forEach((btn) => {
      const f = btn.dataset.filter;
      btn.classList.toggle("is-active", f === state.sirmaFilter);
      if (f === "all") btn.textContent = "Visi (" + products.length + ")";
      if (f === "priced") btn.textContent = "Su vieša kaina (" + pricedCount + ")";
      if (f === "quote") btn.textContent = "Tik užklausa (" + quoteCount + ")";
    });

    const q = state.sirmaSearch.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (state.sirmaFilter === "priced" && !p.hasPublicPrices) return false;
      if (state.sirmaFilter === "quote" && p.hasPublicPrices) return false;
      if (state.sirmaFilter === "outdoor" && p.category !== "outdoor") return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      els.productStrip.innerHTML =
        '<span class="block-hint">Pagal paiešką „' + escHtml(state.sirmaSearch) + '“ gaminių nerasta.</span>';
      return;
    }

    els.productStrip.innerHTML = filtered
      .map((p) => {
        const active = p.id === state.sirmaProductId;
        const quoteCls = p.hasPublicPrices ? "" : " is-quote";
        const tag = p.hasPublicPrices ? "" : '<span class="prod-tag">Tik užklausa</span>';
        return (
          '<button type="button" class="prod-pill' +
          quoteCls +
          (active ? " is-active" : "") +
          '" data-sirma-id="' +
          escHtml(p.id) +
          '" role="radio" aria-checked="' +
          (active ? "true" : "false") +
          '"><span>' +
          escHtml(p.name) +
          "</span>" +
          tag +
          "</button>"
        );
      })
      .join("");
  }

  function renderTopTierCards(allTiers, activeKey, settings, viewMeta) {
    const filtered = E.filterVisibleTiers(allTiers, state.showLargeTiers, activeKey);
    const hasAnyLarge = allTiers.some((t) => (t.rawQty != null ? t.rawQty : t.volume) > E.MAX_DEFAULT_QTY);

    els.qtySectionTitle.textContent = viewMeta.sectionTitle || "Tiražas";
    if (viewMeta.isSizeList) {
      els.qtyRangeHint.textContent = allTiers.length + " standartiniai dydžiai · be PVM";
      els.btnToggleLargeTiers.classList.add("is-hidden");
    } else {
      const vis = filtered.visible;
      const srcTiers = vis.filter((t) => !t.interpolated && !t.extrapolated);
      const minV = srcTiers.length ? srcTiers[0].volume : vis.length ? vis[0].volume : 0;
      const maxV = vis.length ? vis[vis.length - 1].volume : 0;
      const uLbl = viewMeta.unitLabel || "vnt.";
      els.qtyRangeHint.textContent = viewMeta.allowLowExtrapolation
        ? "Šaltinio lentelė: " + E.formatInt(minV) + " – " + E.formatInt(maxV) + " " + uLbl + " · nuosavas nuo 1 " + uLbl + " (be PVM)"
        : "Šaltinio ribos: " + E.formatInt(minV) + " – " + E.formatInt(maxV) + " " + uLbl + " (be PVM)";

      if (hasAnyLarge) {
        els.btnToggleLargeTiers.classList.remove("is-hidden");
        els.btnToggleLargeTiers.setAttribute("aria-pressed", state.showLargeTiers ? "true" : "false");
        els.btnToggleLargeTiers.classList.toggle("is-active", state.showLargeTiers);
        els.btnToggleLargeTiers.textContent = state.showLargeTiers
          ? "Rodyti iki 1 000"
          : "Rodyti > 1 000 (+" + filtered.hiddenCount + ")";
      } else {
        els.btnToggleLargeTiers.classList.add("is-hidden");
      }
    }

    els.tierList.classList.toggle("is-scrollable", filtered.visible.length > 12);

    els.tierList.innerHTML = filtered.visible
      .map((t) => {
        const pr = E.evaluatePricing(t.basePrice, t.volume, settings);
        const isActive = t.key === activeKey;
        const cardCls =
          "tier-card" + (isActive ? " is-active" : "") + (pr.isBelowCost ? " is-below-cost" : "");

        let marginHtml = "";
        if (pr.hasCost) {
          const marginShort = pr.isBelowCost
            ? "Žemiau savikainos"
            : (pr.marginEur >= 0 ? "+" : "") +
              E.formatEur(pr.marginEur) +
              " · " +
              String(pr.marginPct).replace(".", ",") +
              " %";
          const marginCls = pr.isBelowCost ? " is-danger" : pr.isLowMargin ? " is-low" : "";
          marginHtml = '<span class="internal-margin' + marginCls + '">' + escHtml(marginShort) + "</span>";
        }

        const qtyMain = t.displayQtyLabel || E.formatInt(t.volume) + " " + (viewMeta.unitLabel || "vnt.");
        const unitDenom = t.unitDenom || viewMeta.unitDenom || "vnt.";
        const leadText = [t.productionType, t.leadTime].filter(Boolean).join(" · ");
        const srcBadge = t.extrapolated
          ? "Mažas tiražas · be PVM"
          : t.sourceFile
          ? t.sourceFile + " · be PVM"
          : (t.sourceLabel || "Bazė") + " · be PVM";

        let hintHtml = "";
        if (t.cheaperHint) {
          hintHtml =
            '<span class="tier-hint">' +
            E.formatInt(t.cheaperHint.targetQty) +
            " vnt. pigiau (" +
            E.formatEur(t.cheaperHint.targetBasePrice) +
            ")</span>";
        }

        const isCustomCard = Boolean(t.interpolated || t.extrapolated);
        const badgeTagHtml = t.extrapolated
          ? '<span class="tier-tag is-extrapolated">' + escHtml(t.extrapolationBadge || "Ekstrapoliuota") + "</span>"
          : t.interpolated
          ? '<span class="tier-tag">Interpoliuota</span>'
          : "";
        const removeCustomHtml = isCustomCard
          ? '<span role="button" tabindex="0" class="tier-remove-btn" data-remove-custom="1" title="Pašalinti laikiną tiražą" aria-label="Pašalinti laikiną tiražą">×</span>'
          : "";

        return (
          '<button type="button" class="' +
          cardCls +
          (isCustomCard ? " is-custom-tier" : "") +
          '" data-tier-key="' +
          escHtml(t.key) +
          '" role="radio" aria-checked="' +
          (isActive ? "true" : "false") +
          '">' +
          '<div class="tier-card-top">' +
          '<span class="tier-qty">' +
          escHtml(qtyMain) +
          "</span>" +
          '<span class="tier-card-top-right">' +
          (leadText ? '<span class="tier-lead-badge">' + escHtml(leadText) + "</span>" : "") +
          removeCustomHtml +
          "</span>" +
          "</div>" +
          '<div class="tier-card-price">' +
          '<span class="price-main">' +
          E.formatEur(pr.netPrice) +
          "</span>" +
          '<span class="price-vat">(' +
          E.formatEur(pr.grossPrice) +
          " su PVM)</span>" +
          "</div>" +
          '<span class="tier-src-tag">' +
          escHtml(srcBadge) +
          "</span>" +
          (t.subQtyLabel ? '<span class="tier-sub">' + escHtml(t.subQtyLabel) + "</span>" : "") +
          badgeTagHtml +
          hintHtml +
          '<div class="tier-card-foot">' +
          '<span class="unit-price">' +
          E.formatUnitEur(pr.unitNet) +
          " / " +
          escHtml(unitDenom) +
          "</span>" +
          marginHtml +
          "</div>" +
          "</button>"
        );
      })
      .join("");
  }

  function renderActiveSummary(view) {
    if (!view || !view.pricing) {
      els.activeSummaryCard.classList.add("is-hidden");
      return;
    }
    els.activeSummaryCard.classList.remove("is-hidden");
    const pr = view.pricing;
    const s = getTabSettings();
    const baseRowLabel = view.extrapolated
      ? "Ekstrapoliuota bazė (" + view.extrapolationBadge + " · be PVM)"
      : "Bazinė kaina (" + view.baseSourceLabel + " · be PVM)";

    let costAndMarginRows = "";
    if (pr.hasCost) {
      const marginCls = pr.isBelowCost ? " is-danger" : pr.isLowMargin ? " is-low" : " is-ok";
      const costHint = s.costMode === "manual" ? "rankinė" : String(s.costPct) + " % nuo bazės";
      costAndMarginRows =
        '<div class="summary-row"><span>Savikaina (' +
        escHtml(costHint) +
        ')</span><span class="summary-val">' +
        E.formatEur(pr.cost) +
        "</span></div>" +
        '<div class="summary-row is-strong"><span>Likusi marža</span><span class="summary-val' +
        marginCls +
        '">' +
        (pr.marginEur >= 0 ? "+" : "") +
        E.formatEur(pr.marginEur) +
        " (" +
        String(pr.marginPct).replace(".", ",") +
        " %)</span></div>";
    } else {
      costAndMarginRows =
        '<div class="summary-row"><span>Savikaina / marža</span><span class="summary-val is-muted">Savikaina nenurodyta</span></div>';
    }

    els.activeSummaryCard.innerHTML =
      '<div class="block-head">' +
      '<h2 class="block-title">Pasirinkto tiražo išklotinė</h2>' +
      '<span class="block-hint">' +
      escHtml(view.qtyDisplay) +
      "</span>" +
      "</div>" +
      '<div class="summary-rows">' +
      '<div class="summary-row"><span>' +
      escHtml(baseRowLabel) +
      '</span><span class="summary-val">' +
      E.formatEur(pr.basePrice) +
      "</span></div>" +
      (pr.discountPct > 0
        ? '<div class="summary-row"><span>' +
          (pr.isPartner ? "Partnerio nuolaida" : "Nuolaida") +
          " (" +
          String(pr.discountPct).replace(".", ",") +
          ' %)</span><span class="summary-val">−' +
          E.formatEur(pr.discountAmount) +
          "</span></div>"
        : "") +
      '<div class="summary-row is-strong"><span>Galutinė kaina be PVM</span><span class="summary-val">' +
      E.formatEur(pr.netPrice) +
      "</span></div>" +
      '<div class="summary-row"><span>PVM (21 %)</span><span class="summary-val">' +
      E.formatEur(pr.vatAmount) +
      "</span></div>" +
      '<div class="summary-row is-strong"><span>Galutinė kaina su PVM</span><span class="summary-val">' +
      E.formatEur(pr.grossPrice) +
      "</span></div>" +
      '<div class="summary-row"><span>Vieneto kaina be PVM</span><span class="summary-val">' +
      E.formatUnitEur(pr.unitNet) +
      " / " +
      escHtml(view.unitDenom) +
      "</span></div>" +
      (view.leadTime
        ? '<div class="summary-row"><span>Gamybos terminas</span><span class="summary-val">' +
          escHtml(view.leadTime) +
          "</span></div>"
        : "") +
      costAndMarginRows +
      "</div>" +
      (view.extrapolated
        ? '<div class="extrapolation-alert"><strong>' +
          escHtml(view.extrapolationBadge) +
          ":</strong> mažas tiražas apskaičiuotas ekstrapoliacija (paruošimas + kintamoji vieneto dalis). Prieš galutinį pasiūlymą patikrinkite su gamyba.</div>"
        : "") +
      (pr.hasCost && pr.isBelowCost
        ? '<div class="cost-alert">Kaina po nuolaidos yra žemiau nustatytos savikainos — reikalingas patvirtinimas.</div>'
        : "");
  }

  function renderFooter(view) {
    state.currentView = view;
    renderActiveSummary(view);

    if (!view || !view.pricing) {
      els.footerProdLine.textContent = view ? view.productTitle + " — tik užklausa" : "—";
      els.footerSpecLine.textContent = "sirma.lt viešos kainos nėra (tik užklausa)";
      els.footerNetLbl.textContent = "Be PVM";
      els.footerNet.textContent = "—";
      els.footerVat.textContent = "—";
      els.footerGross.textContent = "—";
      els.footerMargin.textContent = "—";
      els.footerMargin.className = "footer-val";
      els.btnCopyOffer.disabled = true;
      els.btnCopyOffer.textContent = "Kainos nėra";
      return;
    }

    const pr = view.pricing;
    els.footerProdLine.textContent = view.productTitle + " · " + view.qtyDisplay;
    els.footerSpecLine.textContent = view.specShortLine + (view.leadTime ? " · " + view.leadTime : "");
    els.footerNetLbl.textContent =
      pr.isPartner && pr.discountPct > 0
        ? "Partneriui (−" + String(pr.discountPct).replace(".", ",") + " %)"
        : "Be PVM";
    els.footerNet.textContent = E.formatEur(pr.netPrice);
    els.footerVat.textContent = E.formatEur(pr.vatAmount);
    els.footerGross.textContent = E.formatEur(pr.grossPrice);

    if (pr.hasCost) {
      els.footerMargin.textContent = pr.isBelowCost
        ? "Žemiau savikainos"
        : (pr.marginEur >= 0 ? "+" : "") +
          E.formatEur(pr.marginEur) +
          " (" +
          String(pr.marginPct).replace(".", ",") +
          " %)";
      els.footerMargin.className =
        "footer-val " + (pr.isBelowCost ? "is-danger" : pr.isLowMargin ? "is-low" : "is-ok");
    } else {
      els.footerMargin.textContent = "Savikaina nenurodyta";
      els.footerMargin.className = "footer-val is-muted";
    }

    els.btnCopyOffer.disabled = false;
    els.btnCopyOffer.textContent = "Kopijuoti pasiūlymą";
  }

  // ==================== WINDOW 1: INDIGO PRO KAINORAŠTIS ====================

  async function renderIndigoTab() {
    try {
      await ensureAllBaseCatalogs();
    } catch (err) {
      els.tiersSection.classList.add("is-hidden");
      els.configPanel.innerHTML =
        '<div class="quote-card"><h2 class="quote-heading">Klaida kraunant kainoraštį</h2><p class="quote-desc">' +
        escHtml(err.message) +
        "</p></div>";
      renderFooter(null);
      return;
    }

    const pid = E.INDIGO_EXCEL_PRODUCTS[state.indigoProductId] ? state.indigoProductId : "skrajutes";
    state.indigoProductId = pid;
    const meta = E.INDIGO_EXCEL_PRODUCTS[pid];
    const cfg = getIndigoConfig(pid);
    const availableUnits = meta.allowedUnits || ["vnt"];
    let activeUnit = state.indigoUnits[pid] || meta.defaultUnit || availableUnits[0];
    if (!availableUnits.includes(activeUnit)) activeUnit = availableUnits[0];
    state.indigoUnits[pid] = activeUnit;

    const comp = E.computeIndigoExcelProduct(state.stdData, state.uv3dData, pid, cfg, activeUnit);
    if (!comp) {
      els.tiersSection.classList.add("is-hidden");
      els.configPanel.innerHTML = '<div class="quote-card"><h2 class="quote-heading">Klaida skaičiuojant kainyną</h2></div>';
      renderFooter(null);
      return;
    }
    state.indigoConfigs[pid] = comp.resolvedConfig;
    els.headerMeta.textContent = comp.sourceFile + " · be PVM (EUR)";

    let blocksHtml = "";

    if (pid === "skrajutes") {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas</h2><span class="block-hint">130 g kreidinis popierius (be laminavimo)</span></div>' +
        '<div class="format-grid">' +
        comp.formats
          .map((f) => {
            const fm = E.FORMAT_META[f] || { name: f, dims: "" };
            return (
              '<button type="button" class="format-card' +
              (comp.resolvedConfig.format === f ? " is-active" : "") +
              '" data-indigo-field="format" data-indigo-val="' +
              escHtml(f) +
              '"><span class="format-svg">' +
              renderFormatSvg(f) +
              '</span><span class="format-name">' +
              escHtml(fm.name) +
              '</span><span class="format-dims">' +
              escHtml(fm.dims) +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>";

      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>' +
        '<div class="wide-grid">' +
        ["4+4", "4+0"]
          .map((c) => {
            const valid = comp.validColors.includes(c);
            const act = comp.resolvedConfig.color === c;
            return (
              '<button type="button" class="opt-btn' +
              (act ? " is-active" : "") +
              '" data-indigo-field="color" data-indigo-val="' +
              escHtml(c) +
              '"' +
              (!valid ? " disabled" : "") +
              "><span>" +
              (c === "4+4" ? "4+4 dvipusė spalvota" : "4+0 vienpusė spalvota") +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>";

      if (comp.validFoldings.length > 1) {
        blocksHtml +=
          '<div class="config-block"><div class="block-head"><h2 class="block-title">Lenkimas</h2></div><div class="wide-grid">' +
          [
            { id: "none", label: "Be lenkimo (skrajutė)" },
            { id: "1_2_folds", label: "1 arba 2 lenkimai (lankstinukas)" },
          ]
            .map(
              (fl) =>
                '<button type="button" class="opt-btn' +
                (comp.resolvedConfig.folding === fl.id ? " is-active" : "") +
                '" data-indigo-field="folding" data-indigo-val="' +
                escHtml(fl.id) +
                '"><span>' +
                escHtml(fl.label) +
                "</span></button>"
            )
            .join("") +
          "</div></div>";
      }
    } else if (pid === "lankstinukai") {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas ir parametrai</h2></div>' +
        '<div class="opt-grid"><div class="opt-btn is-active" style="cursor:default;"><span>A4 (210 × 297 mm) · 4+4 · 1 arba 2 lenkimai · 130 g kreidinis</span></div></div></div>';
    } else if (pid === "vizitines") {
      const ad = comp.addonsData;
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas ir popierius</h2></div>' +
        '<div class="opt-grid"><div class="opt-btn is-active" style="cursor:default;"><span>' +
        escHtml(comp.format + " · " + comp.paper) +
        "</span></div></div></div>";

      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Spalvingumas</h2><span class="block-hint">Bazinė spauda 1–2 d. d.</span></div>' +
        '<div class="wide-grid">' +
        ["4+4", "4+0"]
          .map(
            (c) =>
              '<button type="button" class="opt-btn' +
              (comp.resolvedConfig.color === c ? " is-active" : "") +
              '" data-indigo-field="color" data-indigo-val="' +
              escHtml(c) +
              '"><span>' +
              (c === "4+4" ? "4+4 dvipusė spalvota" : "4+0 vienpusė spalvota") +
              "</span></button>"
          )
          .join("") +
        "</div></div>";

      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Laminavimas 1+1</h2><span class="block-hint">Su priedais: 3–4 d. d.</span></div>' +
        '<div class="opt-grid">' +
        Object.keys(ad.lamination)
          .map(
            (k) =>
              '<button type="button" class="opt-btn' +
              (comp.resolvedConfig.lamination === k ? " is-active" : "") +
              '" data-indigo-field="lamination" data-indigo-val="' +
              escHtml(k) +
              '"><span>' +
              escHtml(ad.lamination[k].label) +
              "</span></button>"
          )
          .join("") +
        "</div></div>";

      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">3D UV lakas (44 mic)</h2></div>' +
        '<div class="opt-grid">' +
        Object.keys(ad.uv3d)
          .map(
            (k) =>
              '<button type="button" class="opt-btn' +
              (comp.resolvedConfig.uv3d === k ? " is-active" : "") +
              '" data-indigo-field="uv3d" data-indigo-val="' +
              escHtml(k) +
              '"><span>' +
              escHtml(ad.uv3d[k].label) +
              "</span></button>"
          )
          .join("") +
        "</div></div>";

      const rndOn = Boolean(comp.resolvedConfig.rounding);
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Papildomi darbai</h2></div>' +
        '<div class="opt-grid"><button type="button" class="opt-btn' +
        (rndOn ? " is-active" : "") +
        '" data-indigo-toggle="rounding" aria-pressed="' +
        (rndOn ? "true" : "false") +
        '"><span>Kampų apvalinimas</span><span class="opt-check">' +
        (rndOn ? "✓" : "") +
        "</span></button></div></div>";
    } else if (pid === "blankai") {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Specifikacija</h2></div>' +
        '<div class="opt-grid"><div class="opt-btn is-active" style="cursor:default;"><span>' +
        escHtml(comp.format + " · " + comp.color + " · " + comp.paper) +
        "</span></div></div></div>";
    } else if (pid === "uv3d_a3") {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Lako storis (mikronai)</h2><span class="block-hint">A3 · 1+0</span></div>' +
        '<div class="opt-grid">' +
        comp.thicknesses
          .map(
            (th) =>
              '<button type="button" class="opt-btn' +
              (comp.resolvedConfig.thickness === th.id ? " is-active" : "") +
              '" data-indigo-field="thickness" data-indigo-val="' +
              escHtml(th.id) +
              '"><span>' +
              escHtml(th.label) +
              "</span></button>"
          )
          .join("") +
        "</div></div>";
    }

    const unitLabels = { vnt: "vnt.", lapai: "lapai (A3)" };
    blocksHtml +=
      '<div class="config-block"><div class="unit-row">' +
      '<div><h2 class="block-title">Matavimo vienetas</h2><span class="block-hint">' +
      (comp.allowedUnits.length > 1
        ? "Keičia kiekio ir vieneto kainos atvaizdavimą"
        : "Šiam gaminiui taikomas tik šis vienetas") +
      "</span></div>" +
      '<div class="seg-toggle" role="group" aria-label="Matavimo vienetas">' +
      comp.allowedUnits
        .map(
          (u) =>
            '<button type="button" class="seg-btn' +
            (u === activeUnit ? " is-active" : "") +
            '" data-indigo-unit="' +
            escHtml(u) +
            '">' +
            escHtml(unitLabels[u] || u) +
            "</button>"
        )
        .join("") +
      "</div></div></div>";

    blocksHtml +=
      '<div class="info-note"><strong>Oficialus Indigo PRO kainoraštis:</strong> <code>' +
      escHtml(comp.sourceFile) +
      "</code> (kainos EUR be PVM)." +
      (comp.conditions
        ? '<div class="vat-callout">Techninės sąlygos: ' + escHtml(comp.conditions) + "</div>"
        : "") +
      "</div>";

    els.configPanel.innerHTML = blocksHtml;

    const baseTiers = comp.tiers;
    const customList = state.indigoCustomTiers[pid] || [];
    const allTiers = baseTiers.slice();
    for (const c of customList) {
      const res = E.interpolateTier(baseTiers, c.volume, {
        allowDecimal: false,
        allowLowExtrapolation: true,
        lowBadgeMode: "indigo",
      });
      if (!res.error && !res.exact && res.tier) allTiers.push(res.tier);
    }
    allTiers.sort((a, b) => a.volume - b.volume);

    let activeKey = state.indigoActiveKeys[pid];
    if (!allTiers.some((t) => t.key === activeKey)) {
      const defMatch = allTiers.find((t) => t.rawQty === meta.defaultQty);
      activeKey = defMatch ? defMatch.key : allTiers[0] ? allTiers[0].key : "";
      state.indigoActiveKeys[pid] = activeKey;
    }

    const activeTier = allTiers.find((t) => t.key === activeKey) || allTiers[0];
    const settings = getTabSettings();

    els.tiersSection.classList.remove("is-hidden");
    els.customQtyForm.classList.remove("is-hidden");
    els.customQtyInput.placeholder =
      activeUnit === "lapai" ? "Nuosavas kiekis (nuo 1 lapo)" : "Nuosavas tiražas (nuo 1, pvz., 10)";
    els.customQtyInput.step = "1";
    els.customQtyInput.min = "1";

    renderTopTierCards(allTiers, activeTier ? activeTier.key : "", settings, {
      sectionTitle: activeUnit === "lapai" ? "Kiekis (A3 lapai)" : "Tiražas",
      unitLabel: activeUnit === "lapai" ? "lapų" : "vnt.",
      unitDenom: activeTier ? activeTier.unitDenom : "vnt.",
      isSizeList: false,
      allowLowExtrapolation: true,
    });

    if (activeTier) {
      const pricing = E.evaluatePricing(activeTier.basePrice, activeTier.volume, settings);
      els.formulaText.textContent = E.formatFormulaLine(
        pricing,
        "Indigo PRO bazė (" + comp.sourceFile + ")",
        activeTier.extrapolationMeta
      );

      renderFooter({
        productTitle: comp.productTitle,
        baseSourceLabel: "Indigo PRO · " + comp.sourceFile,
        qtyDisplay: activeTier.displayQtyLabel,
        unitDenom: activeTier.unitDenom,
        interpolated: activeTier.interpolated,
        extrapolated: Boolean(activeTier.extrapolated),
        extrapolationBadge: activeTier.extrapolationBadge || "",
        leadTime: activeTier.leadTime || "",
        specLines: comp.specLines,
        specShortLine: comp.specShort,
        pricing,
      });
    } else {
      els.formulaText.textContent = "—";
      renderFooter(null);
    }
  }

  // ==================== WINDOW 2: SIRMA.LT ====================

  async function renderSirmaTab() {
    try {
      await ensureAllBaseCatalogs();
    } catch (err) {
      els.tiersSection.classList.add("is-hidden");
      els.configPanel.innerHTML =
        '<div class="quote-card"><h2 class="quote-heading">Klaida kraunant sirma.lt duomenis</h2><p class="quote-desc">' +
        escHtml(err.message) +
        "</p></div>";
      renderFooter(null);
      return;
    }

    const products = (state.sirmaData && state.sirmaData.products) || [];
    const product = products.find((p) => p.id === state.sirmaProductId) || products[0];
    state.sirmaProductId = product.id;

    els.headerMeta.textContent =
      "sirma.lt · tikrinta " +
      state.sirmaData.checkedAt +
      " · " +
      state.sirmaData.summary.pricedProducts +
      " su kaina, " +
      state.sirmaData.summary.quoteOnlyProducts +
      " tik užklausa";

    if (!product.hasPublicPrices) {
      els.tiersSection.classList.add("is-hidden");
      els.configPanel.innerHTML =
        '<div class="quote-card">' +
        '<span class="quote-badge">Tik individuali užklausa</span>' +
        '<h2 class="quote-heading">' +
        escHtml(product.name) +
        " — sirma.lt viešos kainos nėra (tik užklausa)</h2>" +
        '<p class="quote-desc">' +
        escHtml(product.note) +
        "</p>" +
        '<p class="quote-desc">Griežta taisyklė: išgalvotos ar formule sugeneruotos kainos nerodomos. Administratorius gali pridėti patikrintą kainą su data ir šaltiniu per „Redaguoti kainoraštį“.</p>' +
        '<div class="quote-meta">' +
        "<span>Tikrinta: <strong>" +
        escHtml(product.checkedAt) +
        "</strong></span>" +
        '<span>Šaltinis: <a href="' +
        escHtml(product.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        escHtml(product.url) +
        "</a></span>" +
        "</div></div>";

      els.formulaText.textContent = "sirma.lt viešos kainos nėra (tik užklausa) — formulė netaikoma.";
      renderFooter({ productTitle: product.name, pricing: null });
      return;
    }

    const desiredSel = state.sirmaSelections[product.id] || product.defaultSelection || {};
    const rec = E.reconcileSirmaVariant(product, desiredSel, null);
    state.sirmaSelections[product.id] = rec.selection;
    const variant = rec.variant;

    const availableUnits = E.getAvailableUnitsForSirma(product, variant);
    let activeUnit = state.sirmaUnits[product.id] || product.defaultUnit || availableUnits[0];
    if (!availableUnits.includes(activeUnit)) activeUnit = availableUnits[0];
    state.sirmaUnits[product.id] = activeUnit;

    const activeAddons = state.sirmaAddons[product.id] || {};
    let blocksHtml = "";

    if (rec.groups.formats.length > 1) {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas / Tipas</h2></div>' +
        '<div class="format-grid">' +
        rec.groups.formats
          .map((opt) => {
            const fm = E.FORMAT_META[opt.value] || { name: opt.label, dims: "" };
            return (
              '<button type="button" class="format-card' +
              (opt.active ? " is-active" : "") +
              '" data-sirma-field="formatId" data-sirma-val="' +
              escHtml(opt.value) +
              '"><span class="format-svg">' +
              renderFormatSvg(opt.value) +
              '</span><span class="format-name">' +
              escHtml(fm.name) +
              '</span><span class="format-dims">' +
              escHtml(fm.dims) +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>";
    } else {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Formatas</h2></div>' +
        '<div class="opt-grid"><div class="opt-btn is-active" style="cursor:default;"><span>' +
        escHtml(variant.format) +
        "</span></div></div></div>";
    }

    if (rec.groups.papers.length > 1) {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Popierius / Medžiaga</h2></div>' +
        '<div class="opt-grid">' +
        rec.groups.papers
          .map(
            (opt) =>
              '<button type="button" class="opt-btn' +
              (opt.active ? " is-active" : "") +
              '" data-sirma-field="paper" data-sirma-val="' +
              escHtml(opt.value) +
              '"' +
              (opt.disabled ? " disabled" : "") +
              "><span>" +
              escHtml(opt.label) +
              "</span></button>"
          )
          .join("") +
        "</div></div>";
    } else {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Popierius / Medžiaga</h2></div>' +
        '<div class="opt-grid"><div class="opt-btn is-active" style="cursor:default;"><span>' +
        escHtml(variant.paper) +
        "</span></div></div></div>";
    }

    if (rec.groups.colors.length > 1) {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Spalvingumas</h2></div>' +
        '<div class="wide-grid">' +
        rec.groups.colors
          .map(
            (opt) =>
              '<button type="button" class="opt-btn' +
              (opt.active ? " is-active" : "") +
              '" data-sirma-field="color" data-sirma-val="' +
              escHtml(opt.value) +
              '"' +
              (opt.disabled ? " disabled" : "") +
              "><span>" +
              escHtml(opt.label) +
              "</span></button>"
          )
          .join("") +
        "</div></div>";
    }

    if (variant.addonDefs && variant.addonDefs.length) {
      blocksHtml +=
        '<div class="config-block"><div class="block-head"><h2 class="block-title">Papildomi darbai (sirma.lt lentelė)</h2></div>' +
        '<div class="opt-grid">' +
        variant.addonDefs
          .map((ad) => {
            const on = Boolean(activeAddons[ad.id]);
            return (
              '<button type="button" class="opt-btn' +
              (on ? " is-active" : "") +
              '" data-sirma-addon="' +
              escHtml(ad.id) +
              '" aria-pressed="' +
              (on ? "true" : "false") +
              '"><span>' +
              escHtml(ad.label) +
              '</span><span class="opt-check">' +
              (on ? "✓" : "") +
              "</span></button>"
            );
          })
          .join("") +
        "</div></div>";
    }

    const unitLabels = {
      vnt: "vnt.",
      lapai: product.sheetUnitLabel === "lapelių" ? "lapai (lapeliai)" : "lapai (A3)",
      m2: "m²",
    };
    blocksHtml +=
      '<div class="config-block"><div class="unit-row">' +
      '<div><h2 class="block-title">Matavimo vienetas</h2><span class="block-hint">' +
      (availableUnits.length > 1
        ? "Keičia kiekio ir vieneto kainos atvaizdavimą"
        : "Šiam gaminiui taikomas tik šis vienetas") +
      "</span></div>" +
      '<div class="seg-toggle" role="group" aria-label="Matavimo vienetas">' +
      availableUnits
        .map(
          (u) =>
            '<button type="button" class="seg-btn' +
            (u === activeUnit ? " is-active" : "") +
            '" data-sirma-unit="' +
            escHtml(u) +
            '">' +
            escHtml(unitLabels[u] || u) +
            "</button>"
        )
        .join("") +
      "</div></div></div>";

    blocksHtml +=
      '<div class="info-note"><strong>Šaltinis:</strong> <a href="' +
      escHtml(product.url) +
      '" target="_blank" rel="noopener noreferrer">' +
      escHtml(product.url) +
      "</a>" +
      (product.secondaryUrl
        ? ' · <a href="' +
          escHtml(product.secondaryUrl) +
          '" target="_blank" rel="noopener noreferrer">bendri kvietimai (tik užklausa)</a>'
        : "") +
      " (tikrinta " +
      escHtml(product.checkedAt) +
      ")<br>" +
      escHtml(product.note) +
      (product.vatNote ? '<div class="vat-callout">' + escHtml(product.vatNote) + "</div>" : "") +
      "</div>";

    els.configPanel.innerHTML = blocksHtml;

    const baseTiers = E.computeSirmaTiers(product, variant, activeAddons, activeUnit);
    const isSizeList = product.mode === "size_list";
    const allowInterp = !isSizeList || activeUnit === "m2";
    const customList = state.sirmaCustomTiers[product.id] || [];
    const allTiers = baseTiers.slice();

    if (allowInterp) {
      for (const c of customList) {
        if (Boolean(c.isM2) !== (isSizeList && activeUnit === "m2")) continue;
        const res = E.interpolateTier(baseTiers, c.volume, {
          allowDecimal: isSizeList && activeUnit === "m2",
        });
        if (!res.error && !res.exact && res.tier) allTiers.push(res.tier);
      }
      if (!isSizeList || activeUnit === "m2") {
        allTiers.sort((a, b) => a.volume - b.volume || a.basePrice - b.basePrice);
      }
    }

    let activeKey = state.sirmaActiveKeys[product.id];
    if (!allTiers.some((t) => t.key === activeKey)) {
      const defKey = isSizeList ? product.defaultSize : String(product.defaultQty);
      const defMatch = allTiers.find((t) => t.key === defKey);
      activeKey = defMatch ? defMatch.key : allTiers[0] ? allTiers[0].key : "";
      state.sirmaActiveKeys[product.id] = activeKey;
    }

    const activeTier = allTiers.find((t) => t.key === activeKey) || allTiers[0];
    const settings = getTabSettings();

    els.tiersSection.classList.remove("is-hidden");
    if (allowInterp) {
      els.customQtyForm.classList.remove("is-hidden");
      if (isSizeList && activeUnit === "m2") {
        els.customQtyInput.placeholder = "Nuosavas plotas m² (pvz., 2,5)";
        els.customQtyInput.step = "0.05";
        els.customQtyInput.min = "0.05";
      } else {
        els.customQtyInput.placeholder =
          activeUnit === "lapai"
            ? "Nuosavas kiekis (" + (product.sheetUnitLabel || "lapų") + ")"
            : "Nuosavas tiražas (pvz., 750)";
        els.customQtyInput.step = "1";
        els.customQtyInput.min = "1";
      }
    } else {
      els.customQtyForm.classList.add("is-hidden");
    }

    renderTopTierCards(allTiers, activeTier ? activeTier.key : "", settings, {
      sectionTitle: isSizeList
        ? activeUnit === "m2"
          ? "Dydis / Plotas (m²)"
          : "Standartinis dydis (1 vnt.)"
        : activeUnit === "lapai"
        ? "Kiekis (lapai)"
        : "Tiražas",
      unitLabel: activeUnit === "lapai" ? product.sheetUnitLabel || "lapų" : product.unitLabel,
      unitDenom: activeTier ? activeTier.unitDenom : "vnt.",
      isSizeList,
    });

    if (activeTier) {
      const pricing = E.evaluatePricing(activeTier.basePrice, activeTier.volume, settings);
      let formulaStr = E.formatFormulaLine(pricing, "sirma.lt bazė");
      if (activeTier.originalGrossIncVat) {
        formulaStr +=
          " [sirma.lt lentelėje: " + E.formatEur(activeTier.originalGrossIncVat) + " su PVM]";
      }
      els.formulaText.textContent = formulaStr;

      const specLines = [
        "Formatas: " + (isSizeList ? activeTier.dimsCm || variant.format : variant.format),
        "Popierius / medžiaga: " + variant.paper.replace(/\s*\(Sirma akcinė\)/i, ""),
        "Spalvingumas: " + variant.color,
      ];
      if (activeTier.appliedAddonLabels && activeTier.appliedAddonLabels.length) {
        specLines.push("Papildomi darbai: " + activeTier.appliedAddonLabels.join(", "));
      }
      if (isSizeList && activeTier.areaM2) {
        specLines.push("Plotas: " + E.formatArea(activeTier.areaM2) + " m²");
      }

      renderFooter({
        productTitle: product.name,
        baseSourceLabel: "sirma.lt",
        qtyDisplay: activeTier.displayQtyLabel,
        unitDenom: activeTier.unitDenom,
        interpolated: activeTier.interpolated,
        specLines,
        specShortLine:
          (isSizeList ? activeTier.dimsCm || variant.format : variant.format) +
          " · " +
          variant.paper.replace(/\s*\(Sirma akcinė\)/i, "") +
          " · " +
          variant.color,
        pricing,
      });
    } else {
      els.formulaText.textContent = "—";
      renderFooter(null);
    }
  }

  // ==================== WINDOW 3: CHROMAPRINT.LT · AUKSO FOLIJA ====================

  async function renderFoilTab() {
    const meta = E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug) || E.FOIL_PRODUCTS[0];
    state.foilSlug = meta.slug;

    let dataset;
    try {
      dataset = await ensureFoilData(meta.slug);
    } catch (err) {
      els.tiersSection.classList.add("is-hidden");
      els.configPanel.innerHTML =
        '<div class="quote-card"><h2 class="quote-heading">Klaida kraunant duomenis</h2><p class="quote-desc">' +
        escHtml(err.message) +
        "</p></div>";
      renderFooter(null);
      return;
    }

    const rec = E.reconcileFoilSelection(dataset, meta.paramOrder, state.foilParams, null);
    state.foilParams = rec.params;
    const groups = E.getFoilOptionGroups(dataset, meta.paramOrder, state.foilParams);
    els.headerMeta.textContent = meta.id + " · " + dataset.total_variants + " variantų · be PVM (EUR)";

    const blocksHtml = groups
      .map((grp) => {
        const isFormat =
          grp.key === "paperFormat" ||
          grp.key === "paperFormatFolded" ||
          grp.key === "folderFormat" ||
          grp.key === "planoFormat";
        const isColor = grp.key === "color";
        const blockHint =
          grp.key === "foil"
            ? '<span class="block-hint">Būtinas aukso folijai (be laminavimo negaminama)</span>'
            : "";

        let innerHtml = "";
        if (isFormat) {
          innerHtml =
            '<div class="format-grid">' +
            grp.options
              .map((opt) => {
                const fm = E.FORMAT_META[opt.value] || { name: opt.label, dims: "" };
                return (
                  '<button type="button" class="format-card' +
                  (opt.active ? " is-active" : "") +
                  '" data-foil-param="' +
                  escHtml(grp.key) +
                  '" data-foil-val="' +
                  escHtml(opt.value) +
                  '"' +
                  (opt.disabled ? " disabled" : "") +
                  '><span class="format-svg">' +
                  renderFormatSvg(opt.value) +
                  '</span><span class="format-name">' +
                  escHtml(fm.name) +
                  '</span><span class="format-dims">' +
                  escHtml(fm.dims) +
                  "</span></button>"
                );
              })
              .join("") +
            "</div>";
        } else {
          const gridCls = isColor ? "wide-grid" : "opt-grid";
          innerHtml =
            '<div class="' +
            gridCls +
            '">' +
            grp.options
              .map(
                (opt) =>
                  '<button type="button" class="opt-btn' +
                  (opt.active ? " is-active" : "") +
                  '" data-foil-param="' +
                  escHtml(grp.key) +
                  '" data-foil-val="' +
                  escHtml(opt.value) +
                  '"' +
                  (opt.disabled ? " disabled" : "") +
                  "><span>" +
                  escHtml(opt.label) +
                  "</span></button>"
              )
              .join("") +
            "</div>";
        }

        return (
          '<div class="config-block"><div class="block-head"><h2 class="block-title">' +
          escHtml(grp.label) +
          "</h2>" +
          blockHint +
          "</div>" +
          innerHtml +
          "</div>"
        );
      })
      .join("");

    const foilNoteHtml =
      '<div class="info-note"><strong>Selektyvi aukso folija 1+0 įskaičiuota.</strong> ' +
      escHtml(meta.note) +
      "<br>Šaltinis: <code>data/" +
      escHtml(meta.slug) +
      ".json</code> (ChromaPrint grynosios kainos be PVM, EUR).</div>";

    els.configPanel.innerHTML = blocksHtml + foilNoteHtml;

    const baseTiers = E.getFoilTiers(dataset, rec.item, state.foilOverrides);
    const customList = state.foilCustomTiers[meta.slug] || [];
    const allTiers = baseTiers.slice();
    for (const c of customList) {
      const res = E.interpolateTier(baseTiers, c.volume, {
        allowDecimal: false,
        allowLowExtrapolation: true,
        lowBadgeMode: "foil",
      });
      if (!res.error && !res.exact && res.tier) allTiers.push(res.tier);
    }
    allTiers.sort((a, b) => a.volume - b.volume);

    if (!allTiers.some((t) => t.key === state.foilActiveKey)) {
      const defMatch = allTiers.find((t) => t.volume === meta.defaultVolume);
      state.foilActiveKey = defMatch ? defMatch.key : allTiers[0] ? allTiers[0].key : "";
    }

    const activeTier = allTiers.find((t) => t.key === state.foilActiveKey) || allTiers[0];
    const settings = getTabSettings();

    els.tiersSection.classList.remove("is-hidden");
    els.customQtyForm.classList.remove("is-hidden");
    els.customQtyInput.placeholder = "Nuosavas tiražas (1–1 000, pvz., 10)";
    els.customQtyInput.step = "1";
    els.customQtyInput.min = "1";

    renderTopTierCards(allTiers, activeTier ? activeTier.key : "", settings, {
      sectionTitle: "Tiražas",
      unitLabel: "vnt.",
      unitDenom: "vnt.",
      isSizeList: false,
      allowLowExtrapolation: true,
    });

    if (activeTier) {
      const pricing = E.evaluatePricing(activeTier.basePrice, activeTier.volume, settings);
      els.formulaText.textContent = E.formatFormulaLine(
        pricing,
        "ChromaPrint bazė",
        activeTier.extrapolationMeta
      );

      const specLines = meta.paramOrder.map(
        (k) => (E.PARAM_LABELS[k] || k) + ": " + E.getValueLabel(k, state.foilParams[k])
      );
      specLines.push("Aukso folija: Selektyvi aukso folija 1+0");

      renderFooter({
        productTitle: meta.title + " su aukso folija",
        baseSourceLabel: "ChromaPrint JSON",
        qtyDisplay: E.formatInt(activeTier.volume) + " vnt.",
        unitDenom: "vnt.",
        interpolated: activeTier.interpolated,
        extrapolated: Boolean(activeTier.extrapolated),
        extrapolationBadge: activeTier.extrapolationBadge || "",
        specLines,
        specShortLine: meta.paramOrder
          .map((k) => E.getValueLabel(k, state.foilParams[k]))
          .join(" · "),
        pricing,
      });
    } else {
      els.formulaText.textContent = "—";
      renderFooter(null);
    }
  }

  async function renderAll() {
    els.customQtyErr.classList.add("is-hidden");
    els.customQtyErr.textContent = "";
    renderSyncPill();
    if ((state.activeTab === "indigo" || state.activeTab === "sirma") && (!state.sirmaData || !state.stdData || !state.uv3dData)) {
      try {
        await ensureAllBaseCatalogs();
      } catch (_) {}
    }
    syncInternalBarControls();
    renderTabsAndProductStrip();
    if (state.activeTab === "indigo") await renderIndigoTab();
    else if (state.activeTab === "sirma") await renderSirmaTab();
    else await renderFoilTab();
  }

  // ==================== EDITOR INTEGRATION ====================

  const editor =
    Ed &&
    Ed.createCatalogEditor({
      modalEl: els.editorModal,
      sheetEl: els.editorModalSheet,
      getLiveCatalog: () => ({
        standartineSpauda: state.stdData,
        uv3dLakavimas: state.uv3dData,
        sirmaKainos: state.sirmaData,
        foilOverrides: state.foilOverrides,
      }),
      getSyncState: () => state.sync,
      getCurrentContext: () => {
        const tabLabels = {
          indigo: "1 · Indigo PRO kainoraštis",
          sirma: "2 · sirma.lt",
          foil: "3 · chromaprint.lt · Aukso folija",
        };
        const s = getTabSettings();
        return {
          activeTab: state.activeTab,
          windowLabel: tabLabels[state.activeTab] || "Visi langai / Bendra sąsaja",
          productName: state.currentView ? state.currentView.productTitle : "",
          pageUrl: buildShareUrl(),
          partnerDiscountPct: s.isPartner ? s.discountPct : s.partnerDiscountPct || 50,
          costPct: s.costMode === "pct" && s.costPct != null ? s.costPct : 60,
        };
      },
      onCatalogPublished: (newCatalog, meta, backupMeta, mode) => {
        applySharedCatalogOverlay(newCatalog);
        state.sync = {
          source: mode === "remote" ? "remote" : "local_override",
          apiBase: S.getApiBase(),
          meta,
          backupMeta,
          statusLabel:
            mode === "remote"
              ? "Bendras kainoraštis · atnaujinta " + S.formatTimestampLt(meta && meta.updatedAt)
              : "Vietinė kopija (neprisijungta prie serverio) · " +
                S.formatTimestampLt(meta && meta.updatedAt),
        };
        renderAll();
      },
      onNotify: showToast,
    });

  // ==================== EVENT HANDLERS ====================

  function bindEvents() {
    if (els.btnOpenFeedback) {
      els.btnOpenFeedback.addEventListener("click", () => {
        if (editor) editor.openFeedback();
      });
    }

    els.btnOpenEditor.addEventListener("click", async () => {
      await ensureAllBaseCatalogs().catch(() => {});
      if (editor) editor.open();
    });

    function clearCurrentCustomTier() {
      if (state.activeTab === "indigo") {
        delete state.indigoCustomTiers[state.indigoProductId];
        if (String(state.indigoActiveKeys[state.indigoProductId] || "").startsWith("custom_")) {
          delete state.indigoActiveKeys[state.indigoProductId];
        }
      } else if (state.activeTab === "sirma") {
        delete state.sirmaCustomTiers[state.sirmaProductId];
        if (String(state.sirmaActiveKeys[state.sirmaProductId] || "").startsWith("custom_")) {
          delete state.sirmaActiveKeys[state.sirmaProductId];
        }
      } else {
        delete state.foilCustomTiers[state.foilSlug];
        if (String(state.foilActiveKey || "").startsWith("custom_")) {
          state.foilActiveKey = "";
        }
      }
    }

    els.mainTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".main-tab[data-tab]");
      if (!btn || btn.dataset.tab === state.activeTab) return;
      clearCurrentCustomTier();
      state.activeTab = btn.dataset.tab;
      renderAll();
    });

    els.sirmaFilters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn[data-filter]");
      if (!btn) return;
      state.sirmaFilter = btn.dataset.filter;
      renderTabsAndProductStrip();
    });

    els.sirmaSearchInput.addEventListener("input", () => {
      state.sirmaSearch = els.sirmaSearchInput.value;
      renderTabsAndProductStrip();
    });

    els.btnToggleLargeTiers.addEventListener("click", () => {
      state.showLargeTiers = !state.showLargeTiers;
      renderAll();
    });

    els.productStrip.addEventListener("click", (e) => {
      const indBtn = e.target.closest("[data-indigo-prod]");
      if (indBtn) {
        const pid = indBtn.dataset.indigoProd;
        if (pid === state.indigoProductId) return;
        clearCurrentCustomTier();
        state.indigoProductId = pid;
        renderAll();
        return;
      }

      const sirmaBtn = e.target.closest("[data-sirma-id]");
      if (sirmaBtn) {
        const pid = sirmaBtn.dataset.sirmaId;
        if (pid === state.sirmaProductId) return;
        clearCurrentCustomTier();
        state.sirmaProductId = pid;
        renderAll();
        return;
      }

      const foilBtn = e.target.closest("[data-foil-slug]");
      if (foilBtn) {
        const slug = foilBtn.dataset.foilSlug;
        if (slug === state.foilSlug) return;
        const meta = E.FOIL_PRODUCTS.find((p) => p.slug === slug);
        if (!meta) return;
        clearCurrentCustomTier();
        state.foilSlug = meta.slug;
        state.foilParams = { ...meta.defaults };
        state.foilActiveKey = String(meta.defaultVolume);
        renderAll();
      }
    });

    els.configPanel.addEventListener("click", async (e) => {
      // Window 1: Indigo PRO kainoraštis
      const indOpt = e.target.closest("[data-indigo-field]");
      if (indOpt && !indOpt.disabled) {
        getIndigoConfig(state.indigoProductId)[indOpt.dataset.indigoField] = indOpt.dataset.indigoVal;
        renderIndigoTab();
        return;
      }

      const indToggle = e.target.closest("[data-indigo-toggle]");
      if (indToggle) {
        const cfg = getIndigoConfig(state.indigoProductId);
        cfg[indToggle.dataset.indigoToggle] = !cfg[indToggle.dataset.indigoToggle];
        renderIndigoTab();
        return;
      }

      const indUnit = e.target.closest("[data-indigo-unit]");
      if (indUnit) {
        state.indigoUnits[state.indigoProductId] = indUnit.dataset.indigoUnit;
        renderIndigoTab();
        return;
      }

      // Window 2: sirma.lt
      const sirmaOpt = e.target.closest("[data-sirma-field]");
      if (sirmaOpt && !sirmaOpt.disabled) {
        const field = sirmaOpt.dataset.sirmaField;
        const val = sirmaOpt.dataset.sirmaVal;
        const product = ((state.sirmaData && state.sirmaData.products) || []).find(
          (p) => p.id === state.sirmaProductId
        );
        if (!product) return;
        const rec = E.reconcileSirmaVariant(
          product,
          { ...(state.sirmaSelections[product.id] || {}), [field]: val },
          field
        );
        state.sirmaSelections[product.id] = rec.selection;
        renderSirmaTab();
        return;
      }

      const addonBtn = e.target.closest("[data-sirma-addon]");
      if (addonBtn) {
        const id = addonBtn.dataset.sirmaAddon;
        const cur = state.sirmaAddons[state.sirmaProductId] || {};
        state.sirmaAddons[state.sirmaProductId] = { ...cur, [id]: !cur[id] };
        renderSirmaTab();
        return;
      }

      const unitBtn = e.target.closest("[data-sirma-unit]");
      if (unitBtn) {
        state.sirmaUnits[state.sirmaProductId] = unitBtn.dataset.sirmaUnit;
        renderSirmaTab();
        return;
      }

      // Window 3: chromaprint.lt foil
      const foilOpt = e.target.closest("[data-foil-param]");
      if (foilOpt && !foilOpt.disabled) {
        const key = foilOpt.dataset.foilParam;
        const val = foilOpt.dataset.foilVal;
        const meta = E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug);
        const dataset = await ensureFoilData(state.foilSlug);
        const rec = E.reconcileFoilSelection(dataset, meta.paramOrder, { ...state.foilParams, [key]: val }, key);
        state.foilParams = rec.params;
        renderFoilTab();
      }
    });

    els.internalBar.addEventListener("click", (e) => {
      const s = getTabSettings();

      const pmBtn = e.target.closest("[data-partner-mode]");
      if (pmBtn) {
        const wantPartner = pmBtn.dataset.partnerMode === "partner";
        if (wantPartner === s.isPartner) return;
        s.isPartner = wantPartner;
        if (wantPartner) {
          s.discountPct = s.partnerDiscountPct > 0 ? s.partnerDiscountPct : 50;
        } else {
          if (s.discountPct > 0) s.partnerDiscountPct = s.discountPct;
          s.discountPct = 0;
        }
        saveSettings(state.settings);
        renderAll();
        return;
      }

      const coeffBtn = e.target.closest("[data-coeff]");
      if (coeffBtn) {
        s.coeff = Number(coeffBtn.dataset.coeff);
        saveSettings(state.settings);
        renderAll();
        return;
      }

      const discBtn = e.target.closest("[data-discount]");
      if (discBtn) {
        const d = Number(discBtn.dataset.discount);
        s.discountPct = d;
        if (d > 0) {
          s.isPartner = true;
          s.partnerDiscountPct = d;
        } else {
          s.isPartner = false;
        }
        saveSettings(state.settings);
        renderAll();
        return;
      }

      const cmBtn = e.target.closest("[data-cost-mode]");
      if (cmBtn) {
        s.costMode = cmBtn.dataset.costMode;
        saveSettings(state.settings);
        renderAll();
      }
    });

    els.coeffInput.addEventListener("input", () => {
      const val = Number(els.coeffInput.value);
      if (!Number.isFinite(val) || val < 0.1) return;
      getTabSettings().coeff = Math.min(5, val);
      saveSettings(state.settings);
      renderAll();
    });

    els.discountInput.addEventListener("input", () => {
      const val = Number(els.discountInput.value);
      if (!Number.isFinite(val) || val < 0) return;
      const clamped = Math.min(100, val);
      const s = getTabSettings();
      s.discountPct = clamped;
      if (s.isPartner && clamped > 0) s.partnerDiscountPct = clamped;
      saveSettings(state.settings);
      renderAll();
    });

    els.costInput.addEventListener("input", () => {
      const raw = els.costInput.value.trim();
      const s = getTabSettings();
      if (raw === "") {
        if (s.costMode === "manual") s.costManual = null;
        else s.costPct = null;
        saveSettings(state.settings);
        renderAll();
        return;
      }
      const val = Number(raw);
      if (!Number.isFinite(val) || val < 0) return;
      if (s.costMode === "manual") s.costManual = val;
      else s.costPct = Math.min(200, val);
      saveSettings(state.settings);
      renderAll();
    });

    els.tierList.addEventListener("click", (e) => {
      const rmBtn = e.target.closest("[data-remove-custom]");
      if (rmBtn) {
        e.preventDefault();
        e.stopPropagation();
        clearCurrentCustomTier();
        renderAll();
        return;
      }

      const card = e.target.closest(".tier-card[data-tier-key]");
      if (!card) return;
      const key = card.dataset.tierKey;
      if (state.activeTab === "indigo") {
        state.indigoActiveKeys[state.indigoProductId] = key;
        renderIndigoTab();
      } else if (state.activeTab === "sirma") {
        state.sirmaActiveKeys[state.sirmaProductId] = key;
        renderSirmaTab();
      } else {
        state.foilActiveKey = key;
        renderFoilTab();
      }
    });

    els.tierList.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-remove-custom]")) {
        e.preventDefault();
        e.stopPropagation();
        clearCurrentCustomTier();
        renderAll();
      }
    });

    els.customQtyForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = els.customQtyInput.value.trim();
      els.customQtyErr.classList.add("is-hidden");

      if (state.activeTab === "indigo") {
        const pid = state.indigoProductId;
        const meta = E.INDIGO_EXCEL_PRODUCTS[pid];
        const activeUnit = state.indigoUnits[pid] || meta.defaultUnit;
        const comp = E.computeIndigoExcelProduct(
          state.stdData,
          state.uv3dData,
          pid,
          getIndigoConfig(pid),
          activeUnit
        );
        if (!comp) return;
        const res = E.interpolateTier(comp.tiers, raw, {
          allowDecimal: false,
          allowLowExtrapolation: true,
          lowBadgeMode: "indigo",
        });
        if (res.error) {
          els.customQtyErr.textContent = res.error;
          els.customQtyErr.classList.remove("is-hidden");
          return;
        }
        if (res.tier.volume > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
        if (!res.exact) {
          // Keep max 1 temporary custom tier per product so one-off quotes never pile up
          state.indigoCustomTiers[pid] = [{ volume: res.tier.volume }];
        } else {
          delete state.indigoCustomTiers[pid];
        }
        state.indigoActiveKeys[pid] = res.tier.key;
        els.customQtyInput.value = "";
        renderIndigoTab();
        return;
      }

      if (state.activeTab === "sirma") {
        const product = ((state.sirmaData && state.sirmaData.products) || []).find(
          (p) => p.id === state.sirmaProductId
        );
        if (!product || !product.hasPublicPrices) return;
        const rec = E.reconcileSirmaVariant(product, state.sirmaSelections[product.id], null);
        const activeUnit = state.sirmaUnits[product.id] || product.defaultUnit;
        const isM2 = product.mode === "size_list" && activeUnit === "m2";
        const baseTiers = E.computeSirmaTiers(
          product,
          rec.variant,
          state.sirmaAddons[product.id] || {},
          activeUnit
        );
        const res = E.interpolateTier(baseTiers, raw, { allowDecimal: isM2 });
        if (res.error) {
          els.customQtyErr.textContent = res.error;
          els.customQtyErr.classList.remove("is-hidden");
          return;
        }
        if (!isM2 && res.tier.volume > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
        if (!res.exact) {
          // Keep max 1 temporary custom tier per product so one-off quotes never pile up
          state.sirmaCustomTiers[product.id] = [{ volume: res.tier.volume, isM2 }];
        } else {
          delete state.sirmaCustomTiers[product.id];
        }
        state.sirmaActiveKeys[product.id] = res.tier.key;
        els.customQtyInput.value = "";
        renderSirmaTab();
        return;
      }

      // Window 3: chromaprint.lt foil
      const meta = E.FOIL_PRODUCTS.find((p) => p.slug === state.foilSlug);
      const dataset = await ensureFoilData(state.foilSlug);
      const rec = E.reconcileFoilSelection(dataset, meta.paramOrder, state.foilParams, null);
      const baseTiers = E.getFoilTiers(dataset, rec.item, state.foilOverrides);
      const res = E.interpolateTier(baseTiers, raw, {
        allowDecimal: false,
        allowLowExtrapolation: true,
        lowBadgeMode: "foil",
      });
      if (res.error) {
        els.customQtyErr.textContent = res.error;
        els.customQtyErr.classList.remove("is-hidden");
        return;
      }
      if (res.tier.volume > E.MAX_DEFAULT_QTY) state.showLargeTiers = true;
      if (!res.exact) {
        // Keep max 1 temporary custom tier per product so one-off quotes never pile up
        state.foilCustomTiers[meta.slug] = [{ volume: res.tier.volume }];
      } else {
        delete state.foilCustomTiers[meta.slug];
      }
      state.foilActiveKey = res.tier.key;
      els.customQtyInput.value = "";
      renderFoilTab();
    });

    els.btnCopyOffer.addEventListener("click", async () => {
      if (!state.currentView || !state.currentView.pricing) return;
      const text = E.buildClientOfferText(state.currentView);
      try {
        await navigator.clipboard.writeText(text);
        showToast("Pasiūlymas nukopijuotas");
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showToast("Pasiūlymas nukopijuotas");
      }
    });

    els.btnCopyLink.addEventListener("click", async () => {
      const url = buildShareUrl();
      try {
        await navigator.clipboard.writeText(url);
        showToast("Nuoroda nukopijuota");
      } catch (_) {
        window.history.replaceState(null, "", url);
        showToast("Nuoroda atnaujinta adreso juostoje");
      }
    });
  }

  async function init() {
    applyUrlParams();
    bindEvents();

    // Load base static catalogs AND live shared catalog from Cloudflare Worker + KV
    const [syncRes] = await Promise.all([
      S.loadCatalog(),
      ensureAllBaseCatalogs().catch(() => {}),
    ]);
    state.sync = syncRes;
    if (syncRes.catalog) {
      applySharedCatalogOverlay(syncRes.catalog);
    }

    await renderAll();
  }

  init();
})();
