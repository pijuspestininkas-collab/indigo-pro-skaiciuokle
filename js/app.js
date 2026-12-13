/**
 * Main UI Controller for Indigo PRO Market Price Calculator.
 */
(function (global) {
  "use strict";

  const Data = global.IndigoData;
  const Pricing = global.IndigoPricing;
  const Pdf = global.IndigoPdf;

  const state = {
    category: "all",
    searchQuery: "",
    productId: "cards",
    variantId: "double",
    technology: "digital",
    pages: 12,
    quantity: 100,
    widthCm: 100,
    heightCm: 100,
    sides: "4+4",
    paperId: "coated_300",
    finishes: [],
    cardLaminateType: "gloss_matte",
    cardUvSides: "1+0",
    includeDesign: false,
    turnaround: "standard",
    deliveryId: "kaunas",
    pricingBaseMode: "average",
    customerType: "standard",
    partnerModeSource: "price_list",
    partnerPriceListDiscountPct: 0,
    partnerDiscountPct: 50,
    costCoeffPct: 55,
    manualCostNet: null,
    competitors: Data.loadCompetitors(),
    history: Data.loadHistory(),
    lastResult: null,
    modalMode: "urgent"
  };

  const els = {};

  function formatEur(val) {
    return Number(val || 0).toFixed(2).replace(".", ",") + " €";
  }

  function formatUnitEur(val, unitLabel) {
    return Number(val || 0).toFixed(3).replace(".", ",") + " " + (unitLabel || "€ / vnt.");
  }

  function formatArea(val) {
    return Number(val || 0).toFixed(2).replace(".", ",") + " m²";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatWebsiteLink(url) {
    const clean = String(url || "").trim();
    if (!/^https?:\/\//i.test(clean)) return "";
    const label = clean.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "");
    return `<a class="comp-link" href="${escapeHtml(clean)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-visible");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 3000);
  }

  function cacheElements() {
    els.navTabs = document.querySelectorAll(".nav-tab");
    els.tabPanels = document.querySelectorAll(".tab-panel");
    els.navCompetitorCount = document.getElementById("navCompetitorCount");
    els.navHistoryCount = document.getElementById("navHistoryCount");

    els.categoryTabs = document.getElementById("categoryTabs");
    els.productSearchInput = document.getElementById("productSearchInput");
    els.productCountHint = document.getElementById("productCountHint");
    els.productGrid = document.getElementById("productGrid");
    els.techChips = document.getElementById("techChips");
    els.techHintBadge = document.getElementById("techHintBadge");
    els.variantLabel = document.getElementById("variantLabel");
    els.productDimsHint = document.getElementById("productDimsHint");
    els.variantChips = document.getElementById("variantChips");

    els.areaSection = document.getElementById("areaSection");
    els.areaPresets = document.getElementById("areaPresets");
    els.areaCalcHint = document.getElementById("areaCalcHint");
    els.widthCmInput = document.getElementById("widthCmInput");
    els.heightCmInput = document.getElementById("heightCmInput");
    els.totalAreaBadge = document.getElementById("totalAreaBadge");

    els.pagesSection = document.getElementById("pagesSection");
    els.pagesChips = document.getElementById("pagesChips");
    els.quantityPresets = document.getElementById("quantityPresets");
    els.quantityTierHint = document.getElementById("quantityTierHint");
    els.quantitySlider = document.getElementById("quantitySlider");
    els.quantityInput = document.getElementById("quantityInput");
    els.sidesControl = document.getElementById("sidesControl");
    els.paperOptions = document.getElementById("paperOptions");
    els.finishOptions = document.getElementById("finishOptions");
    els.cardFinishSuboptions = document.getElementById("cardFinishSuboptions");
    els.includeDesign = document.getElementById("includeDesign");
    els.designCard = document.getElementById("designCard");
    els.designPriceTag = document.getElementById("designPriceTag");
    els.turnaroundOptions = document.getElementById("turnaroundOptions");
    els.deliveryOptions = document.getElementById("deliveryOptions");
    els.pricingBaseMode = document.getElementById("pricingBaseMode");

    els.offerSummaryLine = document.getElementById("offerSummaryLine");
    els.customerModeSwitch = document.getElementById("customerModeSwitch");
    els.partnerDiscountBox = document.getElementById("partnerDiscountBox");
    els.partnerSourceRow = document.getElementById("partnerSourceRow");
    els.partnerSourceTitle = document.getElementById("partnerSourceTitle");
    els.partnerSourceNotes = document.getElementById("partnerSourceNotes");
    els.partnerSourceSwitch = document.getElementById("partnerSourceSwitch");
    els.partnerDiscountHeading = document.getElementById("partnerDiscountHeading");
    els.partnerDiscountPresets = document.getElementById("partnerDiscountPresets");
    els.partnerDiscountInput = document.getElementById("partnerDiscountInput");
    els.partnerDiscountInfo = document.getElementById("partnerDiscountInfo");
    els.resOfferNetLabel = document.getElementById("resOfferNetLabel");
    els.resOfferNet = document.getElementById("resOfferNet");
    els.resOfferUnitNet = document.getElementById("resOfferUnitNet");
    els.resOfferGross = document.getElementById("resOfferGross");
    els.resVatAmount = document.getElementById("resVatAmount");
    els.costDisclaimer = document.getElementById("costDisclaimer");
    els.costCoeffInput = document.getElementById("costCoeffInput");
    els.manualCostInput = document.getElementById("manualCostInput");
    els.btnResetManualCost = document.getElementById("btnResetManualCost");
    els.resCostNet = document.getElementById("resCostNet");
    els.resFinalNetCopy = document.getElementById("resFinalNetCopy");
    els.resMarginVal = document.getElementById("resMarginVal");
    els.marginKpiBox = document.getElementById("marginKpiBox");
    els.marginWarningBanner = document.getElementById("marginWarningBanner");
    els.staffGuidanceBanner = document.getElementById("staffGuidanceBanner");
    els.staffGuidanceList = document.getElementById("staffGuidanceList");

    els.activeShopsCount = document.getElementById("activeShopsCount");
    els.statMin = document.getElementById("statMin");
    els.statMinShop = document.getElementById("statMinShop");
    els.statAvg = document.getElementById("statAvg");
    els.statAvgGross = document.getElementById("statAvgGross");
    els.statMed = document.getElementById("statMed");
    els.statMedGross = document.getElementById("statMedGross");
    els.statMax = document.getElementById("statMax");
    els.statMaxShop = document.getElementById("statMaxShop");

    els.marketZoneBadge = document.getElementById("marketZoneBadge");
    els.markerAvg = document.getElementById("markerAvg");
    els.markerAvgLabel = document.getElementById("markerAvgLabel");
    els.markerOffer = document.getElementById("markerOffer");
    els.scaleMinLabel = document.getElementById("scaleMinLabel");
    els.scaleMaxLabel = document.getElementById("scaleMaxLabel");
    els.formulaBreakdown = document.getElementById("formulaBreakdown");

    els.competitorChart = document.getElementById("competitorChart");
    els.competitorTableBody = document.getElementById("competitorTableBody");
    els.comparisonSubtitle = document.getElementById("comparisonSubtitle");
    els.unitColHeader = document.getElementById("unitColHeader");

    els.marketDbCards = document.getElementById("marketDbCards");
    els.historyList = document.getElementById("historyList");
    els.toast = document.getElementById("toast");

    // Modals
    els.competitorModal = document.getElementById("competitorModal");
    els.competitorModalTitle = document.getElementById("competitorModalTitle");
    els.competitorForm = document.getElementById("competitorForm");
    els.orderModal = document.getElementById("orderModal");
    els.orderModalTitle = document.getElementById("orderModalTitle");
    els.orderSummaryBox = document.getElementById("orderSummaryBox");
    els.orderForm = document.getElementById("orderForm");
    els.btnMailtoLink = document.getElementById("btnMailtoLink");
  }

  function renderCategories() {
    const allCount = Object.keys(Data.PRODUCTS).length;
    els.categoryTabs.innerHTML = Data.CATEGORIES.map((cat) => {
      const count =
        cat.id === "all"
          ? allCount
          : Object.values(Data.PRODUCTS).filter((p) => p.category === cat.id).length;
      return `
        <button type="button" class="chip-btn ${state.category === cat.id ? "is-active" : ""}" data-category-id="${cat.id}">
          ${escapeHtml(cat.name)} (${count})
        </button>`;
    }).join("");
  }

  function renderProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = Object.values(Data.PRODUCTS).filter((p) => {
      const matchCat = state.category === "all" || p.category === state.category;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.dimsHint.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    els.productCountHint.textContent = `${list.length} iš ${Object.keys(Data.PRODUCTS).length} gaminių`;

    if (list.length === 0) {
      els.productGrid.innerHTML = `<div style="grid-column:1/-1;padding:12px;color:#64748b;font-size:13px;">Pagal paiešką „${escapeHtml(state.searchQuery)}“ gaminių nerasta.</div>`;
      return;
    }

    els.productGrid.innerHTML = list
      .map((p) => {
        return `
        <button type="button" class="product-btn ${state.productId === p.id ? "is-active" : ""}" data-product-id="${p.id}">
          <span class="product-btn-name">${escapeHtml(p.name)}</span>
          <span class="product-btn-desc">${escapeHtml(p.shortDesc)}</span>
        </button>`;
      })
      .join("");
  }

  function renderTechnologies() {
    const product = Data.PRODUCTS[state.productId];
    const allowed = product.allowedTechnologies || ["digital"];
    if (!allowed.includes(state.technology)) {
      state.technology = product.defaultTechnology || allowed[0];
    }

    const activeTechObj = Data.TECHNOLOGIES[state.technology] || Data.TECHNOLOGIES.digital;
    els.techHintBadge.textContent = activeTechObj.shortDesc;

    els.techChips.innerHTML = Object.values(Data.TECHNOLOGIES)
      .map((t) => {
        const isAllowed = allowed.includes(t.id);
        const isActive = state.technology === t.id;
        return `
        <button type="button" class="chip-btn ${isActive ? "is-active" : ""}" data-tech-id="${t.id}" ${isAllowed ? "" : "disabled"} title="${escapeHtml(isAllowed ? t.shortDesc : "Netaikoma šiam gaminiui")}">
          ${escapeHtml(t.name)}
        </button>`;
      })
      .join("");
  }

  function renderVariantsAndPresets() {
    const product = Data.PRODUCTS[state.productId];
    const areaInfo = Pricing.computeOrderArea(state);

    els.variantLabel.textContent = product.variantLabel;
    els.productDimsHint.textContent = product.dimsHint;

    els.variantChips.innerHTML = product.variants
      .map(
        (v) => `
      <button type="button" class="chip-btn ${state.variantId === v.id ? "is-active" : ""}" data-variant-id="${v.id}">
        ${escapeHtml(v.name)}
      </button>`
      )
      .join("");

    // Area (m²) section
    if (areaInfo.isAreaMode) {
      els.areaSection.classList.remove("is-hidden");
      const presets = product.areaPresets || [
        { label: "100 × 100 cm", w: 100, h: 100 },
        { label: "200 × 100 cm", w: 200, h: 100 },
        { label: "300 × 150 cm", w: 300, h: 150 }
      ];
      els.areaPresets.innerHTML = presets
        .map(
          (pr) => `
        <button type="button" class="chip-btn ${Number(state.widthCm) === pr.w && Number(state.heightCm) === pr.h ? "is-active" : ""}" data-w="${pr.w}" data-h="${pr.h}">
          ${escapeHtml(pr.label)}
        </button>`
        )
        .join("");

      els.widthCmInput.value = state.widthCm;
      els.heightCmInput.value = state.heightCm;
      els.areaCalcHint.textContent = `1 vnt.: ${formatArea(areaInfo.singleAreaM2)}`;
      els.totalAreaBadge.textContent = formatArea(areaInfo.totalAreaM2);
    } else {
      els.areaSection.classList.add("is-hidden");
    }

    // Pages (for catalogs / booklets)
    if (product.hasPages) {
      els.pagesSection.classList.remove("is-hidden");
      els.pagesChips.innerHTML = product.pageOptions
        .map(
          (pg) => `
        <button type="button" class="chip-btn ${state.pages === pg ? "is-active" : ""}" data-pages="${pg}">
          ${pg} psl.
        </button>`
        )
        .join("");
    } else {
      els.pagesSection.classList.add("is-hidden");
    }

    // Quantity presets
    els.quantityPresets.innerHTML = product.defaultPresets
      .map(
        (q) => `
      <button type="button" class="chip-btn ${Number(state.quantity) === q ? "is-active" : ""}" data-qty="${q}">
        ${q} vnt.
      </button>`
      )
      .join("");

    const highTierProducts = ["flyers", "folded_flyers", "letterheads", "posters"];
    const sliderMax = areaInfo.isAreaMode
      ? 200
      : (product.id === "cards" || product.id === "uv3d_service")
        ? 1000
        : highTierProducts.includes(product.id)
          ? 10000
          : 5000;
    els.quantitySlider.max = sliderMax;
    els.quantitySlider.value = Math.min(sliderMax, state.quantity);
    els.quantityInput.value = state.quantity;
    els.quantityTierHint.textContent = areaInfo.isAreaMode
      ? `${state.quantity} vnt. (${formatArea(areaInfo.totalAreaM2)})`
      : `${state.quantity} vnt.`;

    // Sides availability
    const sideBtns = els.sidesControl.querySelectorAll(".seg-btn");
    sideBtns.forEach((btn) => {
      const s = btn.getAttribute("data-sides");
      if (!product.allowDoubleSides && s === "4+4") {
        btn.disabled = true;
      } else {
        btn.disabled = false;
      }
      btn.classList.toggle("is-active", state.sides === s);
    });

    // Design fee tag
    els.designPriceTag.textContent = `+${formatEur(product.designFee)} be PVM`;
    els.designCard.classList.toggle("is-selected", state.includeDesign);
  }

  function renderPapers() {
    const product = Data.PRODUCTS[state.productId];
    const areaInfo = Pricing.computeOrderArea(state);
    const targetGroup = areaInfo.isAreaMode || product.category === "outdoor" ? "outdoor" : "print";

    const availablePapers = Data.PAPERS.filter((p) => p.appliesTo === targetGroup);
    if (!availablePapers.some((p) => p.id === state.paperId)) {
      state.paperId = availablePapers[0] ? availablePapers[0].id : Data.PAPERS[0].id;
    }

    els.paperOptions.innerHTML = availablePapers
      .map((paper) => {
        const checked = state.paperId === paper.id;
        return `
        <label class="radio-card ${checked ? "is-selected" : ""}">
          <div class="radio-card-left">
            <input type="radio" name="paper" value="${paper.id}" ${checked ? "checked" : ""}>
            <div>
              <strong>${escapeHtml(paper.name)}</strong>
              <small>${escapeHtml(paper.desc)}</small>
            </div>
          </div>
          <span class="price-tag">${escapeHtml(paper.priceHint)}</span>
        </label>`;
      })
      .join("");
  }

  function renderFinishes() {
    const noFinish = state.finishes.length === 0;
    const noneHtml = `
      <label class="finish-card ${noFinish ? "is-selected" : ""}">
        <input type="checkbox" value="none" ${noFinish ? "checked" : ""}>
        <div>
          <strong>Be papildomos apdailos</strong>
          <span>+0,00 € (standartinis pjovimas)</span>
        </div>
      </label>`;

    const itemsHtml = Data.FINISHES.map((f) => {
      const checked = state.finishes.includes(f.id);
      return `
      <label class="finish-card ${checked ? "is-selected" : ""}">
        <input type="checkbox" value="${f.id}" ${checked ? "checked" : ""}>
        <div>
          <strong>${escapeHtml(f.name)}</strong>
          <span>nuo +${formatEur(f.baseFee)} · ${escapeHtml(f.desc)}</span>
        </div>
      </label>`;
    }).join("");

    els.finishOptions.innerHTML = noneHtml + itemsHtml;
    renderCardFinishSuboptions();
  }

  function renderCardFinishSuboptions() {
    if (!els.cardFinishSuboptions) return;
    const isCards = state.productId === "cards";
    const hasLam = state.finishes.includes("laminate");
    const hasUv = state.finishes.includes("uv3d");

    if (!isCards || (!hasLam && !hasUv)) {
      els.cardFinishSuboptions.classList.add("is-hidden");
      els.cardFinishSuboptions.innerHTML = "";
      return;
    }

    const parts = [];
    if (hasLam) {
      parts.push(`
        <div class="suboption-group">
          <span>Laminavimas 1+1 (vizitinėms):</span>
          <div class="chip-group">
            <button type="button" class="chip-btn ${state.cardLaminateType === "gloss_matte" ? "is-active" : ""}" data-card-lam="gloss_matte">Blizgus / matinis</button>
            <button type="button" class="chip-btn ${state.cardLaminateType === "soft_touch" ? "is-active" : ""}" data-card-lam="soft_touch">Soft touch</button>
          </div>
        </div>`);
    }
    if (hasUv) {
      parts.push(`
        <div class="suboption-group">
          <span>3D UV lakas 44 mic (vizitinėms):</span>
          <div class="chip-group">
            <button type="button" class="chip-btn ${state.cardUvSides === "1+0" ? "is-active" : ""}" data-card-uv="1+0">1+0 (iš 1 pusės)</button>
            <button type="button" class="chip-btn ${state.cardUvSides === "1+1" ? "is-active" : ""}" data-card-uv="1+1">1+1 (iš 2 pusių)</button>
          </div>
        </div>`);
    }

    els.cardFinishSuboptions.classList.remove("is-hidden");
    els.cardFinishSuboptions.innerHTML = parts.join("");
  }

  function syncTurnaroundAndDeliveryUI() {
    els.turnaroundOptions.querySelectorAll(".radio-pill").forEach((label) => {
      const input = label.querySelector("input");
      input.checked = input.value === state.turnaround;
      label.classList.toggle("is-selected", input.checked);
    });

    els.deliveryOptions.querySelectorAll(".radio-pill").forEach((label) => {
      const input = label.querySelector("input");
      input.checked = input.value === state.deliveryId;
      label.classList.toggle("is-selected", input.checked);
    });
  }

  function buildSummaryMeta() {
    const product = Data.PRODUCTS[state.productId];
    const variant = product.variants.find((v) => v.id === state.variantId) || product.variants[0];
    const tech = Data.TECHNOLOGIES[state.technology] || Data.TECHNOLOGIES.digital;
    const paper = Data.PAPERS.find((p) => p.id === state.paperId) || Data.PAPERS[0];
    const delivery = Data.DELIVERY_METHODS[state.deliveryId];
    const areaInfo = Pricing.computeOrderArea(state);
    const finishesNames = state.finishes
      .map((id) => {
        const f = Data.FINISHES.find((x) => x.id === id);
        return f ? f.name : "";
      })
      .filter(Boolean);

    if (state.includeDesign) finishesNames.push("Maketavimas / dizainas");

    const dimsText = areaInfo.isAreaMode
      ? `${areaInfo.widthCm}×${areaInfo.heightCm} cm · ${formatArea(areaInfo.totalAreaM2)}`
      : "";

    return {
      productLabel:
        product.name +
        " — " +
        variant.name +
        (product.hasPages ? ` (${state.pages} psl.)` : "") +
        (dimsText ? ` [${dimsText}]` : ""),
      technologyLabel: tech.name,
      quantity: state.quantity,
      isAreaMode: areaInfo.isAreaMode,
      totalAreaM2: areaInfo.totalAreaM2,
      sidesLabel: state.sides === "4+4" ? "Dvipusė spauda (4+4)" : "Vienpusė spauda (4+0)",
      paperLabel: paper.name,
      finishesLabel: finishesNames.length ? finishesNames.join(", ") : "Be papildomos apdailos",
      turnaroundLabel:
        state.turnaround === "urgent"
          ? "Skubus užsakymas (per 24 val.)"
          : "Standartinis (1–3 d. d.)",
      deliveryLabel: delivery.shortName,
      customerType: state.customerType,
      partnerDiscountPct: state.customerType === "partner" ? state.partnerDiscountPct : 0
    };
  }

  function renderPartnerAndCostUI(result) {
    const isPartner = result.offer.isPartnerMode;
    const ppl = result.offer.partnerPriceList || { available: false, used: false, notes: [] };

    els.customerModeSwitch.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-customer-type") === result.offer.customerType);
    });

    if (isPartner) {
      els.partnerDiscountBox.classList.remove("is-hidden");

      if (ppl.available) {
        els.partnerSourceRow.classList.remove("is-hidden");
        els.partnerSourceSwitch.querySelectorAll(".mode-btn").forEach((btn) => {
          btn.classList.toggle("is-active", btn.getAttribute("data-partner-source") === (ppl.used ? "price_list" : "market_discount"));
        });
        if (ppl.used) {
          els.partnerSourceTitle.textContent = `Oficialus partnerių kainynas (${ppl.source})`;
          els.partnerSourceNotes.textContent = ppl.notes.join(" · ");
        } else {
          els.partnerSourceTitle.textContent = "Skaičiavimas pagal rinkos bazę ir nuolaidą %";
          els.partnerSourceNotes.textContent = `Šiai pozicijai taip pat yra oficialus kainynas (${ppl.source}).`;
        }
      } else {
        els.partnerSourceRow.classList.add("is-hidden");
      }

      const activePct = ppl.used ? state.partnerPriceListDiscountPct : state.partnerDiscountPct;
      const presetValues = ppl.used ? [0, 10, 15, 20] : [15, 30, 50, 60];

      els.partnerDiscountPresets.innerHTML = presetValues
        .map((pct) => `<button type="button" class="chip-btn ${Number(activePct) === pct ? "is-active" : ""}" data-discount="${pct}">${pct}%</button>`)
        .join("");

      if (document.activeElement !== els.partnerDiscountInput) {
        els.partnerDiscountInput.value = activePct;
      }

      if (ppl.used) {
        els.partnerDiscountHeading.textContent = "Papildoma nuolaida nuo partnerių kainyno";
        els.partnerDiscountInfo.textContent =
          result.offer.discountPct > 0
            ? `Kainyno suma: ${formatEur(result.offer.preDiscountTotalNet)} · Papildoma nuolaida (-${result.offer.discountPct} %): -${formatEur(result.offer.discountAmountNet)}`
            : `Taikomas fiksuotas partnerių kainynas (${ppl.specLabel})`;
        els.resOfferNetLabel.textContent =
          result.offer.discountPct > 0
            ? `Partnerio kaina (-${result.offer.discountPct} %) be PVM`
            : "Partnerių kainyno kaina be PVM";
      } else {
        els.partnerDiscountHeading.textContent = "Partnerio nuolaida nuo bazinės kainos";
        els.partnerDiscountInfo.textContent =
          `Prieš nuolaidą: ${formatEur(result.offer.preDiscountTotalNet)} · Nuolaida (-${result.offer.discountPct} %): -${formatEur(result.offer.discountAmountNet)}`;
        els.resOfferNetLabel.textContent = `Kaina po nuolaidos (-${result.offer.discountPct} %) be PVM`;
      }
    } else {
      els.partnerDiscountBox.classList.add("is-hidden");
      els.resOfferNetLabel.textContent = "Galutinė kaina be PVM";
    }

    const cost = result.cost;
    if (document.activeElement !== els.costCoeffInput) {
      els.costCoeffInput.value = state.costCoeffPct;
    }
    if (cost.costSource === "manual") {
      els.costDisclaimer.textContent = "Rankiniu būdu nustatyta savikaina (ne iš apskaitos)";
      els.btnResetManualCost.classList.remove("is-hidden");
    } else {
      els.costDisclaimer.textContent = `Orientacinė savikaina pagal ${cost.costCoeffPct} % koeficientą (ne iš apskaitos)`;
      els.btnResetManualCost.classList.add("is-hidden");
      if (document.activeElement !== els.manualCostInput) {
        els.manualCostInput.value = "";
      }
    }

    els.resCostNet.textContent = formatEur(cost.costNet);
    els.resFinalNetCopy.textContent = formatEur(result.offer.kainaBePVM);
    const marginSign = cost.marginEur > 0 ? "+" : "";
    els.resMarginVal.textContent = `${marginSign}${formatEur(cost.marginEur)} (${cost.marginPct.toFixed(1).replace(".", ",")} %)`;

    els.marginKpiBox.classList.remove("is-below-cost", "is-low-margin");
    els.marginWarningBanner.className = "margin-warning is-hidden";
    els.marginWarningBanner.textContent = "";

    if (cost.marginStatus === "below_cost") {
      els.marginKpiBox.classList.add("is-below-cost");
      els.marginWarningBanner.className = "margin-warning is-below-cost";
      els.marginWarningBanner.textContent = cost.marginWarning;
    } else if (cost.marginStatus === "low_margin") {
      els.marginKpiBox.classList.add("is-low-margin");
      els.marginWarningBanner.className = "margin-warning is-low-margin";
      els.marginWarningBanner.textContent = cost.marginWarning;
    }
  }

  function updateCalculationAndRender() {
    const result = Pricing.calculateMarketPricing(state, state.competitors, state.pricingBaseMode);
    state.lastResult = result;
    const meta = buildSummaryMeta();

    const ppl = result.offer.partnerPriceList || { used: false };
    els.offerSummaryLine.textContent =
      `${meta.productLabel} · ${meta.quantity} vnt. · ${meta.technologyLabel}` +
      (result.offer.isPartnerMode
        ? ppl.used
          ? ` · Partnerių kainynas${result.offer.discountPct > 0 ? ` (-${result.offer.discountPct} %)` : ""}`
          : ` · Partneris (-${result.offer.discountPct} %)`
        : "");

    els.resOfferNet.textContent = formatEur(result.offer.kainaBePVM);
    els.resOfferUnitNet.textContent = formatUnitEur(result.offer.unitNet, result.offer.unitLabel);
    els.resOfferGross.textContent = formatEur(result.offer.kainaSuPVM);
    els.resVatAmount.textContent = `PVM (21%): ${formatEur(result.offer.pvmSuma)}`;

    renderPartnerAndCostUI(result);

    // Staff guidance for special / large / offset / silkscreen runs
    if (result.guidance && result.guidance.needsIndividualQuote) {
      els.staffGuidanceBanner.classList.remove("is-hidden");
      els.staffGuidanceList.innerHTML = result.guidance.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("");
    } else {
      els.staffGuidanceBanner.classList.add("is-hidden");
      els.staffGuidanceList.innerHTML = "";
    }

    // Market Stats
    els.activeShopsCount.textContent = result.activeCount;
    els.statMin.textContent = formatEur(result.stats.kMin);
    els.statMinShop.textContent = result.stats.minShopName;
    els.statAvg.textContent = formatEur(result.stats.kVid);
    els.statAvgGross.textContent = "su PVM: " + formatEur(result.stats.kVid * (1 + Data.VAT_RATE));
    els.statMed.textContent = formatEur(result.stats.kMed);
    els.statMedGross.textContent = "su PVM: " + formatEur(result.stats.kMed * (1 + Data.VAT_RATE));
    els.statMax.textContent = formatEur(result.stats.kMax);
    els.statMaxShop.textContent = result.stats.maxShopName;

    // Range Scale Markers
    const min = result.stats.kMin;
    const max = result.stats.kMax;
    const span = Math.max(0.01, max - min);
    const avgPct = Math.min(100, Math.max(0, ((result.stats.kVid - min) / span) * 100));
    const offerPct = Math.min(100, Math.max(0, ((result.offer.kainaStd - min) / span) * 100));

    els.markerAvg.style.left = `${avgPct}%`;
    els.markerAvgLabel.textContent = `Vid. ${formatEur(result.stats.kVid)}`;
    els.markerOffer.style.left = `${offerPct}%`;
    els.scaleMinLabel.textContent = `Min: ${formatEur(min)}`;
    els.scaleMaxLabel.textContent = `Max: ${formatEur(max)}`;

    els.marketZoneBadge.className = "zone-badge";
    if (result.offer.zone === "low") {
      els.marketZoneBadge.classList.add("is-low");
      els.marketZoneBadge.textContent = "Žema kainų zona";
    } else if (result.offer.zone === "mid") {
      els.marketZoneBadge.classList.add("is-mid");
      els.marketZoneBadge.textContent = "Vidutinė kainų zona";
    } else {
      els.marketZoneBadge.classList.add("is-high");
      els.marketZoneBadge.textContent = "Aukšta kainų zona";
    }

    // Formula Breakdown
    const baseLabel =
      result.offer.partnerPriceList && result.offer.partnerPriceList.used
        ? `Oficialus partnerių kainynas (${result.offer.partnerPriceList.source})`
        : state.pricingBaseMode === "average"
          ? `Rinkos vidurkis K_vid (${formatEur(result.stats.kVid)}) × 0,95`
          : `Rinkos mediana K_med (${formatEur(result.stats.kMed)}) × 0,95`;

    const breakdownTitle =
      result.offer.partnerPriceList && result.offer.partnerPriceList.used
        ? "Partnerių kainyno bazinė kaina:"
        : "Standartinis tarifas (5% nuolaida nuo rinkos):";

    const breakdownRows = [
      [breakdownTitle, formatEur(result.offer.kainaStd), baseLabel]
    ];
    if (result.areaInfo.isAreaMode) {
      breakdownRows.push([
        "Skaičiuojamasis plotas:",
        formatArea(result.areaInfo.totalAreaM2),
        `${result.areaInfo.widthCm}×${result.areaInfo.heightCm} cm × ${state.quantity} vnt.`
      ]);
    }
    if (state.turnaround === "urgent") {
      breakdownRows.push(["Skubumo priemoka (per 24 val., +25%):", "+" + formatEur(result.offer.rushExtra)]);
    }
    if (result.offer.finishesFee > 0) {
      breakdownRows.push(["Apdailos ir pospaudiminiai darbai:", "+" + formatEur(result.offer.finishesFee)]);
    }
    if (result.offer.designFee > 0) {
      breakdownRows.push(["Maketavimo / dizaino paslauga:", "+" + formatEur(result.offer.designFee)]);
    }
    if (result.offer.deliveryFee > 0) {
      breakdownRows.push(["Pristatymas:", "+" + formatEur(result.offer.deliveryFee)]);
    }
    if (result.offer.isPartnerMode) {
      if (result.offer.discountAmountNet > 0) {
        breakdownRows.push(["Kaina prieš partnerio nuolaidą (be PVM):", formatEur(result.offer.preDiscountTotalNet)]);
        breakdownRows.push([`Partnerio nuolaida (-${result.offer.discountPct} %):`, "-" + formatEur(result.offer.discountAmountNet)]);
      }
    }
    breakdownRows.push(["Galutinė kaina be PVM:", formatEur(result.offer.kainaBePVM)]);
    breakdownRows.push(["PVM (21%):", formatEur(result.offer.pvmSuma)]);
    breakdownRows.push(["Galutinė kaina su PVM:", formatEur(result.offer.kainaSuPVM)]);

    els.formulaBreakdown.innerHTML = breakdownRows
      .map(
        ([lbl, val, note]) => `
      <div class="breakdown-row">
        <span>${escapeHtml(lbl)}${note ? ` <small style="color:#64748b">(${escapeHtml(note)})</small>` : ""}</span>
        <strong>${escapeHtml(val)}</strong>
      </div>`
      )
      .join("");

    renderCompetitorComparison(result);
  }

  function renderCompetitorComparison(result) {
    const unitTitle = result.areaInfo.isAreaMode ? "m² kaina" : "Vnt. kaina";
    if (els.unitColHeader) {
      els.unitColHeader.innerHTML = `${unitTitle}<br><small>(be PVM)</small>`;
    }

    const allBars = [
      {
        name: "Indigo PRO Pasiūlymas",
        val: result.offer.kainaBePVM,
        type: "offer"
      },
      {
        name: "Rinkos vidurkis (su priedais)",
        val: result.stats.totalVid,
        type: "avg"
      },
      ...result.competitors.map((c) => ({
        name: c.name,
        val: c.totalNet,
        type: "comp"
      }))
    ];

    const maxBarVal = Math.max(1, ...allBars.map((b) => b.val));

    els.competitorChart.innerHTML = allBars
      .map((b) => {
        const pct = Math.min(100, Math.round((b.val / maxBarVal) * 100));
        const cls = b.type === "offer" ? "is-offer" : b.type === "avg" ? "is-avg" : "";
        return `
        <div class="bar-row ${cls}">
          <span class="bar-name" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          <span class="bar-val">${formatEur(b.val)}</span>
        </div>`;
      })
      .join("");

    if (els.comparisonSubtitle) {
      const totalVidGross = result.stats.totalVid * (1 + Data.VAT_RATE);
      els.comparisonSubtitle.innerHTML =
        `${result.activeCount} įmonių galutinis kainos vidurkis (su priedais): ` +
        `<strong>${formatEur(result.stats.totalVid)} be PVM</strong> (${formatEur(totalVidGross)} su PVM)`;
    }

    const offerDiffPct =
      result.stats.totalVid > 0
        ? Math.round(((result.offer.kainaBePVM - result.stats.totalVid) / result.stats.totalVid) * 100)
        : 0;

    const offerNote = result.offer.isPartnerMode
      ? result.offer.partnerPriceList && result.offer.partnerPriceList.used
        ? `Partnerių kainynas${result.offer.discountPct > 0 ? ` (-${result.offer.discountPct} %)` : ""}`
        : `Partneris (-${result.offer.discountPct} %)`
      : "Skaičiuojamasis tarifas (× 0,95)";
    const offerRowHtml = `
      <tr class="is-offer-row">
        <td><strong>Indigo PRO Pasiūlymas</strong><br><small>${escapeHtml(offerNote)}</small></td>
        <td class="num">${formatEur(result.offer.kainaStd)}</td>
        <td class="num">${formatEur(result.offer.kainaBePVM)}</td>
        <td class="num">${formatEur(result.offer.kainaSuPVM)}</td>
        <td class="num">${result.offer.unitNet.toFixed(3).replace(".", ",")} €</td>
        <td class="num"><span class="diff-pill is-cheaper">${offerDiffPct > 0 ? "+" : ""}${offerDiffPct}%</span></td>
      </tr>`;

    const compRowsHtml = result.competitors
      .map((c) => {
        const sign = c.diffFromAvgPct > 0 ? "+" : "";
        const pillCls =
          c.diffFromAvgPct < 0 ? "is-cheaper" : c.diffFromAvgPct > 0 ? "is-pricier" : "is-neutral";
        const siteLink = formatWebsiteLink(c.website);
        return `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong><br><small style="color:#64748b">${escapeHtml(c.city)}${siteLink ? " · " + siteLink : ""} · ${escapeHtml(c.sourceType)}</small></td>
          <td class="num">${formatEur(c.baseNet)}</td>
          <td class="num">${formatEur(c.totalNet)}</td>
          <td class="num">${formatEur(c.totalGross)}</td>
          <td class="num">${c.unitNet.toFixed(3).replace(".", ",")} €</td>
          <td class="num"><span class="diff-pill ${pillCls}">${sign}${c.diffFromAvgPct}%</span></td>
        </tr>`;
      })
      .join("");

    els.competitorTableBody.innerHTML = offerRowHtml + compRowsHtml;
  }

  function renderMarketDatabase() {
    const activeCount = state.competitors.filter((c) => c.active !== false).length;
    els.navCompetitorCount.textContent = `${activeCount}/${state.competitors.length}`;

    els.marketDbCards.innerHTML = state.competitors
      .map((c) => {
        const siteLink = formatWebsiteLink(c.website);
        return `
      <div class="comp-card ${c.active === false ? "is-inactive" : ""}">
        <div class="comp-card-top">
          <div>
            <h3>${escapeHtml(c.name)}</h3>
            <div class="comp-meta">${escapeHtml(c.city)}${siteLink ? " · " + siteLink : ""} · ${escapeHtml(c.sourceType || "Spaustuvė")}</div>
          </div>
          <label class="checkbox-inline" title="Įtraukti į rinkos vidurkį">
            <input type="checkbox" class="toggle-comp-active" data-id="${escapeHtml(c.id)}" ${c.active !== false ? "checked" : ""}>
            <span>Aktyvi</span>
          </label>
        </div>
        <div class="comp-rates-mini">
          <div><span>Viz. 100 (4+4):</span><strong>${formatEur(c.rates.cards100_2)}</strong></div>
          <div><span>Skraj. A6 100:</span><strong>${formatEur(c.rates.flyers100_1)}</strong></div>
          <div><span>Tentas (1 m²):</span><strong>${formatEur(c.rates.bannerM2)}</strong></div>
          <div><span>Vinilas (1 m²):</span><strong>${formatEur(c.rates.vinylM2)}</strong></div>
          <div><span>Drobė (1 m²):</span><strong>${formatEur(c.rates.canvasM2)}</strong></div>
          <div><span>Kalend. 2027:</span><strong>${formatEur(c.rates.calendar2027_3part)}</strong></div>
        </div>
        <div class="comp-card-actions">
          <button type="button" class="btn btn-secondary btn-sm btn-edit-comp" data-id="${escapeHtml(c.id)}">Redaguoti tarifus</button>
          <button type="button" class="btn btn-danger btn-sm btn-delete-comp" data-id="${escapeHtml(c.id)}">Pašalinti</button>
        </div>
      </div>`;
      })
      .join("");
  }

  function renderHistory() {
    els.navHistoryCount.textContent = state.history.length;
    if (state.history.length === 0) {
      els.historyList.innerHTML = `
        <div class="empty-state">
          <p>Dar nėra išsaugotų pasiūlymų ar skubių užsakymų.</p>
          <p>Skaičiuoklėje paspauskite „Išsaugoti pasiūlymą“ arba „Užsakyti per 24 val.“.</p>
        </div>`;
      return;
    }

    els.historyList.innerHTML = state.history
      .map(
        (item) => {
          const partnerTag = item.isPartnerMode
            ? item.usedPartnerPriceList
              ? `<span class="partner-tag">Partnerių kainynas${Number(item.discountPct || 0) > 0 ? ` (-${Number(item.discountPct)} %)` : ""}</span>`
              : `<span class="partner-tag">Partneris (-${Number(item.discountPct || 0)} %)</span>`
            : "";
          const marginInfo =
            typeof item.costNet === "number" && typeof item.marginEur === "number"
              ? ` · Savikaina: ${formatEur(item.costNet)} · Marža: ${item.marginEur >= 0 ? "+" : ""}${formatEur(item.marginEur)} (${Number(item.marginPct || 0).toFixed(1).replace(".", ",")} %)`
              : "";
          return `
      <div class="history-item">
        <div>
          <h4>${escapeHtml(item.summary.productLabel)} (${item.summary.quantity} vnt.)${partnerTag}${item.isUrgentOrder ? '<span class="urgent-tag">24 val.</span>' : ""}</h4>
          <div class="history-meta">
            ${escapeHtml(item.dateStr)} · ${escapeHtml(item.summary.technologyLabel || "Skaitmeninė spauda")} · ${escapeHtml(item.summary.sidesLabel)} · ${escapeHtml(item.summary.finishesLabel)}
            ${item.clientName ? ` · Klientas: <strong>${escapeHtml(item.clientName)}</strong> (${escapeHtml(item.clientPhone)})` : ""}
          </div>
        </div>
        <div class="history-price">
          <strong>${formatEur(item.offerBePVM)} be PVM</strong>
          <span class="history-meta">su PVM: ${formatEur(item.offerSuPVM)} · Rinkos vid.: ${formatEur(item.marketAvg)}${marginInfo}</span>
        </div>
      </div>`;
        }
      )
      .join("");
  }

  function openModal(modalEl) {
    modalEl.classList.add("is-open");
    modalEl.setAttribute("aria-hidden", "false");
  }

  function closeModal(modalEl) {
    modalEl.classList.remove("is-open");
    modalEl.setAttribute("aria-hidden", "true");
  }

  function openCompetitorModal(comp) {
    if (comp) {
      els.competitorModalTitle.textContent = `Redaguoti: ${comp.name}`;
      document.getElementById("compId").value = comp.id;
      document.getElementById("compName").value = comp.name;
      document.getElementById("compCity").value = comp.city;
      document.getElementById("compWebsite").value = comp.website || "";
      document.getElementById("compSourceType").value = comp.sourceType || "";
      document.getElementById("rateCards100_1").value = comp.rates.cards100_1;
      document.getElementById("rateCards100_2").value = comp.rates.cards100_2;
      document.getElementById("rateCards500_2").value = comp.rates.cards500_2;
      document.getElementById("rateFlyers100_1").value = comp.rates.flyers100_1;
      document.getElementById("rateFlyers1000_2").value = comp.rates.flyers1000_2;
      document.getElementById("ratePosterA3").value = comp.rates.posterA3;
      document.getElementById("rateStickerPaper").value = comp.rates.stickerPaper100;
      document.getElementById("rateBrochureA5").value = comp.rates.brochureA5_unit50;
      document.getElementById("rateLamination").value = comp.laminationFee;
      document.getElementById("rateCalendar2027").value = comp.rates.calendar2027_3part || 3.8;
      document.getElementById("rateLetterhead100").value = comp.rates.letterhead100 || 16.0;
      document.getElementById("rateNotepad100").value = comp.rates.notepad50_100 || 64.0;
      document.getElementById("rateBannerM2").value = comp.rates.bannerM2 || 13.0;
      document.getElementById("rateVinylM2").value = comp.rates.vinylM2 || 16.5;
      document.getElementById("rateCanvasM2").value = comp.rates.canvasM2 || 32.0;
      document.getElementById("rateFlagM2").value = comp.rates.flagM2 || 21.0;
      document.getElementById("ratePlotterM2").value = comp.rates.plotterM2 || 18.0;
      document.getElementById("compMinOrder").value = comp.minOrder;
      document.getElementById("compRushMult").value = comp.rushMultiplier;
      document.getElementById("compActive").checked = comp.active !== false;
    } else {
      els.competitorModalTitle.textContent = "Pridėti naują spaustuvę į rinkos DB";
      document.getElementById("compId").value = "";
      document.getElementById("compName").value = "";
      document.getElementById("compCity").value = "Kaunas";
      document.getElementById("compWebsite").value = "";
      document.getElementById("compSourceType").value = "Papildoma rinkos spaustuvė";
      document.getElementById("rateCards100_1").value = 11.0;
      document.getElementById("rateCards100_2").value = 16.0;
      document.getElementById("rateCards500_2").value = 34.0;
      document.getElementById("rateFlyers100_1").value = 15.0;
      document.getElementById("rateFlyers1000_2").value = 75.0;
      document.getElementById("ratePosterA3").value = 2.0;
      document.getElementById("rateStickerPaper").value = 10.5;
      document.getElementById("rateBrochureA5").value = 1.65;
      document.getElementById("rateLamination").value = 4.0;
      document.getElementById("rateCalendar2027").value = 3.8;
      document.getElementById("rateLetterhead100").value = 16.0;
      document.getElementById("rateNotepad100").value = 64.0;
      document.getElementById("rateBannerM2").value = 13.0;
      document.getElementById("rateVinylM2").value = 16.5;
      document.getElementById("rateCanvasM2").value = 32.0;
      document.getElementById("rateFlagM2").value = 21.0;
      document.getElementById("ratePlotterM2").value = 18.0;
      document.getElementById("compMinOrder").value = 8.0;
      document.getElementById("compRushMult").value = 1.25;
      document.getElementById("compActive").checked = true;
    }
    openModal(els.competitorModal);
  }

  function buildInquiryPlainText() {
    const meta = buildSummaryMeta();
    const res = state.lastResult;
    const lines = [
      "Užklausa / Užsakymas — Indigo PRO",
      "----------------------------------------",
      `Kliento tipas: ${res.offer.isPartnerMode ? `Partneris / Kompanija (nuolaida ${res.offer.discountPct} %)` : "Standartinis klientas"}`,
      `Gaminys: ${meta.productLabel}`,
      `Technologija: ${meta.technologyLabel}`,
      `Tiražas: ${meta.quantity} vnt.` + (meta.isAreaMode ? ` (plotas: ${formatArea(meta.totalAreaM2)})` : ""),
      `Spauda: ${meta.sidesLabel}`,
      `Medžiaga / popierius: ${meta.paperLabel}`,
      `Apdaila: ${meta.finishesLabel}`,
      `Terminas: ${meta.turnaroundLabel}`,
      `Pristatymas: ${meta.deliveryLabel}`,
      "",
      `Apskaičiuotas rinkos vidurkis (be PVM): ${formatEur(res.stats.kVid)}`
    ];
    if (res.offer.isPartnerMode) {
      lines.push(`Kaina prieš nuolaidą (be PVM): ${formatEur(res.offer.preDiscountTotalNet)}`);
      lines.push(`Partnerio nuolaida (-${res.offer.discountPct} %): -${formatEur(res.offer.discountAmountNet)}`);
    }
    lines.push(`Indigo PRO pasiūlymas (be PVM): ${formatEur(res.offer.kainaBePVM)}`);
    lines.push(`Indigo PRO pasiūlymas (su PVM 21%): ${formatEur(res.offer.kainaSuPVM)}`);
    return lines.join("\n");
  }

  function openOrderModal(mode) {
    state.modalMode = mode;
    if (mode === "urgent") {
      if (state.turnaround !== "urgent") {
        state.turnaround = "urgent";
        syncTurnaroundAndDeliveryUI();
        updateCalculationAndRender();
      }
      els.orderModalTitle.textContent = "Skubus užsakymas per 24 val.";
      document.getElementById("btnConfirmOrder").textContent = "Patvirtinti 24 val. užsakymą";
    } else {
      els.orderModalTitle.textContent = "Siųsti užklausą el. paštu";
      document.getElementById("btnConfirmOrder").textContent = "Išsaugoti užklausą";
    }

    const meta = buildSummaryMeta();
    const res = state.lastResult;
    const partnerOrderLine = res.offer.isPartnerMode
      ? `Režimas: <strong>Partneris / Kompanija (-${res.offer.discountPct} %, nuolaida -${formatEur(res.offer.discountAmountNet)})</strong><br>`
      : "";
    els.orderSummaryBox.innerHTML = `
      <strong>${escapeHtml(meta.productLabel)}</strong> · ${meta.quantity} vnt. · ${escapeHtml(meta.technologyLabel)}<br>
      ${partnerOrderLine}
      ${escapeHtml(meta.paperLabel)} · ${escapeHtml(meta.finishesLabel)}<br>
      Terminas: <strong>${escapeHtml(meta.turnaroundLabel)}</strong> · Pristatymas: ${escapeHtml(meta.deliveryLabel)}<br>
      <div style="margin-top:6px;font-size:15px;color:#1e3a8a">
        <strong>Kaina: ${formatEur(res.offer.kainaBePVM)} be PVM</strong> (${formatEur(res.offer.kainaSuPVM)} su PVM)
      </div>`;

    const subject = encodeURIComponent(`Indigo PRO užsakymas: ${meta.productLabel} (${meta.quantity} vnt.)`);
    const body = encodeURIComponent(buildInquiryPlainText());
    els.btnMailtoLink.href = `mailto:spauda@indigopro.lt?subject=${subject}&body=${body}`;

    openModal(els.orderModal);
  }

  function saveCurrentQuote(extra) {
    const meta = buildSummaryMeta();
    const res = state.lastResult;
    const entry = {
      id: "q_" + Date.now(),
      dateStr: new Date().toLocaleString("lt-LT"),
      summary: meta,
      offerBePVM: res.offer.kainaBePVM,
      offerSuPVM: res.offer.kainaSuPVM,
      preDiscountNet: res.offer.preDiscountTotalNet,
      isPartnerMode: res.offer.isPartnerMode,
      usedPartnerPriceList: Boolean(res.offer.partnerPriceList && res.offer.partnerPriceList.used),
      discountPct: res.offer.discountPct,
      discountAmountNet: res.offer.discountAmountNet,
      costNet: res.cost.costNet,
      marginEur: res.cost.marginEur,
      marginPct: res.cost.marginPct,
      marketAvg: res.stats.kVid,
      isUrgentOrder: Boolean(extra && extra.isUrgentOrder),
      clientName: (extra && extra.clientName) || "",
      clientPhone: (extra && extra.clientPhone) || ""
    };
    state.history.unshift(entry);
    Data.saveHistory(state.history);
    renderHistory();
  }

  function switchTab(tabName) {
    els.navTabs.forEach((t) => t.classList.toggle("is-active", t.getAttribute("data-tab") === tabName));
    els.tabPanels.forEach((p) => p.classList.toggle("is-active", p.id === "tab-" + tabName));
  }

  function selectProduct(pid) {
    const prod = Data.PRODUCTS[pid];
    if (!prod) return;
    state.productId = pid;
    state.variantId = prod.variants[0].id;
    state.technology = prod.defaultTechnology || (prod.allowedTechnologies && prod.allowedTechnologies[0]) || "digital";
    state.quantity = prod.defaultQty;
    state.sides = prod.defaultSides;
    state.pages = prod.defaultPages || 12;
    state.widthCm = prod.defaultWidthCm || 100;
    state.heightCm = prod.defaultHeightCm || 100;
    if (prod.defaultPaperId) state.paperId = prod.defaultPaperId;

    const firstVariant = prod.variants[0];
    if (firstVariant && firstVariant.autoUrgent) {
      state.turnaround = "urgent";
      syncTurnaroundAndDeliveryUI();
    }

    renderCategories();
    renderProducts();
    renderTechnologies();
    renderVariantsAndPresets();
    renderPapers();
    renderFinishes();
    updateCalculationAndRender();
  }

  function bindEvents() {
    els.navTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchTab(tab.getAttribute("data-tab")));
    });

    document.getElementById("btnGoToMarket").addEventListener("click", () => switchTab("market"));

    // Category filter tabs
    els.categoryTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category-id]");
      if (!btn) return;
      state.category = btn.getAttribute("data-category-id");
      renderCategories();
      renderProducts();
    });

    // Quick search
    els.productSearchInput.addEventListener("input", () => {
      state.searchQuery = els.productSearchInput.value;
      renderProducts();
    });

    // Product selection
    els.productGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".product-btn");
      if (!btn) return;
      selectProduct(btn.getAttribute("data-product-id"));
    });

    // Technology selection
    els.techChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tech-id]");
      if (!btn || btn.disabled) return;
      state.technology = btn.getAttribute("data-tech-id");
      renderTechnologies();
      updateCalculationAndRender();
    });

    // Variant selection
    els.variantChips.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip-btn");
      if (!btn) return;
      state.variantId = btn.getAttribute("data-variant-id");
      const prod = Data.PRODUCTS[state.productId];
      const variant = prod.variants.find((v) => v.id === state.variantId);
      if (variant && variant.recommendedSides && prod.allowDoubleSides) {
        state.sides = variant.recommendedSides;
      }
      if (variant && variant.autoUrgent) {
        state.turnaround = "urgent";
        syncTurnaroundAndDeliveryUI();
      }
      renderVariantsAndPresets();
      renderPapers();
      updateCalculationAndRender();
    });

    // Area presets & inputs
    els.areaPresets.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip-btn");
      if (!btn) return;
      state.widthCm = Number(btn.getAttribute("data-w")) || 100;
      state.heightCm = Number(btn.getAttribute("data-h")) || 100;
      renderVariantsAndPresets();
      updateCalculationAndRender();
    });

    els.widthCmInput.addEventListener("input", () => {
      state.widthCm = Math.max(5, Math.min(5000, Number(els.widthCmInput.value) || 5));
      const areaInfo = Pricing.computeOrderArea(state);
      els.areaCalcHint.textContent = `1 vnt.: ${formatArea(areaInfo.singleAreaM2)}`;
      els.totalAreaBadge.textContent = formatArea(areaInfo.totalAreaM2);
      els.quantityTierHint.textContent = `${state.quantity} vnt. (${formatArea(areaInfo.totalAreaM2)})`;
      updateCalculationAndRender();
    });

    els.heightCmInput.addEventListener("input", () => {
      state.heightCm = Math.max(5, Math.min(5000, Number(els.heightCmInput.value) || 5));
      const areaInfo = Pricing.computeOrderArea(state);
      els.areaCalcHint.textContent = `1 vnt.: ${formatArea(areaInfo.singleAreaM2)}`;
      els.totalAreaBadge.textContent = formatArea(areaInfo.totalAreaM2);
      els.quantityTierHint.textContent = `${state.quantity} vnt. (${formatArea(areaInfo.totalAreaM2)})`;
      updateCalculationAndRender();
    });

    // Brochure / catalog pages
    els.pagesChips.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip-btn");
      if (!btn) return;
      state.pages = Number(btn.getAttribute("data-pages"));
      renderVariantsAndPresets();
      updateCalculationAndRender();
    });

    // Quantity presets, slider, number input
    els.quantityPresets.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip-btn");
      if (!btn) return;
      state.quantity = Number(btn.getAttribute("data-qty"));
      renderVariantsAndPresets();
      updateCalculationAndRender();
    });

    els.quantitySlider.addEventListener("input", () => {
      state.quantity = Math.max(1, Number(els.quantitySlider.value));
      els.quantityInput.value = state.quantity;
      renderVariantsAndPresets();
      updateCalculationAndRender();
    });

    els.quantityInput.addEventListener("input", () => {
      const val = Math.max(1, Math.min(100000, Number(els.quantityInput.value) || 1));
      state.quantity = val;
      els.quantitySlider.value = Math.min(Number(els.quantitySlider.max), val);
      const areaInfo = Pricing.computeOrderArea(state);
      els.quantityTierHint.textContent = areaInfo.isAreaMode
        ? `${val} vnt. (${formatArea(areaInfo.totalAreaM2)})`
        : `${val} vnt.`;
      if (areaInfo.isAreaMode) {
        els.totalAreaBadge.textContent = formatArea(areaInfo.totalAreaM2);
      }
      updateCalculationAndRender();
    });

    // Print sides
    els.sidesControl.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn || btn.disabled) return;
      state.sides = btn.getAttribute("data-sides");
      renderVariantsAndPresets();
      updateCalculationAndRender();
    });

    // Paper / material
    els.paperOptions.addEventListener("change", (e) => {
      if (e.target.name === "paper") {
        state.paperId = e.target.value;
        renderPapers();
        updateCalculationAndRender();
      }
    });

    // Finishes
    els.finishOptions.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val === "none") {
        state.finishes = [];
      } else {
        if (e.target.checked) {
          if (!state.finishes.includes(val)) state.finishes.push(val);
        } else {
          state.finishes = state.finishes.filter((f) => f !== val);
        }
      }
      renderFinishes();
      renderTechnologies();
      updateCalculationAndRender();
    });

    // Business card finish suboptions (laminate type & 3D UV sides)
    if (els.cardFinishSuboptions) {
      els.cardFinishSuboptions.addEventListener("click", (e) => {
        const lamBtn = e.target.closest("[data-card-lam]");
        if (lamBtn) {
          state.cardLaminateType = lamBtn.getAttribute("data-card-lam");
          renderCardFinishSuboptions();
          updateCalculationAndRender();
          return;
        }
        const uvBtn = e.target.closest("[data-card-uv]");
        if (uvBtn) {
          state.cardUvSides = uvBtn.getAttribute("data-card-uv");
          renderCardFinishSuboptions();
          updateCalculationAndRender();
        }
      });
    }

    // Design toggle
    els.includeDesign.addEventListener("change", () => {
      state.includeDesign = els.includeDesign.checked;
      els.designCard.classList.toggle("is-selected", state.includeDesign);
      updateCalculationAndRender();
    });

    // Turnaround & Delivery
    els.turnaroundOptions.addEventListener("change", (e) => {
      state.turnaround = e.target.value;
      syncTurnaroundAndDeliveryUI();
      updateCalculationAndRender();
    });

    els.deliveryOptions.addEventListener("change", (e) => {
      state.deliveryId = e.target.value;
      syncTurnaroundAndDeliveryUI();
      updateCalculationAndRender();
    });

    // Formula base toggle
    els.pricingBaseMode.addEventListener("change", () => {
      state.pricingBaseMode = els.pricingBaseMode.value;
      updateCalculationAndRender();
    });

    // Customer mode (Standard vs Partner) & Discount %
    els.customerModeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-customer-type]");
      if (!btn) return;
      state.customerType = btn.getAttribute("data-customer-type");
      updateCalculationAndRender();
    });

    els.partnerSourceSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-partner-source]");
      if (!btn) return;
      state.partnerModeSource = btn.getAttribute("data-partner-source");
      updateCalculationAndRender();
    });

    els.partnerDiscountPresets.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-discount]");
      if (!btn) return;
      const pct = Number(btn.getAttribute("data-discount")) || 0;
      const ppl = state.lastResult && state.lastResult.offer && state.lastResult.offer.partnerPriceList;
      if (ppl && ppl.used) state.partnerPriceListDiscountPct = pct;
      else state.partnerDiscountPct = pct;
      els.partnerDiscountInput.value = pct;
      updateCalculationAndRender();
    });

    els.partnerDiscountInput.addEventListener("input", () => {
      const raw = els.partnerDiscountInput.value;
      if (raw === "") return;
      const val = Math.max(0, Math.min(95, Number(raw) || 0));
      const ppl = state.lastResult && state.lastResult.offer && state.lastResult.offer.partnerPriceList;
      if (ppl && ppl.used) state.partnerPriceListDiscountPct = val;
      else state.partnerDiscountPct = val;
      updateCalculationAndRender();
    });

    // Cost coefficient & manual cost override
    els.costCoeffInput.addEventListener("input", () => {
      const raw = els.costCoeffInput.value;
      if (raw === "") return;
      state.costCoeffPct = Math.max(5, Math.min(100, Number(raw) || 55));
      state.manualCostNet = null;
      els.manualCostInput.value = "";
      updateCalculationAndRender();
    });

    els.manualCostInput.addEventListener("input", () => {
      const raw = els.manualCostInput.value.trim();
      if (raw === "") {
        state.manualCostNet = null;
      } else {
        const val = Number(raw);
        state.manualCostNet = Number.isFinite(val) && val >= 0 ? val : null;
      }
      updateCalculationAndRender();
    });

    els.btnResetManualCost.addEventListener("click", () => {
      state.manualCostNet = null;
      els.manualCostInput.value = "";
      updateCalculationAndRender();
    });

    // Reset params
    document.getElementById("btnResetParams").addEventListener("click", () => {
      state.category = "all";
      state.searchQuery = "";
      els.productSearchInput.value = "";
      state.productId = "cards";
      state.variantId = "double";
      state.technology = "digital";
      state.pages = 12;
      state.quantity = 100;
      state.widthCm = 100;
      state.heightCm = 100;
      state.sides = "4+4";
      state.paperId = "coated_300";
      state.finishes = [];
      state.cardLaminateType = "gloss_matte";
      state.cardUvSides = "1+0";
      state.includeDesign = false;
      els.includeDesign.checked = false;
      state.turnaround = "standard";
      state.deliveryId = "kaunas";
      state.customerType = "standard";
      state.partnerModeSource = "price_list";
      state.partnerPriceListDiscountPct = 0;
      state.partnerDiscountPct = 50;
      state.costCoeffPct = 55;
      state.manualCostNet = null;
      els.manualCostInput.value = "";
      renderCategories();
      renderProducts();
      renderTechnologies();
      renderVariantsAndPresets();
      renderPapers();
      renderFinishes();
      syncTurnaroundAndDeliveryUI();
      updateCalculationAndRender();
      showToast("Parametrai atstatyti į pradinius");
    });

    // Action Buttons
    document.getElementById("btnGeneratePdf").addEventListener("click", () => {
      const meta = buildSummaryMeta();
      const code = Pdf.generateCommercialOfferPdf(meta, state.lastResult);
      showToast(`PDF pasiūlymas (${code}) sėkmingai sugeneruotas!`);
    });

    document.getElementById("btnUrgentOrder").addEventListener("click", () => openOrderModal("urgent"));
    document.getElementById("btnSendEmail").addEventListener("click", () => openOrderModal("email"));

    document.getElementById("btnSaveQuote").addEventListener("click", () => {
      saveCurrentQuote({});
      showToast("Pasiūlymas išsaugotas istorijoje");
    });

    // Modal closing
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close-modal");
        closeModal(document.getElementById(id));
      });
    });

    // Order Modal actions
    document.getElementById("btnCopyInquiry").addEventListener("click", () => {
      const txt = buildInquiryPlainText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast("Užklausos tekstas nukopijuotas!"));
      } else {
        showToast("Naudokite el. pašto mygtuką arba pažymėkite tekstą.");
      }
    });

    els.orderForm.addEventListener("submit", (e) => {
      e.preventDefault();
      saveCurrentQuote({
        isUrgentOrder: state.modalMode === "urgent",
        clientName: document.getElementById("clientName").value.trim(),
        clientPhone: document.getElementById("clientPhone").value.trim()
      });
      closeModal(els.orderModal);
      els.orderForm.reset();
      showToast(
        state.modalMode === "urgent"
          ? "Skubus 24 val. užsakymas užregistruotas istorijoje!"
          : "Užklausa išsaugota!"
      );
    });

    // Market DB Management
    document.getElementById("btnAddCompetitor").addEventListener("click", () => openCompetitorModal(null));

    els.marketDbCards.addEventListener("click", (e) => {
      const editBtn = e.target.closest(".btn-edit-comp");
      if (editBtn) {
        const comp = state.competitors.find((c) => c.id === editBtn.getAttribute("data-id"));
        if (comp) openCompetitorModal(comp);
        return;
      }

      const delBtn = e.target.closest(".btn-delete-comp");
      if (delBtn) {
        if (state.competitors.length <= 1) {
          showToast("Negalima pašalinti paskutinės spaustuvės.");
          return;
        }
        const id = delBtn.getAttribute("data-id");
        state.competitors = state.competitors.filter((c) => c.id !== id);
        Data.saveCompetitors(state.competitors);
        renderMarketDatabase();
        updateCalculationAndRender();
        showToast("Spaustuvė pašalinta iš rinkos analizės");
      }
    });

    els.marketDbCards.addEventListener("change", (e) => {
      if (e.target.classList.contains("toggle-comp-active")) {
        const id = e.target.getAttribute("data-id");
        const comp = state.competitors.find((c) => c.id === id);
        if (comp) {
          comp.active = e.target.checked;
          Data.saveCompetitors(state.competitors);
          renderMarketDatabase();
          updateCalculationAndRender();
        }
      }
    });

    els.competitorForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const existingId = document.getElementById("compId").value;
      const obj = {
        id: existingId || "comp_" + Date.now(),
        name: document.getElementById("compName").value.trim(),
        city: document.getElementById("compCity").value.trim(),
        website: document.getElementById("compWebsite").value.trim(),
        sourceType: document.getElementById("compSourceType").value.trim(),
        active: document.getElementById("compActive").checked,
        minOrder: Number(document.getElementById("compMinOrder").value) || 0,
        rushMultiplier: Number(document.getElementById("compRushMult").value) || 1.25,
        laminationFee: Number(document.getElementById("rateLamination").value) || 3.0,
        rates: {
          cards100_1: Number(document.getElementById("rateCards100_1").value),
          cards100_2: Number(document.getElementById("rateCards100_2").value),
          cards500_2: Number(document.getElementById("rateCards500_2").value),
          flyers100_1: Number(document.getElementById("rateFlyers100_1").value),
          flyers1000_2: Number(document.getElementById("rateFlyers1000_2").value),
          posterA3: Number(document.getElementById("ratePosterA3").value),
          stickerPaper100: Number(document.getElementById("rateStickerPaper").value),
          brochureA5_unit50: Number(document.getElementById("rateBrochureA5").value),
          calendar2027_3part: Number(document.getElementById("rateCalendar2027").value),
          letterhead100: Number(document.getElementById("rateLetterhead100").value),
          notepad50_100: Number(document.getElementById("rateNotepad100").value),
          bannerM2: Number(document.getElementById("rateBannerM2").value),
          vinylM2: Number(document.getElementById("rateVinylM2").value),
          canvasM2: Number(document.getElementById("rateCanvasM2").value),
          flagM2: Number(document.getElementById("rateFlagM2").value),
          plotterM2: Number(document.getElementById("ratePlotterM2").value)
        }
      };

      if (existingId) {
        const idx = state.competitors.findIndex((c) => c.id === existingId);
        if (idx >= 0) state.competitors[idx] = obj;
      } else {
        state.competitors.push(obj);
      }

      Data.saveCompetitors(state.competitors);
      closeModal(els.competitorModal);
      renderMarketDatabase();
      updateCalculationAndRender();
      showToast(existingId ? "Spaustuvės tarifai atnaujinti" : "Nauja spaustuvė pridėta!");
    });

    // Export / Import / Reset Market DB
    document.getElementById("btnExportJson").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.competitors, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "indigo_pro_rinkos_duomenys.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      showToast("Rinkos duomenų bazė eksportuota į JSON");
    });

    document.getElementById("inputImportJson").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Invalid format");
          state.competitors = Data.loadCompetitorsFromArray
            ? Data.loadCompetitorsFromArray(parsed)
            : parsed;
          Data.saveCompetitors(state.competitors);
          state.competitors = Data.loadCompetitors();
          renderMarketDatabase();
          updateCalculationAndRender();
          showToast(`Importuotos ${state.competitors.length} spaustuvės!`);
        } catch (_err) {
          showToast("Klaida: netinkamas JSON failo formatas.");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("btnResetDatabase").addEventListener("click", () => {
      state.competitors = Data.resetCompetitors();
      renderMarketDatabase();
      updateCalculationAndRender();
      showToast("Atstatyti pradiniai 10 spaustuvių rinkos duomenys");
    });

    document.getElementById("btnClearHistory").addEventListener("click", () => {
      state.history = [];
      Data.saveHistory([]);
      renderHistory();
      showToast("Istorija išvalyta");
    });
  }

  function init() {
    cacheElements();
    renderCategories();
    renderProducts();
    renderTechnologies();
    renderVariantsAndPresets();
    renderPapers();
    renderFinishes();
    syncTurnaroundAndDeliveryUI();
    renderMarketDatabase();
    renderHistory();
    bindEvents();
    updateCalculationAndRender();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
