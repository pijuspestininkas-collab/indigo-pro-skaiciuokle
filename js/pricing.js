/**
 * Pricing & Market Analysis Engine for Indigo PRO.
 * Supports piece-based (vnt.) and area-based (m²) products, 4 printing technologies,
 * 10 Lithuanian print shop benchmarks, finishes, urgency (+25%), delivery, 21% VAT,
 * and staff guidance notes for individual calculations.
 */
(function (global) {
  "use strict";

  function round2(val) {
    return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
  }

  function round3(val) {
    return Math.round((Number(val) + Number.EPSILON) * 1000) / 1000;
  }

  /**
   * Piecewise log-linear quantity/area interpolation with diminishing unit cost.
   */
  function interpolateCurve(qty, anchors) {
    const sorted = anchors.slice().sort((a, b) => a.q - b.q);
    if (qty <= sorted[0].q) {
      const unitAtFirst = sorted[0].price / sorted[0].q;
      const ratio = Math.max(0.05, qty / sorted[0].q);
      return Math.max(sorted[0].price * 0.45, qty * unitAtFirst * Math.pow(ratio, -0.22));
    }

    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (qty >= a.q && qty <= b.q) {
        const t = (Math.log(qty) - Math.log(a.q)) / (Math.log(b.q) - Math.log(a.q));
        return a.price + (b.price - a.price) * t;
      }
    }

    const last = sorted[sorted.length - 1];
    const prev = sorted[sorted.length - 2] || { q: last.q * 0.5, price: last.price * 0.65 };
    const marginalUnit = (last.price - prev.price) / (last.q - prev.q);
    const clampedMarginal = Math.max(0.015, marginalUnit * 0.88);
    return last.price + (qty - last.q) * clampedMarginal;
  }

  function getEffectiveUnitMode(product, variantId) {
    if (!product) return "vnt";
    if (product.unitMode === "m2") return "m2";
    if (product.unitMode === "hybrid") {
      const variant = product.variants.find((v) => v.id === variantId);
      return variant && variant.useArea ? "m2" : "vnt";
    }
    return "vnt";
  }

  function computeOrderArea(config) {
    const product = global.IndigoData.PRODUCTS[config.productId];
    const isAreaMode = getEffectiveUnitMode(product, config.variantId) === "m2";
    const qty = Math.max(1, Number(config.quantity) || 1);
    const widthCm = Math.max(5, Number(config.widthCm) || (product && product.defaultWidthCm) || 100);
    const heightCm = Math.max(5, Number(config.heightCm) || (product && product.defaultHeightCm) || 100);
    const singleAreaM2 = round3((widthCm / 100) * (heightCm / 100));
    const totalAreaM2 = round2(singleAreaM2 * qty);
    const billableAreaM2 = Math.max(0.5, totalAreaM2);
    return {
      isAreaMode,
      widthCm,
      heightCm,
      singleAreaM2,
      totalAreaM2,
      billableAreaM2
    };
  }

  function getPaperFactor(paperId, productId) {
    const paper = global.IndigoData.PAPERS.find((p) => p.id === paperId) || global.IndigoData.PAPERS[0];
    return (paper.factors && paper.factors[productId]) || 1.0;
  }

  function getVariantFactor(product, variantId) {
    const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
    return variant ? variant.factor : 1.0;
  }

  function applyTechnologyAdjustment(basePrice, config, areaInfo) {
    const tech = config.technology || "digital";
    const qty = Math.max(1, Number(config.quantity) || 1);

    if (tech === "offset") {
      if (qty < 300) {
        return Math.max(basePrice * 1.35, basePrice + 28.0);
      }
      if (qty < 500) {
        return basePrice * 1.05;
      }
      if (qty < 1000) {
        return basePrice * 0.9;
      }
      if (qty < 2500) {
        return basePrice * 0.78;
      }
      return basePrice * 0.7;
    }

    if (tech === "silkscreen") {
      const setup = areaInfo.isAreaMode ? 26.0 : 22.0;
      return basePrice * 1.18 + setup;
    }

    if (tech === "wide_format" && !areaInfo.isAreaMode && config.productId === "stickers") {
      return basePrice * 1.12;
    }

    return basePrice;
  }

  /**
   * Calculates base print price K_i (be PVM, excluding finishes/rush/design/delivery).
   */
  function computeCompetitorBasePrice(competitor, config) {
    const product = global.IndigoData.PRODUCTS[config.productId];
    const r = competitor.rates || {};
    const qty = Math.max(1, Number(config.quantity) || 1);
    const areaInfo = computeOrderArea(config);
    const variantFactor = getVariantFactor(product, config.variantId);
    const paperFactor = getPaperFactor(config.paperId, config.productId);
    let base = 0;

    if (areaInfo.isAreaMode) {
      let m2Rate = 14.0;
      if (config.productId === "banners") m2Rate = Number(r.bannerM2) || 13.0;
      else if (config.productId === "flags") m2Rate = Number(r.flagM2) || 21.0;
      else if (config.productId === "vinyl_stickers") m2Rate = Number(r.vinylM2) || 16.5;
      else if (config.productId === "plotter_cutting") m2Rate = Number(r.plotterM2) || 18.0;
      else if (config.productId === "canvas") m2Rate = Number(r.canvasM2) || 32.0;
      else if (config.productId === "posters") m2Rate = (Number(r.posterA3) || 2.0) * 6.2;

      const m2Anchors = [
        { q: 1, price: m2Rate },
        { q: 5, price: m2Rate * 4.5 },
        { q: 15, price: m2Rate * 12.2 },
        { q: 30, price: m2Rate * 22.5 },
        { q: 100, price: m2Rate * 66.0 }
      ];
      base = interpolateCurve(areaInfo.billableAreaM2, m2Anchors) * variantFactor * paperFactor;
      if (config.sides === "4+4" && config.variantId !== "blockout") {
        base *= 1.45;
      }
    } else if (config.productId === "cards") {
      const p100_1 = Number(r.cards100_1) || 10;
      const p100_2 = Number(r.cards100_2) || 15;
      const p500_2 = Number(r.cards500_2) || 32;
      const twoSideRatio = p100_2 / Math.max(1, p100_1);
      const p500_1 = p500_2 / Math.max(1.1, twoSideRatio * 0.92);
      const p1000_2 = p500_2 * 1.38;
      const p1000_1 = p500_1 * 1.35;

      const anchors =
        config.sides === "4+4"
          ? [
              { q: 100, price: p100_2 },
              { q: 500, price: p500_2 },
              { q: 1000, price: p1000_2 }
            ]
          : [
              { q: 100, price: p100_1 },
              { q: 500, price: p500_1 },
              { q: 1000, price: p1000_1 }
            ];

      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
    } else if (config.productId === "flyers" || config.productId === "folded_flyers") {
      const p100_1 = Number(r.flyers100_1) || 14;
      const p100_2 = p100_1 * 1.4;
      const p1000_2 = Number(r.flyers1000_2) || 72;
      const p1000_1 = p1000_2 * 0.76;
      const p500_1 = p100_1 + (p1000_1 - p100_1) * 0.56;
      const p500_2 = p100_2 + (p1000_2 - p100_2) * 0.56;

      const anchors =
        config.sides === "4+4"
          ? [
              { q: 100, price: p100_2 },
              { q: 500, price: p500_2 },
              { q: 1000, price: p1000_2 }
            ]
          : [
              { q: 100, price: p100_1 },
              { q: 500, price: p500_1 },
              { q: 1000, price: p1000_1 }
            ];

      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
      if (config.productId === "folded_flyers") {
        // Larger unfolded sheet (A4/A3) + scoring/folding setup
        base = base * 1.9 + 4.5;
      }
    } else if (config.productId === "posters") {
      const unitA3 = Number(r.posterA3) || 2.0;
      const anchors = [
        { q: 1, price: unitA3 },
        { q: 10, price: unitA3 * 8.2 },
        { q: 50, price: unitA3 * 29.0 },
        { q: 100, price: unitA3 * 46.0 },
        { q: 500, price: unitA3 * 155.0 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
      if (config.sides === "4+4") base *= 1.35;
    } else if (config.productId === "stickers") {
      const p100 = Number(r.stickerPaper100) || 10.0;
      const anchors = [
        { q: 50, price: p100 * 0.72 },
        { q: 100, price: p100 },
        { q: 250, price: p100 * 1.9 },
        { q: 500, price: p100 * 3.1 },
        { q: 1000, price: p100 * 5.0 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
    } else if (config.productId === "catalogs" || config.productId === "booklets") {
      const unit50 = Number(r.brochureA5_unit50) || 1.65;
      const pages = Number(config.pages) || product.defaultPages || 12;
      const pageFactor = 0.52 + (pages / 12) * 0.48;
      const anchors = [
        { q: 25, price: unit50 * 25 * 1.32 },
        { q: 50, price: unit50 * 50 },
        { q: 100, price: unit50 * 100 * 0.78 },
        { q: 250, price: unit50 * 250 * 0.58 },
        { q: 500, price: unit50 * 500 * 0.46 },
        { q: 1000, price: unit50 * 1000 * 0.36 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor * pageFactor;
      if (config.sides === "4+0") base *= 0.85;
    } else if (config.productId === "calendars") {
      const unit50 = Number(r.calendar2027_3part) || 3.8;
      const anchors = [
        { q: 10, price: unit50 * 10 * 1.55 },
        { q: 25, price: unit50 * 25 * 1.25 },
        { q: 50, price: unit50 * 50 },
        { q: 100, price: unit50 * 100 * 0.82 },
        { q: 250, price: unit50 * 250 * 0.66 },
        { q: 500, price: unit50 * 500 * 0.54 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
      if (config.sides === "4+4" && config.variantId !== "desk_2027" && config.variantId !== "pocket_2027") {
        base *= 1.15;
      }
    } else if (config.productId === "letterheads") {
      const p100 = Number(r.letterhead100) || 16.0;
      const anchors = [
        { q: 100, price: p100 },
        { q: 250, price: p100 * 1.95 },
        { q: 500, price: p100 * 3.1 },
        { q: 1000, price: p100 * 4.8 },
        { q: 2500, price: p100 * 8.5 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
      if (config.sides === "4+4") base *= 1.32;
    } else if (config.productId === "postcards" || config.productId === "invitations") {
      const base100 = config.sides === "4+4" ? Number(r.cards100_2) || 16 : Number(r.cards100_1) || 11;
      const mult = config.productId === "invitations" ? 1.65 : 1.45;
      const p100 = base100 * mult;
      const anchors = [
        { q: 25, price: p100 * 0.52 },
        { q: 50, price: p100 * 0.74 },
        { q: 100, price: p100 },
        { q: 250, price: p100 * 1.85 },
        { q: 500, price: p100 * 2.95 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
    } else if (config.productId === "notepads") {
      const p100 = Number(r.notepad50_100) || 64.0;
      const anchors = [
        { q: 50, price: p100 * 0.68 },
        { q: 100, price: p100 },
        { q: 250, price: p100 * 2.1 },
        { q: 500, price: p100 * 3.6 },
        { q: 1000, price: p100 * 6.2 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor * paperFactor;
    } else if (config.productId === "uv3d_service") {
      const lam = Number(competitor.laminationFee) || 4.0;
      const base100 = 52.0 + lam * 2.2;
      const anchors = [
        { q: 5, price: base100 * 0.34 },
        { q: 10, price: base100 * 0.44 },
        { q: 25, price: base100 * 0.68 },
        { q: 50, price: base100 * 0.85 },
        { q: 100, price: base100 },
        { q: 300, price: base100 * 1.65 },
        { q: 500, price: base100 * 2.15 },
        { q: 1000, price: base100 * 3.3 }
      ];
      base = interpolateCurve(qty, anchors) * variantFactor;
    }

    base = applyTechnologyAdjustment(base, config, areaInfo);

    const effectiveMin =
      config.productId === "posters" && !areaInfo.isAreaMode && qty < 5
        ? Math.min(Number(competitor.minOrder) || 0, 5.0)
        : Number(competitor.minOrder) || 0;

    return round2(Math.max(effectiveMin, base));
  }

  /**
   * Computes finish add-on cost (be PVM).
   */
  function computeFinishesFee(finishIds, qty, competitor, areaInfo) {
    if (!Array.isArray(finishIds) || finishIds.length === 0) return 0;
    let total = 0;
    const isArea = Boolean(areaInfo && areaInfo.isAreaMode);

    finishIds.forEach((fId) => {
      const finish = global.IndigoData.FINISHES.find((f) => f.id === fId);
      if (!finish) return;
      let baseFee = finish.baseFee;
      if (fId === "laminate" && competitor && typeof competitor.laminationFee === "number") {
        baseFee = competitor.laminationFee;
      }
      if (isArea) {
        const extraM2 = Math.max(0, areaInfo.billableAreaM2 - 1);
        total += baseFee + extraM2 * (finish.perM2Extra || finish.per100Extra);
      } else {
        const scaleSteps = Math.max(0, Math.ceil((qty - 100) / 100));
        total += baseFee + scaleSteps * finish.per100Extra;
      }
    });

    return round2(total);
  }

  function evaluateStaffGuidance(config, areaInfo) {
    const qty = Math.max(1, Number(config.quantity) || 1);
    const tech = config.technology || "digital";
    const notes = [];

    if (tech === "offset" && qty < 300) {
      notes.push(
        "Pasirinkta ofsetinė spauda mažam tiražui (< 300 vnt.) – dėl formų paruošimo sąnaudų ekonomiškiau rinktis skaitmeninę spaudą."
      );
    }
    if (tech === "silkscreen") {
      notes.push(
        "Šilkografija: pateiktas orientacinis įvertis 1–2 spalvų spaudai. Tikslią kainą suderinti pagal spalvų (Pantone) kiekį ir medžiagą."
      );
    }
    if (!areaInfo.isAreaMode && qty >= 2500) {
      notes.push(
        "Didelis tiražas (≥ 2500 vnt.): pateikta orientacinė rinkos kaina. Prieš patvirtinant užsakymą rekomenduojama gauti individualų ofsetinės gamybos patvirtinimą."
      );
    }
    if (areaInfo.isAreaMode && areaInfo.totalAreaM2 >= 40) {
      notes.push(
        `Didelis bendras plotas (${areaInfo.totalAreaM2.toFixed(2).replace(".", ",")} m²): galima papildoma didmeninė nuolaida optimaliai išdėliojant ruloną – suderinkite su gamybos vadovu.`
      );
    }
    if (areaInfo.isAreaMode && areaInfo.widthCm > 320 && areaInfo.heightCm > 320) {
      notes.push(
        "Nestandartiniai matmenys (> 3,2 m iš abiejų pusių): reikalingas technologinis suvirinimo / sujungimo įvertinimas."
      );
    }
    if (config.productId === "catalogs" && ((Number(config.pages) || 0) >= 48 || qty >= 500)) {
      notes.push(
        "Sudėtingas katalogo užsakymas (≥ 48 psl. arba ≥ 500 vnt.): prieš tvirtinant rekomenduojamas individualus PUR įrišimo ir popieriaus likučio patikrinimas."
      );
    }
    if (config.productId === "calendars" && qty >= 250) {
      notes.push(
        "2027 m. kalendorių didesnis tiražas (≥ 250 vnt.): patikrinkite kalendorinių tinklelių ir spiralės atsargas sandėlyje."
      );
    }

    return {
      needsIndividualQuote: notes.length > 0,
      notes
    };
  }

  function computeMedian(sortedAsc) {
    const n = sortedAsc.length;
    if (n === 0) return 0;
    const mid = Math.floor(n / 2);
    if (n % 2 === 1) return sortedAsc[mid];
    return round2((sortedAsc[mid - 1] + sortedAsc[mid]) / 2);
  }

  /**
   * Full market calculation returning competitor rows, market stats, Indigo PRO offer, and staff guidance.
   */
  function calculateMarketPricing(config, competitors, pricingBaseMode) {
    const t0 = performance.now();
    const product = global.IndigoData.PRODUCTS[config.productId];
    const delivery = global.IndigoData.DELIVERY_METHODS[config.deliveryId] || global.IndigoData.DELIVERY_METHODS.kaunas;
    const qty = Math.max(1, Number(config.quantity) || 1);
    const areaInfo = computeOrderArea(config);
    const designFee = config.includeDesign ? product.designFee : 0;
    const deliveryFee = delivery.feeNet;

    const activeCompetitors = competitors.filter((c) => c.active !== false);
    const pool = activeCompetitors.length > 0 ? activeCompetitors : competitors;

    const divisor = areaInfo.isAreaMode ? Math.max(0.01, areaInfo.totalAreaM2) : qty;

    const competitorResults = pool.map((comp) => {
      const baseNet = computeCompetitorBasePrice(comp, config);
      const rushFactor = config.turnaround === "urgent" ? Number(comp.rushMultiplier) || 1.25 : 1.0;
      const finishesFee = computeFinishesFee(config.finishes, qty, comp, areaInfo);
      const totalNet = round2(baseNet * rushFactor + finishesFee + designFee + deliveryFee);
      const totalGross = round2(totalNet * (1 + global.IndigoData.VAT_RATE));
      const unitNet = totalNet / divisor;

      return {
        id: comp.id,
        name: comp.name,
        city: comp.city,
        website: comp.website || "",
        sourceType: comp.sourceType,
        baseNet,
        finishesFee,
        totalNet,
        totalGross,
        unitNet
      };
    });

    const baseValues = competitorResults.map((r) => r.baseNet).sort((a, b) => a - b);
    const sumBase = baseValues.reduce((acc, v) => acc + v, 0);
    const kMin = baseValues[0] || 0;
    const kMax = baseValues[baseValues.length - 1] || 0;
    const kVid = baseValues.length ? round2(sumBase / baseValues.length) : 0;
    const kMed = computeMedian(baseValues);

    const totalValues = competitorResults.map((r) => r.totalNet);
    const totalVid = totalValues.length
      ? round2(totalValues.reduce((acc, v) => acc + v, 0) / totalValues.length)
      : 0;
    const totalMax = totalValues.length ? Math.max(...totalValues) : 0;
    const totalMin = totalValues.length ? Math.min(...totalValues) : 0;

    const minShop = competitorResults.find((r) => r.baseNet === kMin);
    const maxShop = competitorResults.find((r) => r.baseNet === kMax);

    const baseAnchor = pricingBaseMode === "average" ? kVid : kMed;
    const marketKainaStd = round2(baseAnchor * 0.95);
    const marketKainaSkub = config.turnaround === "urgent" ? round2(marketKainaStd * 1.25) : marketKainaStd;
    const marketFinishesFee = computeFinishesFee(config.finishes, qty, null, areaInfo);

    const isPartnerMode = config.customerType === "partner";
    const partnerLookup =
      global.IndigoPartnerData && typeof global.IndigoPartnerData.resolvePartnerPriceList === "function"
        ? global.IndigoPartnerData.resolvePartnerPriceList(config)
        : { available: false, source: null, baseNet: null, finishesFee: null, isExactTier: false, specLabel: "", notes: [] };

    const usePartnerPriceList =
      isPartnerMode &&
      partnerLookup.available &&
      config.partnerModeSource !== "market_discount";

    const kainaStd = usePartnerPriceList ? round2(partnerLookup.baseNet) : marketKainaStd;
    const kainaSkub = config.turnaround === "urgent" ? round2(kainaStd * 1.25) : kainaStd;
    const offerFinishesFee =
      usePartnerPriceList && partnerLookup.finishesFee !== null
        ? round2(partnerLookup.finishesFee)
        : marketFinishesFee;

    let discountPct = 0;
    if (isPartnerMode) {
      if (usePartnerPriceList) {
        const rawExtra =
          config.partnerPriceListDiscountPct !== undefined && config.partnerPriceListDiscountPct !== null
            ? Number(config.partnerPriceListDiscountPct)
            : 0;
        discountPct = Math.max(0, Math.min(95, Number.isFinite(rawExtra) ? rawExtra : 0));
      } else {
        const rawDiscount =
          config.partnerDiscountPct !== undefined && config.partnerDiscountPct !== null
            ? Number(config.partnerDiscountPct)
            : 50;
        discountPct = Math.max(0, Math.min(95, Number.isFinite(rawDiscount) ? rawDiscount : 50));
      }
    }

    const preDiscountProductionNet = round2(kainaSkub + offerFinishesFee + designFee);
    const preDiscountTotalNet = round2(preDiscountProductionNet + deliveryFee);
    const discountAmountNet = isPartnerMode ? round2(preDiscountProductionNet * (discountPct / 100)) : 0;
    const kainaBePVM = round2(preDiscountProductionNet - discountAmountNet + deliveryFee);
    const pvmSuma = round2(kainaBePVM * global.IndigoData.VAT_RATE);
    const kainaSuPVM = round2(kainaBePVM + pvmSuma);
    const offerUnitNet = kainaBePVM / divisor;

    // Indicative or manual cost & margin verification
    const rawCostCoeff = config.costCoeffPct !== undefined && config.costCoeffPct !== null ? Number(config.costCoeffPct) : 55;
    const costCoeffPct = Math.max(5, Math.min(100, Number.isFinite(rawCostCoeff) ? rawCostCoeff : 55));
    const indicativeCostNet = round2(preDiscountProductionNet * (costCoeffPct / 100) + deliveryFee);

    const hasManualCost =
      config.manualCostNet !== null &&
      config.manualCostNet !== undefined &&
      config.manualCostNet !== "" &&
      Number.isFinite(Number(config.manualCostNet)) &&
      Number(config.manualCostNet) >= 0;

    const costNet = hasManualCost ? round2(Number(config.manualCostNet)) : indicativeCostNet;
    const costSource = hasManualCost ? "manual" : "indicative";
    const marginEur = round2(kainaBePVM - costNet);
    const marginPct = kainaBePVM > 0 ? round2((marginEur / kainaBePVM) * 100) : (marginEur < 0 ? -100 : 0);

    let marginStatus = "healthy";
    let marginWarning = "";
    if (kainaBePVM < costNet) {
      marginStatus = "below_cost";
      marginWarning =
        `Kaina po nuolaidos (${kainaBePVM.toFixed(2).replace(".", ",")} € be PVM) yra žemiau nustatytos savikainos ` +
        `(${costNet.toFixed(2).replace(".", ",")} € be PVM). Prieš pateikiant pasiūlymą reikalingas vadovo patvirtinimas.`;
    } else if (marginPct < 10) {
      marginStatus = "low_margin";
      marginWarning =
        `Maža marža (${marginEur.toFixed(2).replace(".", ",")} € / ${marginPct.toFixed(1).replace(".", ",")} %): ` +
        `kaina priartėjo prie savikainos ribos, rekomenduojama patikrinti nuolaidos dydį.`;
    }

    const savingsVsMaxEur = round2(Math.max(0, totalMax - kainaBePVM));
    const savingsVsMaxPct = totalMax > 0 ? Math.round((savingsVsMaxEur / totalMax) * 100) : 0;
    const savingsVsAvgEur = round2(totalVid - kainaBePVM);
    const savingsVsAvgPct = totalVid > 0 ? Math.round((savingsVsAvgEur / totalVid) * 100) : 0;

    const enrichedCompetitors = competitorResults
      .map((row) => {
        const diffPct = totalVid > 0 ? Math.round(((row.totalNet - totalVid) / totalVid) * 100) : 0;
        return Object.assign({}, row, { diffFromAvgPct: diffPct });
      })
      .sort((a, b) => a.totalNet - b.totalNet);

    let zone = "low";
    if (kMax > kMin) {
      const ratio = (kainaStd - kMin) / (kMax - kMin);
      if (ratio < 0.35) zone = "low";
      else if (ratio < 0.7) zone = "mid";
      else zone = "high";
    }

    const guidance = evaluateStaffGuidance(config, areaInfo);
    const elapsedMs = Math.max(0.1, performance.now() - t0);

    return {
      elapsedMs,
      activeCount: competitorResults.length,
      pricingBaseMode: pricingBaseMode || "average",
      areaInfo,
      guidance,
      stats: {
        kMin,
        kMax,
        kVid,
        kMed,
        minShopName: minShop ? minShop.name : "—",
        maxShopName: maxShop ? maxShop.name : "—",
        totalMin,
        totalVid,
        totalMax
      },
      offer: {
        baseAnchor,
        kainaStd,
        kainaSkub,
        rushExtra: round2(kainaSkub - kainaStd),
        finishesFee: offerFinishesFee,
        designFee,
        deliveryFee,
        customerType: isPartnerMode ? "partner" : "standard",
        isPartnerMode,
        partnerPriceList: {
          available: partnerLookup.available,
          used: usePartnerPriceList,
          source: partnerLookup.source,
          specLabel: partnerLookup.specLabel,
          isExactTier: partnerLookup.isExactTier,
          notes: partnerLookup.notes
        },
        discountPct,
        discountAmountNet,
        preDiscountProductionNet,
        preDiscountTotalNet,
        kainaBePVM,
        pvmSuma,
        kainaSuPVM,
        unitNet: offerUnitNet,
        unitLabel: areaInfo.isAreaMode ? "€ / m²" : "€ / vnt.",
        zone
      },
      cost: {
        costCoeffPct,
        indicativeCostNet,
        costNet,
        costSource,
        marginEur,
        marginPct,
        marginStatus,
        marginWarning
      },
      savings: {
        vsMaxEur: savingsVsMaxEur,
        vsMaxPct: savingsVsMaxPct,
        vsAvgEur: savingsVsAvgEur,
        vsAvgPct: savingsVsAvgPct
      },
      competitors: enrichedCompetitors
    };
  }

  global.IndigoPricing = {
    round2,
    getEffectiveUnitMode,
    computeOrderArea,
    computeCompetitorBasePrice,
    calculateMarketPricing
  };
})(window);
