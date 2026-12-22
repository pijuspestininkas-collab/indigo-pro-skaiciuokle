(function (root) {
  "use strict";

  const E = root.IndigoEngine;
  const S = root.IndigoSync;

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function createCatalogEditor(options) {
    const modal = options.modalEl;
    const sheet = options.sheetEl;
    const getLiveCatalog = options.getLiveCatalog;
    const getSyncState = options.getSyncState;
    const getCurrentContext = options.getCurrentContext || function () { return {}; };
    const onCatalogPublished = options.onCatalogPublished;
    const onNotify = options.onNotify || function () {};

    const EDITOR_NAME_KEY = "indigo_pro_editor_name_v1";
    function loadEditorName() {
      try {
        return localStorage.getItem(EDITOR_NAME_KEY) || "";
      } catch (_) {
        return "";
      }
    }
    function saveEditorName(name) {
      try {
        if (name) localStorage.setItem(EDITOR_NAME_KEY, name);
        else localStorage.removeItem(EDITOR_NAME_KEY);
      } catch (_) {}
    }

    const ed = {
      isOpen: false,
      step: "edit", // "edit" | "feedback"
      mode: "remote", // "remote" | "local"
      password: "",
      editorName: loadEditorName(),
      apiUrl: "",
      authError: "",
      busy: false,

      aiConfigured: false,
      aiProvider: null,
      aiPrompt: "",
      aiBusy: false,
      aiError: "",
      aiResult: null,

      fbWindow: "1 · Indigo PRO kainoraštis",
      fbProduct: "",
      fbType: "Nauja funkcija / UI pakeitimas",
      fbDesc: "",
      fbScreenshot: "",
      fbReporter: "",
      fbError: "",

      activeSection: "indigo", // "indigo" | "uv3d" | "sirma" | "quote_add" | "ai_assistant" | "feedback"
      sirmaProdId: "skrajutes",
      sirmaVariantId: "",
      quoteProdId: "atvirukai",
      quoteFormErr: "",
      showDiff: true,
      validationErrors: [],
      statusMsg: "",
      draftMgr: null,
    };

    function prefillFeedbackContext() {
      const ctx = getCurrentContext() || {};
      if (ctx.windowLabel) ed.fbWindow = ctx.windowLabel;
      if (ctx.productName && !ed.fbProduct) ed.fbProduct = ctx.productName;
    }

    function open() {
      ed.isOpen = true;
      ed.authError = "";
      ed.statusMsg = "";
      ed.validationErrors = [];
      ed.aiError = "";
      ed.aiResult = null;
      ed.apiUrl = S.getApiBase();
      ed.password = "";
      const targetMode = ed.apiUrl ? "remote" : "local";
      modal.classList.remove("is-hidden");
      document.body.style.overflow = "hidden";
      startEditorSession(targetMode, { aiConfigured: ed.aiConfigured, aiProvider: ed.aiProvider });

      // Refresh server AI configuration status silently in the background (no password needed)
      if (ed.apiUrl) {
        S.verifyAdminPassword("", { apiBase: ed.apiUrl }).then((res) => {
          if (!ed.isOpen || ed.step !== "edit") return;
          if (res && res.ok) {
            const changed = ed.aiConfigured !== Boolean(res.aiConfigured);
            ed.aiConfigured = Boolean(res.aiConfigured);
            ed.aiProvider = res.aiProvider || null;
            if (changed) render();
          }
        }).catch(() => {});
      }
    }

    function openFeedback() {
      ed.isOpen = true;
      ed.step = "feedback";
      ed.fbError = "";
      const ctx = getCurrentContext() || {};
      if (ctx.windowLabel) ed.fbWindow = ctx.windowLabel;
      ed.fbProduct = ctx.productName || "";
      modal.classList.remove("is-hidden");
      document.body.style.overflow = "hidden";
      render();
    }

    function close() {
      ed.isOpen = false;
      ed.password = "";
      ed.draftMgr = null;
      ed.aiResult = null;
      ed.aiError = "";
      modal.classList.add("is-hidden");
      document.body.style.overflow = "";
    }

    function startEditorSession(mode, authMeta) {
      ed.mode = mode;
      ed.step = "edit";
      ed.authError = "";
      ed.statusMsg = "";
      ed.validationErrors = [];
      ed.quoteFormErr = "";
      ed.aiConfigured = mode === "remote" && Boolean(authMeta && authMeta.aiConfigured);
      ed.aiProvider = mode === "remote" && authMeta ? authMeta.aiProvider || null : null;
      ed.aiError = "";
      ed.aiResult = null;
      if (mode !== "remote" && ed.activeSection === "ai_assistant") {
        ed.activeSection = "indigo";
      }
      prefillFeedbackContext();
      const live = getLiveCatalog();
      ed.draftMgr = S.createDraftManager(live);
      render();
    }

    function renderAuthView() {
      const sync = getSyncState();
      const hasApi = Boolean(ed.apiUrl);
      const lastUpdated =
        sync.meta && sync.meta.updatedAt
          ? S.formatTimestampLt(sync.meta.updatedAt) + " (" + escHtml(sync.meta.updatedBy || "—") + ")"
          : "Dar nepublikuota į serverį";

      sheet.innerHTML =
        '<div class="modal-head">' +
        '<div><h2 class="modal-title" id="editorModalTitle">Redaguoti kainoraštį</h2>' +
        '<p class="modal-sub">Prieiga apsaugota administratoriaus slaptažodžiu. Kasdieniams vadybininkams redagavimas nereikalingas.</p></div>' +
        '<button type="button" class="btn-outline btn-sm" data-ed-action="close">Uždaryti</button>' +
        "</div>" +
        '<div class="modal-body auth-body">' +
        '<div class="info-note">' +
        "<strong>Dabartinė būsena:</strong> " +
        escHtml(sync.statusLabel) +
        "<br><strong>Paskutinis atnaujinimas:</strong> " +
        lastUpdated +
        "</div>" +
        '<form id="edAuthForm" class="auth-form" novalidate>' +
        '<div class="form-field">' +
        '<label class="ctrl-label" for="edNameInput">Kas atnaujina (vardas / pareigos)</label>' +
        '<input type="text" id="edNameInput" class="ed-input" placeholder="pvz., Tomas · Vadovas" value="' +
        escHtml(ed.editorName) +
        '">' +
        "</div>" +
        '<div class="form-field">' +
        '<label class="ctrl-label" for="edApiUrlInput">Cloudflare Worker serverio adresas (URL)</label>' +
        '<input type="url" id="edApiUrlInput" class="ed-input" placeholder="https://indigo-pro-catalog-api.<paskyra>.workers.dev" value="' +
        escHtml(ed.apiUrl) +
        '">' +
        '<span class="block-hint">Konfigūracijos instrukcija: <code>SETUP_CLOUDFLARE.md</code></span>' +
        "</div>" +
        '<div class="form-field">' +
        '<label class="ctrl-label" for="edPassInput">Administratoriaus slaptažodis (tikrinamas serveryje)</label>' +
        '<input type="password" id="edPassInput" class="ed-input" autocomplete="current-password" placeholder="Įveskite serverio slaptažodį">' +
        "</div>" +
        (ed.authError ? '<div class="cost-alert">' + escHtml(ed.authError) + "</div>" : "") +
        '<div class="auth-actions">' +
        '<button type="submit" class="btn-black" id="edBtnLogin"' +
        (ed.busy ? " disabled" : "") +
        ">" +
        (ed.busy ? "Tikrinama..." : "Prisijungti prie serverio") +
        "</button>" +
        '<button type="button" class="btn-outline" data-ed-action="open-local">' +
        (hasApi ? "Dirbti vietiniame juodraštyje (be serverio)" : "Atidaryti vietinio juodraščio / JSON režimą") +
        "</button>" +
        "</div>" +
        "</form>" +
        "</div>";
    }

    function renderIndigoTable(draft) {
      const std = draft.standartineSpauda;
      const orig = ed.draftMgr.getOriginal().standartineSpauda;
      const flyers = std.products.flyers;
      const oFlyers = orig.products.flyers;
      const cards = std.products.business_cards;
      const oCards = orig.products.business_cards;
      const lh = std.products.letterheads;
      const oLh = orig.products.letterheads;

      let html =
        '<div class="ed-section-note">Formulės, PVM (21 %) ir maržos skaičiavimas <strong>užrakinti</strong>. Keiskite tik bazines kainas <strong>EUR be PVM</strong>.</div>';

      // 1. Skrajutės / Lankstinukai
      html +=
        '<h3 class="ed-subhead">Skrajutės ir lankstinukai (130 g kreidinis · EUR be PVM)</h3>' +
        '<div class="ed-table-wrap"><table class="ed-table"><thead><tr><th>Formatas / Spalvingumas</th>' +
        flyers.volumes.map((v) => '<th class="align-right">' + E.formatInt(v) + "</th>").join("") +
        "</tr></thead><tbody>" +
        flyers.variants
          .map((v, vi) => {
            const ov = oFlyers.variants[vi];
            return (
              "<tr><td class=\"ed-row-lbl\">" +
              escHtml(v.label) +
              "</td>" +
              v.prices
                .map((price, qi) => {
                  const changed = ov.prices[qi] !== price;
                  const invalid = !(typeof price === "number" && Number.isFinite(price) && price >= 0);
                  return (
                    '<td class="align-right">' +
                    '<input type="number" step="0.01" min="0" class="ed-cell-input' +
                    (changed ? " is-changed" : "") +
                    (invalid ? " is-invalid" : "") +
                    '" data-ed-type="indigo_flyer" data-vid="' +
                    escHtml(v.id) +
                    '" data-qi="' +
                    qi +
                    '" value="' +
                    (Number.isFinite(price) ? price : "") +
                    '" aria-label="' +
                    escHtml(v.label + " " + flyers.volumes[qi]) +
                    '">' +
                    (changed
                      ? '<div class="ed-old-val">Sena: ' + E.formatEur(ov.prices[qi]) + "</div>"
                      : "") +
                    "</td>"
                  );
                })
                .join("") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

      // 2. Vizitinės kortelės
      const cardRows = [
        { grp: "base", key: "4+0", label: "Bazinė spauda 4+0", arr: cards.base_prices["4+0"], oArr: oCards.base_prices["4+0"] },
        { grp: "base", key: "4+4", label: "Bazinė spauda 4+4", arr: cards.base_prices["4+4"], oArr: oCards.base_prices["4+4"] },
        { grp: "lamination", key: "gloss_matt", label: "Priedas: Blizgus/matinis 1+1", arr: cards.addons.lamination.gloss_matt.prices, oArr: oCards.addons.lamination.gloss_matt.prices },
        { grp: "lamination", key: "soft_touch", label: "Priedas: Soft Touch 1+1", arr: cards.addons.lamination.soft_touch.prices, oArr: oCards.addons.lamination.soft_touch.prices },
        { grp: "uv3d", key: "1+0", label: "Priedas: 3D UV 44 mic (1+0)", arr: cards.addons.uv3d["1+0"].prices, oArr: oCards.addons.uv3d["1+0"].prices },
        { grp: "uv3d", key: "1+1", label: "Priedas: 3D UV 44 mic (1+1)", arr: cards.addons.uv3d["1+1"].prices, oArr: oCards.addons.uv3d["1+1"].prices },
        { grp: "rounding", key: "rounding", label: "Priedas: Kampų apvalinimas", arr: cards.addons.rounding.prices, oArr: oCards.addons.rounding.prices },
      ];

      html +=
        '<h3 class="ed-subhead">Vizitinės kortelės (90×50 mm, 350 g silk · EUR be PVM)</h3>' +
        '<div class="ed-table-wrap"><table class="ed-table"><thead><tr><th>Pozicija</th>' +
        cards.volumes.map((v) => '<th class="align-right">' + E.formatInt(v) + "</th>").join("") +
        "</tr></thead><tbody>" +
        cardRows
          .map(
            (r) =>
              "<tr><td class=\"ed-row-lbl\">" +
              escHtml(r.label) +
              "</td>" +
              r.arr
                .map((price, qi) => {
                  const changed = r.oArr[qi] !== price;
                  return (
                    '<td class="align-right">' +
                    '<input type="number" step="0.01" min="0" class="ed-cell-input' +
                    (changed ? " is-changed" : "") +
                    '" data-ed-type="indigo_card" data-grp="' +
                    escHtml(r.grp) +
                    '" data-key="' +
                    escHtml(r.key) +
                    '" data-qi="' +
                    qi +
                    '" value="' +
                    price +
                    '">' +
                    (changed
                      ? '<div class="ed-old-val">Sena: ' + E.formatEur(r.oArr[qi]) + "</div>"
                      : "") +
                    "</td>"
                  );
                })
                .join("") +
              "</tr>"
          )
          .join("") +
        "</tbody></table></div>";

      // 3. Firminiai blankai
      html +=
        '<h3 class="ed-subhead">Firminiai blankai (A4, 4+0, 90 g ofsetinis · EUR be PVM)</h3>' +
        '<div class="ed-table-wrap"><table class="ed-table"><thead><tr><th>Pozicija</th>' +
        lh.volumes.map((v) => '<th class="align-right">' + E.formatInt(v) + "</th>").join("") +
        "</tr></thead><tbody><tr><td class=\"ed-row-lbl\">A4 · 4+0 · 90 g</td>" +
        lh.prices
          .map((price, qi) => {
            const changed = oLh.prices[qi] !== price;
            return (
              '<td class="align-right">' +
              '<input type="number" step="0.01" min="0" class="ed-cell-input' +
              (changed ? " is-changed" : "") +
              '" data-ed-type="indigo_lh" data-qi="' +
              qi +
              '" value="' +
              price +
              '">' +
              (changed ? '<div class="ed-old-val">Sena: ' + E.formatEur(oLh.prices[qi]) + "</div>" : "") +
              "</td>"
            );
          })
          .join("") +
        "</tr></tbody></table></div>";

      return html;
    }

    function renderUv3dTable(draft) {
      const uv = draft.uv3dLakavimas;
      const oUv = ed.draftMgr.getOriginal().uv3dLakavimas;
      return (
        '<div class="ed-section-note">3D UV lakavimas (A3, 1+0, iki 10 % ploto, maks. 0,45 mm). Redaguojamos tik sumos <strong>EUR be PVM</strong>.</div>' +
        '<div class="ed-table-wrap"><table class="ed-table"><thead><tr><th>Lako storis</th>' +
        uv.volumes.map((v) => '<th class="align-right">' + E.formatInt(v) + "</th>").join("") +
        "</tr></thead><tbody>" +
        uv.thicknesses
          .map((th, ti) => {
            const oth = oUv.thicknesses[ti];
            return (
              "<tr><td class=\"ed-row-lbl\">" +
              escHtml(th.label) +
              "</td>" +
              th.prices
                .map((price, qi) => {
                  const changed = oth.prices[qi] !== price;
                  return (
                    '<td class="align-right">' +
                    '<input type="number" step="0.01" min="0" class="ed-cell-input' +
                    (changed ? " is-changed" : "") +
                    '" data-ed-type="uv3d" data-tid="' +
                    escHtml(th.id) +
                    '" data-qi="' +
                    qi +
                    '" value="' +
                    price +
                    '">' +
                    (changed
                      ? '<div class="ed-old-val">Sena: ' + E.formatEur(oth.prices[qi]) + "</div>"
                      : "") +
                    "</td>"
                  );
                })
                .join("") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      );
    }

    function renderSirmaTable(draft) {
      const prods = (draft.sirmaKainos.products || []).filter((p) => p.hasPublicPrices);
      const oProds = (ed.draftMgr.getOriginal().sirmaKainos.products || []);
      let prod = prods.find((p) => p.id === ed.sirmaProdId) || prods[0];
      if (!prod) return '<div class="info-note">Nėra gaminių su kainomis.</div>';
      ed.sirmaProdId = prod.id;

      let variant = (prod.variants || []).find((v) => v.id === ed.sirmaVariantId) || prod.variants[0];
      ed.sirmaVariantId = variant ? variant.id : "";

      const oProd = oProds.find((p) => p.id === prod.id);
      const oVariant = oProd && (oProd.variants || []).find((v) => v.id === variant.id);

      let html =
        '<div class="ed-filter-row">' +
        '<div class="form-field"><label class="ctrl-label" for="edSirmaProdSel">Gaminys</label>' +
        '<select id="edSirmaProdSel" class="ed-input">' +
        prods
          .map(
            (p) =>
              '<option value="' +
              escHtml(p.id) +
              '"' +
              (p.id === prod.id ? " selected" : "") +
              ">" +
              escHtml(p.name) +
              "</option>"
          )
          .join("") +
        "</select></div>" +
        '<div class="form-field"><label class="ctrl-label" for="edSirmaVarSel">Variantas</label>' +
        '<select id="edSirmaVarSel" class="ed-input">' +
        (prod.variants || [])
          .map(
            (v) =>
              '<option value="' +
              escHtml(v.id) +
              '"' +
              (v.id === variant.id ? " selected" : "") +
              ">" +
              escHtml(v.format + " · " + v.paper + " · " + v.color) +
              "</option>"
          )
          .join("") +
        "</select></div></div>";

      html +=
        '<div class="ed-table-wrap"><table class="ed-table"><thead><tr>' +
        "<th>Tiražas / Dydis</th><th>Popierius / Medžiaga</th><th>Tikrinta</th><th class=\"align-right\">Kaina be PVM (€)</th>" +
        "</tr></thead><tbody>" +
        (variant.entries || [])
          .map((entry, ei) => {
            const oEntry = oVariant && oVariant.entries ? oVariant.entries[ei] : null;
            const changed = oEntry ? oEntry.priceNet !== entry.priceNet : true;
            return (
              "<tr>" +
              '<td class="ed-row-lbl">' +
              escHtml(entry.dimsCm ? entry.dimsCm + " (" + entry.areaM2 + " m²)" : E.formatInt(entry.qty) + " " + (entry.unit || "vnt.")) +
              "</td>" +
              "<td>" +
              escHtml(entry.paper) +
              "</td>" +
              "<td>" +
              escHtml(entry.checkedAt) +
              "</td>" +
              '<td class="align-right">' +
              '<input type="number" step="0.01" min="0" class="ed-cell-input' +
              (changed ? " is-changed" : "") +
              '" data-ed-type="sirma_price" data-pid="' +
              escHtml(prod.id) +
              '" data-vid="' +
              escHtml(variant.id) +
              '" data-ei="' +
              ei +
              '" value="' +
              entry.priceNet +
              '">' +
              (changed && oEntry
                ? '<div class="ed-old-val">Sena: ' + E.formatEur(oEntry.priceNet) + "</div>"
                : "") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

      return html;
    }

    function renderQuoteAddForm(draft) {
      const allProds = draft.sirmaKainos.products || [];
      const quoteProds = allProds.filter((p) => !p.hasPublicPrices);
      const targetList = quoteProds.length ? quoteProds : allProds;
      if (!targetList.some((p) => p.id === ed.quoteProdId)) {
        ed.quoteProdId = targetList[0] ? targetList[0].id : "";
      }

      return (
        '<div class="ed-section-note">Pridėkite tikrą, patikrintą kainą (EUR be PVM) „Tik užklausa“ pozicijai arba naujam tiražui. <strong>Data ir šaltinis yra privalomi.</strong></div>' +
        '<form id="edQuoteAddForm" class="quote-add-grid" novalidate>' +
        '<div class="form-field"><label class="ctrl-label" for="qaProd">Gaminys</label>' +
        '<select id="qaProd" class="ed-input">' +
        allProds
          .map(
            (p) =>
              '<option value="' +
              escHtml(p.id) +
              '"' +
              (p.id === ed.quoteProdId ? " selected" : "") +
              ">" +
              escHtml(p.name + (p.hasPublicPrices ? " (turi kainų)" : " — Tik užklausa")) +
              "</option>"
          )
          .join("") +
        "</select></div>" +
        '<div class="form-field"><label class="ctrl-label" for="qaFormat">Formatas / Dydis *</label>' +
        '<input type="text" id="qaFormat" class="ed-input" placeholder="pvz., A6 (105 × 148 mm) arba 100 × 200 cm" required></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaPaper">Popierius / Medžiaga *</label>' +
        '<input type="text" id="qaPaper" class="ed-input" placeholder="pvz., 300 g kreidinis matinis" required></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaColor">Spalvingumas</label>' +
        '<input type="text" id="qaColor" class="ed-input" value="4+4"></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaQty">Tiražas (vnt. / m²) *</label>' +
        '<input type="number" id="qaQty" class="ed-input" min="1" step="1" placeholder="pvz., 100" required></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaPrice">Kaina be PVM (€) *</label>' +
        '<input type="number" id="qaPrice" class="ed-input" min="0" step="0.01" placeholder="pvz., 29.00" required></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaDate">Tikrinimo data *</label>' +
        '<input type="date" id="qaDate" class="ed-input" value="' +
        todayIso() +
        '" required></div>' +
        '<div class="form-field"><label class="ctrl-label" for="qaSource">Šaltinis (URL arba vidinis kainynas) *</label>' +
        '<input type="text" id="qaSource" class="ed-input" placeholder="pvz., Vidinis Indigo PRO kainynas arba https://..." required></div>' +
        (ed.quoteFormErr ? '<div class="cost-alert qa-full">' + escHtml(ed.quoteFormErr) + "</div>" : "") +
        '<div class="qa-full"><button type="submit" class="btn-black">Pridėti kainą į juodraštį</button></div>' +
        "</form>"
      );
    }

    function renderAiAssistantPanel() {
      const statusBox = ed.aiConfigured
        ? '<div class="ai-status-box is-ready"><strong>AI asistentas paruoštas</strong> · Serverio API raktas prijungtas (<code>POST /api/assistant/draft</code>). Pakeitimai pirmiausia pateikiami peržiūrai ir perkeliami tik į juodraštį.</div>'
        : '<div class="ai-status-box is-waiting"><strong>AI asistentas laukia Cloudflare Worker AI API rakto nustatymo</strong> (<code>GEMINI_API_KEY</code> arba <code>OPENAI_API_KEY</code> serveryje — žr. <code>SETUP_CLOUDFLARE.md</code>). Rankinis kainoraščio redagavimas, juodraštis („Sena vs. Nauja“), publikavimas ir atstatymas veikia įprastai.</div>';

      const examples = [
        "Pakelk Indigo PRO skrajučių kainas 5 %",
        "Atnaujink Skrajutės A5 4+4 1 000 vnt. kainą į 75 EUR",
        "Rask pozicijas žemiau savikainos prie 50 % partnerio nuolaidos (savikaina 60 %)",
      ];

      let resultHtml = "";
      if (ed.aiResult) {
        const res = ed.aiResult;
        const changes = res.changes || [];
        const warnings = res.warnings || [];
        const audits = res.auditFindings || [];

        resultHtml += '<div class="ai-proposal-box">';
        resultHtml +=
          '<div class="ai-proposal-head"><strong>AI pasiūlymas:</strong> ' +
          escHtml(res.summary) +
          "</div>";

        if (warnings.length) {
          resultHtml +=
            '<div class="ed-section-note">' +
            warnings.map((w) => escHtml(w)).join("<br>") +
            "</div>";
        }

        if (changes.length) {
          resultHtml +=
            '<div class="ed-table-wrap"><table class="ed-table"><thead><tr>' +
            '<th>Pozicija</th><th class="align-right">Sena (€)</th><th class="align-right">Nauja (€)</th><th>Priežastis</th>' +
            "</tr></thead><tbody>" +
            changes
              .map(
                (c) =>
                  "<tr><td class=\"ed-row-lbl\">" +
                  escHtml(c.label) +
                  '</td><td class="align-right nowrap">' +
                  E.formatEur(c.oldVal) +
                  '</td><td class="align-right nowrap"><strong>' +
                  E.formatEur(c.newVal) +
                  "</strong></td><td>" +
                  escHtml(c.reason || "—") +
                  "</td></tr>"
              )
              .join("") +
            "</tbody></table></div>" +
            '<div class="ai-apply-row">' +
            '<button type="button" class="btn-black" data-ed-action="apply-ai-draft">Perkelti į juodraštį („Sena vs. Nauja“) · ' +
            changes.length +
            " pozic.</button>" +
            '<button type="button" class="btn-outline" data-ed-action="clear-ai-result">Atmesti pasiūlymą</button>' +
            "</div>";
        } else if (!audits.length) {
          resultHtml +=
            '<div class="info-note">Pakeitimų juodraščiui nepasiūlyta. Patikslinkite užklausą (pvz., nurodykite gaminį ir % arba sumą be PVM).</div>';
        }

        if (audits.length) {
          resultHtml +=
            '<div class="ed-subhead">Pozicijos žemiau savikainos (' +
            res.auditFindingsTotal +
            (res.auditFindingsTotal > audits.length ? ", rodomos pirmos " + audits.length : "") +
            ")</div>" +
            '<div class="ed-table-wrap"><table class="ed-table"><thead><tr>' +
            '<th>Skyrius</th><th>Pozicija</th><th class="align-right">Bazė</th><th class="align-right">Partneriui</th><th class="align-right">Savikaina</th><th class="align-right">Marža</th>' +
            "</tr></thead><tbody>" +
            audits
              .map(
                (a) =>
                  "<tr><td>" +
                  escHtml(a.section) +
                  '</td><td class="ed-row-lbl">' +
                  escHtml(a.label) +
                  '</td><td class="align-right nowrap">' +
                  E.formatEur(a.basePrice) +
                  '</td><td class="align-right nowrap">' +
                  E.formatEur(a.partnerNet) +
                  '</td><td class="align-right nowrap">' +
                  E.formatEur(a.cost) +
                  '</td><td class="align-right nowrap internal-margin is-danger">' +
                  E.formatEur(a.marginEur) +
                  " (" +
                  String(a.marginPct).replace(".", ",") +
                  " %)</td></tr>"
              )
              .join("") +
            "</tbody></table></div>";
        }

        resultHtml += "</div>";
      }

      return (
        '<div class="ed-section-note"><strong>Griežta duomenų taisyklė:</strong> AI asistentas negali išgalvoti kainų iš niekur ir negali keisti kodo (<code>index.html</code>, <code>mvp-app.js</code>, <code>mvp-engine.js</code>), 21 % PVM ar formulių. Visi pasiūlymai keliami tik į juodraštį („Sena vs. Nauja“), kur juos patvirtinate arba atšaukiate ranka.</div>' +
        statusBox +
        '<form id="edAiForm" class="ai-form" novalidate>' +
        '<div class="form-field">' +
        '<label class="ctrl-label" for="edAiPrompt">Trumpa lietuviška komanda kainoraščiui</label>' +
        '<textarea id="edAiPrompt" class="ed-input ai-textarea" rows="3" maxlength="1000" placeholder="pvz., Pakelk Indigo PRO skrajučių kainas 5 % arba rask pozicijas žemiau savikainos prie 50 % nuolaidos">' +
        escHtml(ed.aiPrompt) +
        "</textarea>" +
        "</div>" +
        '<div class="ai-chips">' +
        examples
          .map(
            (ex) =>
              '<button type="button" class="ai-chip" data-ai-example="' +
              escHtml(ex) +
              '">' +
              escHtml(ex) +
              "</button>"
          )
          .join("") +
        "</div>" +
        (ed.aiError ? '<div class="cost-alert">' + escHtml(ed.aiError) + "</div>" : "") +
        '<div class="ai-submit-row">' +
        '<button type="submit" class="btn-black" id="edBtnAiRun"' +
        (ed.aiBusy ? " disabled" : "") +
        ">" +
        (ed.aiBusy ? "Analizuojama serveryje..." : "Generuoti AI juodraštį") +
        "</button>" +
        '<span class="block-hint">API raktas saugomas tik Cloudflare Worker serveryje.</span>' +
        "</div>" +
        "</form>" +
        resultHtml
      );
    }

    function renderFeedbackFormBody() {
      const ctx = getCurrentContext() || {};
      const winOptions = [
        "1 · Indigo PRO kainoraštis",
        "2 · sirma.lt",
        "3 · chromaprint.lt · Aukso folija",
        "Kainoraščio redaktorius / Sinchronizavimas",
        "Visi langai / Bendra sąsaja",
      ];
      const typeOptions = [
        "Nauja funkcija / UI pakeitimas",
        "Klaidos pranešimas",
        "Naujas kainynas / gaminys",
        "Teksto / formulės patikslinimas",
      ];

      const built = ed.fbDesc.trim()
        ? S.buildImprovementRequest({
            windowLabel: ed.fbWindow,
            productName: ed.fbProduct,
            requestType: ed.fbType,
            description: ed.fbDesc,
            screenshotNote: ed.fbScreenshot,
            reporter: ed.fbReporter,
            pageUrl: ctx.pageUrl,
          })
        : null;

      const repo = S.getGithubRepo();

      return (
        '<div class="ed-section-note"><strong>Užkulisinis tobulinimų srautas į Antigravity:</strong> kodo, dizaino, naujų mygtukų ar formulių pakeitimai naršyklėje neatliekami. Užpildykite trumpą formą ir nukopijuokite paruoštą užklausą (arba atidarykite GitHub Issue).</div>' +
        '<form id="edFeedbackForm" class="fb-form-grid" novalidate>' +
        '<div class="form-field"><label class="ctrl-label" for="fbWindow">Langas</label>' +
        '<select id="fbWindow" class="ed-input">' +
        winOptions
          .map(
            (w) =>
              '<option value="' +
              escHtml(w) +
              '"' +
              (ed.fbWindow === w ? " selected" : "") +
              ">" +
              escHtml(w) +
              "</option>"
          )
          .join("") +
        "</select></div>" +
        '<div class="form-field"><label class="ctrl-label" for="fbProduct">Gaminys / skiltis</label>' +
        '<input type="text" id="fbProduct" class="ed-input" placeholder="pvz., Skrajutės, Vizitinės, Apatinė juosta" value="' +
        escHtml(ed.fbProduct) +
        '"></div>' +
        '<div class="form-field"><label class="ctrl-label" for="fbType">Pakeitimo tipas</label>' +
        '<select id="fbType" class="ed-input">' +
        typeOptions
          .map(
            (t) =>
              '<option value="' +
              escHtml(t) +
              '"' +
              (ed.fbType === t ? " selected" : "") +
              ">" +
              escHtml(t) +
              "</option>"
          )
          .join("") +
        "</select></div>" +
        '<div class="form-field"><label class="ctrl-label" for="fbReporter">Kas siūlo (neprivaloma)</label>' +
        '<input type="text" id="fbReporter" class="ed-input" placeholder="pvz., Tomas · Vadybininkas" value="' +
        escHtml(ed.fbReporter) +
        '"></div>' +
        '<div class="form-field qa-full"><label class="ctrl-label" for="fbDesc">Ką norite patobulinti arba pataisyti? *</label>' +
        '<textarea id="fbDesc" class="ed-input ai-textarea" rows="3" placeholder="Aprašykite konkrečiai: ką matote dabar ir kaip turėtų veikti">' +
        escHtml(ed.fbDesc) +
        "</textarea></div>" +
        '<div class="form-field qa-full"><label class="ctrl-label" for="fbScreenshot">Ekrano nuotraukos pastaba (neprivaloma)</label>' +
        '<input type="text" id="fbScreenshot" class="ed-input" placeholder="pvz., Matoma telefone (390 px) prie Vizitinių; pridėsiu screenshotą žinutėje" value="' +
        escHtml(ed.fbScreenshot) +
        '"></div>' +
        (ed.fbError ? '<div class="cost-alert qa-full">' + escHtml(ed.fbError) + "</div>" : "") +
        '<div class="fb-actions qa-full">' +
        '<button type="submit" class="btn-black" id="btnCopyFeedback">Kopijuoti užklausą Antigravity</button>' +
        (repo
          ? '<button type="button" class="btn-outline" data-ed-action="open-github-issue">Atidaryti GitHub Issue</button>'
          : "") +
        "</div>" +
        "</form>" +
        (built && built.ok
          ? '<div class="fb-preview-wrap"><div class="ctrl-label">Paruoštas užklausos tekstas</div><pre class="fb-preview">' +
            escHtml(built.text) +
            "</pre></div>"
          : "")
      );
    }

    function renderFeedbackModalView() {
      sheet.innerHTML =
        '<div class="modal-head">' +
        '<div><h2 class="modal-title" id="editorModalTitle">Pasiūlyti tobulinimą</h2>' +
        '<p class="modal-sub">Saugus kodo ir sąsajos pageidavimų perdavimas komandai bei Antigravity.</p></div>' +
        '<button type="button" class="btn-outline btn-sm" data-ed-action="close">Uždaryti</button>' +
        "</div>" +
        '<div class="modal-body">' +
        renderFeedbackFormBody() +
        "</div>";
    }

    function renderEditView() {
      const sync = getSyncState();
      const draft = ed.draftMgr.getDraft();
      const diffs = ed.draftMgr.computeDiff();
      const undoCount = ed.draftMgr.getUndoCount();
      const valErrors = S.validateCatalogPayload(draft);
      ed.validationErrors = valErrors;

      const metaStamp =
        sync.meta && sync.meta.updatedAt
          ? "Atnaujinta: " + S.formatTimestampLt(sync.meta.updatedAt) + " · " + (sync.meta.updatedBy || "—")
          : "Pradinė statinė versija";

      const backupStamp =
        sync.backupMeta && sync.backupMeta.updatedAt
          ? "Backup: " + S.formatTimestampLt(sync.backupMeta.updatedAt)
          : "Backup dar nėra";

      let sectionHtml = "";
      if (ed.activeSection === "indigo") sectionHtml = renderIndigoTable(draft);
      else if (ed.activeSection === "uv3d") sectionHtml = renderUv3dTable(draft);
      else if (ed.activeSection === "sirma") sectionHtml = renderSirmaTable(draft);
      else if (ed.activeSection === "quote_add") sectionHtml = renderQuoteAddForm(draft);
      else if (ed.activeSection === "ai_assistant" && ed.mode === "remote") sectionHtml = renderAiAssistantPanel();
      else sectionHtml = renderFeedbackFormBody();

      const editorTabs = [
        { id: "indigo", label: "Indigo PRO (2025-02-26)" },
        { id: "uv3d", label: "3D UV lakavimas (A3)" },
        { id: "sirma", label: "sirma.lt kainos" },
        { id: "quote_add", label: "+ Pridėti „Tik užklausa“ kainą" },
      ];
      if (ed.mode === "remote") {
        editorTabs.push({ id: "ai_assistant", label: "AI asistentas kainoms" });
      }
      editorTabs.push({ id: "feedback", label: "Pasiūlyti tobulinimą" });

      const diffHtml =
        diffs.length > 0
          ? '<div class="ed-diff-panel">' +
            '<div class="ed-diff-head"><strong>Juodraščio pakeitimai — Sena vs. Nauja (' +
            diffs.length +
            ")</strong></div>" +
            '<div class="ed-diff-list">' +
            diffs
              .map((d, idx) => {
                const oldStr = d.oldVal == null ? "Tik užklausa" : E.formatEur(d.oldVal);
                const newStr = d.newVal == null ? "—" : E.formatEur(d.newVal);
                let pctHtml = "";
                if (d.oldVal != null && d.oldVal > 0 && d.newVal != null) {
                  const pct = E.round1(((d.newVal - d.oldVal) / d.oldVal) * 100);
                  pctHtml = ' <span class="ed-pct">(' + (pct >= 0 ? "+" : "") + String(pct).replace(".", ",") + " %)</span>";
                }
                return (
                  '<div class="ed-diff-row">' +
                  '<span class="ed-diff-lbl">' +
                  escHtml(d.label) +
                  "</span>" +
                  '<span class="ed-diff-vals">' +
                  '<span class="ed-old-strike">' +
                  escHtml(oldStr) +
                  "</span> → <strong>" +
                  escHtml(newStr) +
                  "</strong>" +
                  pctHtml +
                  "</span>" +
                  (d.kind !== "sirma_added"
                    ? '<button type="button" class="mini-btn" data-ed-revert-idx="' + idx + '">Atšaukti</button>'
                    : '<span class="prod-tag">Nauja</span>') +
                  "</div>"
                );
              })
              .join("") +
            "</div></div>"
          : "";

      sheet.innerHTML =
        '<div class="modal-head">' +
        '<div><h2 class="modal-title" id="editorModalTitle">Kainoraščio redaktorius' +
        (ed.mode === "local" ? " (vietinis juodraštis)" : " (bendras serveris)") +
        "</h2>" +
        '<p class="modal-sub">' +
        escHtml(metaStamp) +
        " · " +
        escHtml(backupStamp) +
        "</p></div>" +
        '<div class="modal-head-actions">' +
        '<button type="button" class="btn-outline btn-sm" data-ed-action="download-json">Atsisiųsti JSON kopiją</button>' +
        '<button type="button" class="btn-outline btn-sm" data-ed-action="restore-backup"' +
        (!sync.backupMeta || ed.busy ? " disabled" : "") +
        ' title="' +
        escHtml(backupStamp) +
        '">Grąžinti ankstesnę versiją</button>' +
        '<button type="button" class="btn-outline btn-sm" data-ed-action="close">Uždaryti</button>' +
        "</div></div>" +
        '<div class="ed-tabs" role="tablist">' +
        editorTabs
          .map(
            (t) =>
              '<button type="button" class="filter-btn' +
              (ed.activeSection === t.id ? " is-active" : "") +
              '" data-ed-section="' +
              t.id +
              '">' +
              escHtml(t.label) +
              "</button>"
          )
          .join("") +
        "</div>" +
        '<div class="modal-body">' +
        (ed.statusMsg ? '<div class="info-note ed-status-ok">' + escHtml(ed.statusMsg) + "</div>" : "") +
        (valErrors.length
          ? '<div class="cost-alert">Validacijos klaida: ' + escHtml(valErrors[0]) + "</div>"
          : "") +
        sectionHtml +
        diffHtml +
        "</div>" +
        '<div class="modal-foot">' +
        '<div class="modal-foot-left">' +
        '<button type="button" class="btn-outline" data-ed-action="undo-last"' +
        (undoCount === 0 ? " disabled" : "") +
        ">Atšaukti pakeitimą (" +
        undoCount +
        ")</button>" +
        '<button type="button" class="btn-outline" data-ed-action="reset-draft"' +
        (diffs.length === 0 ? " disabled" : "") +
        ">Atšaukti visus</button>" +
        "</div>" +
        '<div class="modal-foot-right">' +
        '<input type="text" id="edInlineNameInput" class="ed-name-inline" placeholder="Kas atnaujina (neprivaloma)" value="' +
        escHtml(ed.editorName) +
        '" aria-label="Kas atnaujina">' +
        '<button type="button" class="btn-black" data-ed-action="publish"' +
        (diffs.length === 0 || valErrors.length > 0 || ed.busy ? " disabled" : "") +
        ">" +
        (ed.busy
          ? "Saugoma..."
          : ed.mode === "remote"
          ? "Publikuoti visai komandai (" + diffs.length + ")"
          : "Išsaugoti vietinėje kopijoje (" + diffs.length + ")") +
        "</button>" +
        "</div></div>";
    }

    function render() {
      if (!ed.isOpen) return;
      if (ed.step === "feedback") renderFeedbackModalView();
      else renderEditView();
    }

    async function copyTextSafe(text, toastMsg) {
      try {
        await navigator.clipboard.writeText(text);
        onNotify(toastMsg);
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        onNotify(toastMsg);
      }
    }

    function readFeedbackFieldsFromDom() {
      const wEl = document.getElementById("fbWindow");
      const pEl = document.getElementById("fbProduct");
      const tEl = document.getElementById("fbType");
      const rEl = document.getElementById("fbReporter");
      const dEl = document.getElementById("fbDesc");
      const sEl = document.getElementById("fbScreenshot");
      if (wEl) ed.fbWindow = wEl.value;
      if (pEl) ed.fbProduct = pEl.value;
      if (tEl) ed.fbType = tEl.value;
      if (rEl) ed.fbReporter = rEl.value;
      if (dEl) ed.fbDesc = dEl.value;
      if (sEl) ed.fbScreenshot = sEl.value;
    }

    // Event delegation on modal
    modal.addEventListener("click", async (e) => {
      if (e.target === modal) {
        close();
        return;
      }

      const aiExBtn = e.target.closest("[data-ai-example]");
      if (aiExBtn) {
        ed.aiPrompt = aiExBtn.dataset.aiExample || "";
        ed.aiError = "";
        render();
        const ta = document.getElementById("edAiPrompt");
        if (ta) ta.focus();
        return;
      }

      const secBtn = e.target.closest("[data-ed-section]");
      if (secBtn) {
        ed.activeSection = secBtn.dataset.edSection;
        ed.statusMsg = "";
        render();
        return;
      }

      const revBtn = e.target.closest("[data-ed-revert-idx]");
      if (revBtn && ed.draftMgr) {
        const idx = Number(revBtn.dataset.edRevertIdx);
        const diffs = ed.draftMgr.computeDiff();
        if (diffs[idx]) {
          ed.draftMgr.revertSingleDiff(diffs[idx]);
          ed.statusMsg = "Atšauktas pakeitimas: " + diffs[idx].label;
          render();
        }
        return;
      }

      const actBtn = e.target.closest("[data-ed-action]");
      if (!actBtn || actBtn.disabled) return;
      const action = actBtn.dataset.edAction;

      if (action === "close") {
        close();
        return;
      }

      if (action === "open-local") {
        const nameInput = document.getElementById("edNameInput");
        if (nameInput) ed.editorName = nameInput.value.trim();
        startEditorSession("local");
        return;
      }

      if (action === "apply-ai-draft" && ed.draftMgr && ed.aiResult && ed.aiResult.changes) {
        const applyRes = ed.draftMgr.applyAiDraftChanges(ed.aiResult.changes, ed.aiResult.summary);
        if (!applyRes.ok) {
          ed.aiError = applyRes.error;
          render();
          return;
        }
        ed.statusMsg =
          "AI juodraštis perkeltas į „Sena vs. Nauja“ (" +
          applyRes.appliedCount +
          " pozic.). Peržiūrėkite ir spauskite „Publikuoti visai komandai“ arba „Atšaukti pakeitimą“.";
        ed.aiResult = null;
        ed.aiError = "";
        onNotify("AI pakeitimai perkelti į juodraštį");
        render();
        return;
      }

      if (action === "clear-ai-result") {
        ed.aiResult = null;
        ed.aiError = "";
        render();
        return;
      }

      if (action === "open-github-issue") {
        readFeedbackFieldsFromDom();
        const ctx = getCurrentContext() || {};
        const built = S.buildImprovementRequest({
          windowLabel: ed.fbWindow,
          productName: ed.fbProduct,
          requestType: ed.fbType,
          description: ed.fbDesc,
          screenshotNote: ed.fbScreenshot,
          reporter: ed.fbReporter,
          pageUrl: ctx.pageUrl,
        });
        if (!built.ok) {
          ed.fbError = built.error;
          render();
          return;
        }
        ed.fbError = "";
        if (built.githubIssueUrl) {
          window.open(built.githubIssueUrl, "_blank", "noopener,noreferrer");
          onNotify("Atidaromas paruoštas GitHub Issue");
        }
        render();
        return;
      }

      if (action === "undo-last" && ed.draftMgr) {
        const res = ed.draftMgr.undoLast();
        if (res.undone) {
          ed.statusMsg = "Atšauktas pakeitimas: " + res.description;
          render();
        }
        return;
      }

      if (action === "reset-draft" && ed.draftMgr) {
        ed.draftMgr.resetAll();
        ed.statusMsg = "Visi juodraščio pakeitimai atšaukti.";
        render();
        return;
      }

      if (action === "download-json" && ed.draftMgr) {
        const sync = getSyncState();
        S.downloadCatalogBackupJson(ed.draftMgr.getDraft(), sync.meta);
        onNotify("JSON atsarginė kopija atsisiųsta");
        return;
      }

      if (action === "publish" && ed.draftMgr) {
        const draft = ed.draftMgr.getDraft();
        const diffs = ed.draftMgr.computeDiff();
        if (!diffs.length) return;
        const nameEl = document.getElementById("edInlineNameInput");
        if (nameEl) {
          ed.editorName = nameEl.value.trim();
          saveEditorName(ed.editorName);
        }
        ed.busy = true;
        render();
        const res = await S.saveCatalog(draft, "", ed.editorName || "Indigo PRO komanda", {
          apiBase: ed.apiUrl,
          localOnly: ed.mode === "local",
          note: "Atnaujinta pozicijų: " + diffs.length,
        });
        ed.busy = false;
        if (res.ok) {
          onCatalogPublished(draft, res.meta, res.backupMeta, res.mode);
          ed.draftMgr = S.createDraftManager(draft);
          ed.statusMsg =
            res.mode === "remote"
              ? "Pakeitimai publikuoti visai komandai (versija v" + res.meta.version + "). Ankstesnė versija išsaugota atsarginėje kopijoje."
              : "Pakeitimai išsaugoti vietinėje naršyklės kopijoje (versija v" + res.meta.version + ").";
          onNotify(res.mode === "remote" ? "Kainoraštis publikuotas komandai" : "Išsaugota vietinėje kopijoje");
        } else {
          ed.validationErrors = [res.error || "Nepavyko išsaugoti."];
        }
        render();
        return;
      }

      if (action === "restore-backup") {
        const sync = getSyncState();
        const bDate = sync.backupMeta ? S.formatTimestampLt(sync.backupMeta.updatedAt) : "";
        const okConfirm = window.confirm(
          "Ar tikrai norite grąžinti ankstesnę kainoraščio versiją" +
            (bDate ? " (" + bDate + ")" : "") +
            "? Pakeitimas įsigalios iškart."
        );
        if (!okConfirm) return;
        ed.busy = true;
        render();
        const res = await S.restoreCatalog("", ed.editorName || "Indigo PRO komanda", {
          apiBase: ed.apiUrl,
          localOnly: ed.mode === "local",
        });
        ed.busy = false;
        if (res.ok && res.catalog) {
          onCatalogPublished(res.catalog, res.meta, res.backupMeta, res.mode);
          ed.draftMgr = S.createDraftManager(res.catalog);
          ed.statusMsg = "Ankstesnė versija sėkmingai atkurta (" + S.formatTimestampLt(res.meta.updatedAt) + ").";
          onNotify("Atkurta ankstesnė kainoraščio versija");
        } else {
          ed.validationErrors = [res.error || "Nepavyko atkurti ankstesnės versijos."];
        }
        render();
      }
    });

    modal.addEventListener("input", (e) => {
      const target = e.target;
      if (target.id === "edInlineNameInput") {
        ed.editorName = target.value.trim();
        saveEditorName(ed.editorName);
      } else if (target.id === "edAiPrompt") {
        ed.aiPrompt = target.value;
      } else if (
        target.id === "fbProduct" ||
        target.id === "fbReporter" ||
        target.id === "fbDesc" ||
        target.id === "fbScreenshot"
      ) {
        readFeedbackFieldsFromDom();
      }
    });

    modal.addEventListener("change", (e) => {
      const target = e.target;
      if (target.id === "fbWindow" || target.id === "fbType") {
        readFeedbackFieldsFromDom();
        return;
      }
      if (target.id === "edSirmaProdSel") {
        ed.sirmaProdId = target.value;
        ed.sirmaVariantId = "";
        render();
        return;
      }
      if (target.id === "edSirmaVarSel") {
        ed.sirmaVariantId = target.value;
        render();
        return;
      }
      if (target.id === "qaProd") {
        ed.quoteProdId = target.value;
        return;
      }

      const type = target.dataset.edType;
      if (!type || !ed.draftMgr) return;
      const raw = target.value.trim();
      const num = raw === "" ? NaN : Number(raw.replace(",", "."));
      if (!Number.isFinite(num) || num < 0) {
        target.classList.add("is-invalid");
        ed.validationErrors = ["Kaina privalo būti neneigiamas skaičius (≥ 0 €)."];
        render();
        return;
      }
      const rounded = E.round2(num);
      ed.statusMsg = "";

      if (type === "indigo_flyer") {
        ed.draftMgr.setIndigoFlyerPrice(target.dataset.vid, Number(target.dataset.qi), rounded);
      } else if (type === "indigo_card") {
        ed.draftMgr.setIndigoCardPrice(target.dataset.grp, target.dataset.key, Number(target.dataset.qi), rounded);
      } else if (type === "indigo_lh") {
        ed.draftMgr.setIndigoLetterheadPrice(Number(target.dataset.qi), rounded);
      } else if (type === "uv3d") {
        ed.draftMgr.setUv3dPrice(target.dataset.tid, Number(target.dataset.qi), rounded);
      } else if (type === "sirma_price") {
        ed.draftMgr.setSirmaPrice(
          target.dataset.pid,
          target.dataset.vid,
          Number(target.dataset.ei),
          rounded,
          todayIso()
        );
      }
      render();
    });

    modal.addEventListener("submit", async (e) => {
      if (e.target.id === "edAuthForm") {
        e.preventDefault();
        const nameEl = document.getElementById("edNameInput");
        const urlEl = document.getElementById("edApiUrlInput");
        const passEl = document.getElementById("edPassInput");
        ed.editorName = nameEl ? nameEl.value.trim() : "";
        ed.apiUrl = urlEl ? S.setApiBase(urlEl.value) : "";
        ed.password = passEl ? passEl.value : "";
        ed.authError = "";

        if (!ed.apiUrl) {
          ed.authError =
            "Įveskite Cloudflare Worker adresą arba spauskite „Atidaryti vietinio juodraščio / JSON režimą“.";
          render();
          return;
        }
        if (!ed.password) {
          ed.authError = "Įveskite administratoriaus slaptažodį.";
          render();
          return;
        }

        ed.busy = true;
        render();
        const res = await S.verifyAdminPassword(ed.password, { apiBase: ed.apiUrl });
        ed.busy = false;
        if (res.ok) {
          startEditorSession("remote", res);
        } else {
          ed.authError = res.error || "Nepavyko prisijungti.";
          render();
        }
        return;
      }

      if (e.target.id === "edAiForm" && ed.draftMgr && ed.mode === "remote") {
        e.preventDefault();
        const promptEl = document.getElementById("edAiPrompt");
        ed.aiPrompt = promptEl ? promptEl.value.trim() : "";
        ed.aiError = "";
        if (!ed.aiPrompt) {
          ed.aiError = "Įveskite trumpą komandą AI asistentui.";
          render();
          return;
        }
        ed.aiBusy = true;
        render();
        const ctx = getCurrentContext() || {};
        const res = await S.requestAiDraft(ed.aiPrompt, ed.draftMgr.getDraft(), ed.password, {
          apiBase: ed.apiUrl,
          partnerDiscountPct: ctx.partnerDiscountPct != null ? ctx.partnerDiscountPct : 50,
          costPct: ctx.costPct != null ? ctx.costPct : 60,
        });
        ed.aiBusy = false;
        if (!res.ok) {
          if (res.unconfigured) ed.aiConfigured = false;
          ed.aiError = res.error || "Nepavyko sugeneruoti AI juodraščio.";
          ed.aiResult = null;
        } else {
          ed.aiConfigured = true;
          ed.aiError = "";
          ed.aiResult = res;
        }
        render();
        return;
      }

      if (e.target.id === "edFeedbackForm") {
        e.preventDefault();
        readFeedbackFieldsFromDom();
        const ctx = getCurrentContext() || {};
        const built = S.buildImprovementRequest({
          windowLabel: ed.fbWindow,
          productName: ed.fbProduct,
          requestType: ed.fbType,
          description: ed.fbDesc,
          screenshotNote: ed.fbScreenshot,
          reporter: ed.fbReporter,
          pageUrl: ctx.pageUrl,
        });
        if (!built.ok) {
          ed.fbError = built.error;
          render();
          return;
        }
        ed.fbError = "";
        await copyTextSafe(built.text, "Tobulinimo užklausa nukopijuota Antigravity");
        render();
        return;
      }

      if (e.target.id === "edQuoteAddForm" && ed.draftMgr) {
        e.preventDefault();
        const res = ed.draftMgr.addQuoteOnlyPrice(document.getElementById("qaProd").value, {
          format: document.getElementById("qaFormat").value,
          paper: document.getElementById("qaPaper").value,
          color: document.getElementById("qaColor").value,
          qty: document.getElementById("qaQty").value,
          priceNet: document.getElementById("qaPrice").value,
          checkedAt: document.getElementById("qaDate").value,
          source: document.getElementById("qaSource").value,
        });
        if (!res.ok) {
          ed.quoteFormErr = res.error;
          render();
          return;
        }
        ed.quoteFormErr = "";
        ed.statusMsg = "Nauja kaina pridėta į juodraštį. Peržiūrėkite „Sena vs. Nauja“ ir publikuokite.";
        render();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ed.isOpen) close();
    });

    return { open, openFeedback, close };
  }

  root.IndigoEditor = { createCatalogEditor };
})(typeof window !== "undefined" ? window : globalThis);
