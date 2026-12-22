/**
 * Indigo PRO Shared Price Catalog & AI Draft API — Cloudflare Worker + KV
 *
 * Endpoints:
 *   GET  /api/catalog          — Public read of live shared catalog + version/backup metadata
 *   POST /api/auth/verify      — Verify admin password before opening editor (+ AI config status)
 *   PUT  /api/catalog          — Admin-authenticated update (validates, saves previous live to backup)
 *   POST /api/catalog/restore  — Admin-authenticated one-click restore of previous backup version
 *   POST /api/assistant/draft  — Admin-authenticated data-only AI assistant returning draft changes
 */

const KEY_LIVE = "catalog:live";
const KEY_BACKUP = "catalog:backup";
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB guard
const MAX_AI_PROMPT_CHARS = 1000;

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function round1(n) {
  return Math.round((Number(n) + Number.EPSILON) * 10) / 10;
}

function buildCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowedRaw = String(env.ALLOWED_ORIGINS || "*").trim();
  let allowOrigin = "*";

  if (allowedRaw !== "*") {
    const allowedList = allowedRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (origin && allowedList.includes(origin)) {
      allowOrigin = origin;
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
    }
  } else if (origin) {
    allowOrigin = origin;
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Password, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders,
    },
  });
}

async function sha256Bytes(text) {
  const data = new TextEncoder().encode(String(text || ""));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

async function timingSafePasswordMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = await sha256Bytes(provided);
  const b = await sha256Bytes(expected);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function extractPassword(request) {
  const direct = request.headers.get("X-Admin-Password");
  if (direct) return direct;
  const auth = request.headers.get("Authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

async function requireAdmin(request, env, corsHeaders) {
  // Slaptažodžio patikra išjungta pagal komandos pasirinkimą.
  // Norint vėl įjungti, nustatykite REQUIRE_PASSWORD = "true" ir secret ADMIN_PASSWORD.
  if (String(env.REQUIRE_PASSWORD || "").toLowerCase() !== "true") {
    return null;
  }
  if (!env.ADMIN_PASSWORD) {
    return jsonResponse(
      {
        ok: false,
        error: "Serverio slaptažodis (ADMIN_PASSWORD) nesukonfigūruotas. Žr. SETUP_CLOUDFLARE.md.",
      },
      503,
      corsHeaders
    );
  }
  const provided = extractPassword(request);
  const valid = await timingSafePasswordMatch(provided, env.ADMIN_PASSWORD);
  if (!valid) {
    return jsonResponse(
      { ok: false, error: "Neteisingas administratoriaus slaptažodis." },
      401,
      corsHeaders
    );
  }
  return null;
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
    return ["Neteisingas katalogo JSON formatas."];
  }

  if (catalog.standartineSpauda) {
    const prods = catalog.standartineSpauda.products || {};
    if (prods.flyers) {
      if (!Array.isArray(prods.flyers.volumes) || !prods.flyers.volumes.every(isValidQty)) {
        errors.push("Skrajutės: neteisingi tiražai.");
      }
      for (const v of prods.flyers.variants || []) {
        if (!Array.isArray(v.prices) || v.prices.length !== prods.flyers.volumes.length) {
          errors.push("Skrajutės (" + v.id + "): kainų skaičius neatitinka tiražų.");
        } else if (!v.prices.every(isValidPrice)) {
          errors.push("Skrajutės (" + v.id + "): rasta neigiama arba neteisinga kaina.");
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
          errors.push("Vizitinės kortelės (" + side + "): neteisinga kaina.");
        }
      }
      if (bc.addons) {
        for (const grp of ["lamination", "uv3d"]) {
          for (const key of Object.keys(bc.addons[grp] || {})) {
            if (!bc.addons[grp][key].prices.every(isValidPrice)) {
              errors.push("Vizitinės priedas (" + key + "): neteisinga kaina.");
            }
          }
        }
        if (bc.addons.rounding && !bc.addons.rounding.prices.every(isValidPrice)) {
          errors.push("Vizitinės (kampų apvalinimas): neteisinga kaina.");
        }
      }
    }
    if (prods.letterheads) {
      const lh = prods.letterheads;
      if (!Array.isArray(lh.volumes) || !lh.volumes.every(isValidQty)) {
        errors.push("Firminiai blankai: neteisingi tiražai.");
      }
      if (!Array.isArray(lh.prices) || !lh.prices.every(isValidPrice)) {
        errors.push("Firminiai blankai: neteisinga kaina.");
      }
    }
  }

  if (catalog.uv3dLakavimas) {
    const uv = catalog.uv3dLakavimas;
    if (!Array.isArray(uv.volumes) || !uv.volumes.every(isValidQty)) {
      errors.push("3D UV lakavimas: neteisingi lapų kiekiai.");
    }
    for (const th of uv.thicknesses || []) {
      if (!Array.isArray(th.prices) || th.prices.length !== uv.volumes.length || !th.prices.every(isValidPrice)) {
        errors.push("3D UV lakavimas (" + th.id + "): neteisingos kainos.");
      }
    }
  }

  if (catalog.sirmaKainos) {
    const list = catalog.sirmaKainos.products;
    if (!Array.isArray(list)) {
      errors.push("sirma-kainos: trūksta produktų masyvo.");
    } else {
      for (const prod of list) {
        if (!prod.hasPublicPrices) continue;
        for (const v of prod.variants || []) {
          for (const e of v.entries || []) {
            if (!isValidQty(e.qty)) {
              errors.push(prod.name + ": tuščias arba neteisingas tiražas.");
            }
            if (!isValidPrice(e.priceNet)) {
              errors.push(prod.name + " (" + e.qty + "): neigiama arba neteisinga kaina.");
            }
            if (!e.checkedAt || !(e.url || e.source)) {
              errors.push(prod.name + ": trūksta datos arba šaltinio.");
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

// ==================== AI PRICE DRAFT ASSISTANT (DATA-ONLY, SERVER-SIDE KEY) ====================

function getAiProviderConfig(env) {
  if (env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      apiKey: env.GEMINI_API_KEY,
      model: env.AI_MODEL || "gemini-2.5-flash",
    };
  }
  if (env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: env.OPENAI_API_KEY,
      model: env.AI_MODEL || "gpt-4o-mini",
    };
  }
  if (env.AI_API_KEY) {
    const prov = String(env.AI_PROVIDER || "").toLowerCase();
    const detected = prov === "openai" || prov === "gemini"
      ? prov
      : String(env.AI_API_KEY).startsWith("AIza")
      ? "gemini"
      : "openai";
    return {
      provider: detected,
      apiKey: env.AI_API_KEY,
      model: env.AI_MODEL || (detected === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini"),
    };
  }
  return null;
}

function detectDisallowedAiIntent(prompt) {
  const lower = String(prompt || "").toLowerCase();
  const codePatterns = [
    "index.html",
    "mvp-app.js",
    "mvp-engine.js",
    "catalog-editor",
    "catalog-sync",
    "mvp.css",
    "perrašyk kod",
    "pakeisk kod",
    "redaguok kod",
    "keisk html",
    "keisk js",
    "keisk css",
    "keisk dizain",
    "pakeisk dizain",
    "pakeisk formul",
    "keisk formul",
    "pakeisk pvm",
    "keisk pvm",
    "pridėk mygtuk",
    "naują langą",
  ];
  if (codePatterns.some((p) => lower.includes(p))) {
    return "AI asistentas gali keisti tik kainoraščio duomenis (per juodraštį). Kodo, HTML/JS, formulių, PVM ar dizaino pakeitimams naudokite skiltį „Pasiūlyti tobulinimą“.";
  }

  const inventPatterns = [
    "sugalvok kain",
    "išgalvok kain",
    "spėk kain",
    "iš akies",
    "sugeneruok naujas kainas",
  ];
  if (inventPatterns.some((p) => lower.includes(p))) {
    return "AI asistentas negali išgalvoti kainų iš niekur. Nurodykite konkretų % pokytį esamoms kainoms arba tikslią patikrintą kainą EUR be PVM.";
  }

  return null;
}

function buildCompactCatalogIndex(catalog) {
  const std = (catalog && catalog.standartineSpauda && catalog.standartineSpauda.products) || {};
  const uv = (catalog && catalog.uv3dLakavimas) || {};
  const sirmaProds = ((catalog && catalog.sirmaKainos && catalog.sirmaKainos.products) || [])
    .filter((p) => p.hasPublicPrices)
    .map((p) => ({
      id: p.id,
      name: p.name,
      variants: (p.variants || []).slice(0, 12).map((v) => ({
        id: v.id,
        format: v.format,
        color: v.color,
        qtys: (v.entries || []).map((e) => e.qty),
      })),
    }));

  return {
    indigo_flyers: std.flyers
      ? {
          volumes: std.flyers.volumes,
          variants: (std.flyers.variants || []).map((v) => ({ id: v.id, label: v.label, format: v.format, color: v.color })),
        }
      : null,
    indigo_cards: std.business_cards
      ? {
          volumes: std.business_cards.volumes,
          baseKeys: Object.keys(std.business_cards.base_prices || {}),
          laminationKeys: Object.keys((std.business_cards.addons && std.business_cards.addons.lamination) || {}),
          uv3dKeys: Object.keys((std.business_cards.addons && std.business_cards.addons.uv3d) || {}),
          hasRounding: Boolean(std.business_cards.addons && std.business_cards.addons.rounding),
        }
      : null,
    indigo_letterheads: std.letterheads ? { volumes: std.letterheads.volumes } : null,
    uv3d_a3: uv.thicknesses
      ? {
          volumes: uv.volumes,
          thicknesses: uv.thicknesses.map((t) => ({ id: t.id, short: t.short, label: t.label })),
        }
      : null,
    sirma_products: sirmaProds,
  };
}

async function callUpstreamAiModel(aiCfg, systemPrompt, userPrompt) {
  if (aiCfg.provider === "gemini") {
    const endpoint =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(aiCfg.model) +
      ":generateContent?key=" +
      encodeURIComponent(aiCfg.apiKey);

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!resp.ok) {
      throw new Error("Gemini API klaida (HTTP " + resp.status + ").");
    }
    const data = await resp.json();
    const text =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;
    if (!text) throw new Error("AI modelis grąžino tuščią atsakymą.");
    return JSON.parse(text);
  }

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + aiCfg.apiKey,
    },
    body: JSON.stringify({
      model: aiCfg.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  if (!resp.ok) {
    throw new Error("OpenAI API klaida (HTTP " + resp.status + ").");
  }
  const data = await resp.json();
  const text =
    data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw new Error("AI modelis grąžino tuščią atsakymą.");
  return JSON.parse(text);
}

function compileAndValidateAiOperations(catalog, aiPlan, defaults) {
  const changes = [];
  const warnings = [];
  const auditFindings = [];
  const ops = Array.isArray(aiPlan && aiPlan.operations) ? aiPlan.operations : [];

  const std = (catalog && catalog.standartineSpauda && catalog.standartineSpauda.products) || {};
  const uv = (catalog && catalog.uv3dLakavimas) || {};
  const sirmaProds = (catalog && catalog.sirmaKainos && catalog.sirmaKainos.products) || [];

  function pushChange(change) {
    if (!isValidPrice(change.newVal)) {
      warnings.push("Atmesta neteisinga / neigiama kaina: " + (change.label || change.kind));
      return;
    }
    const rounded = round2(change.newVal);
    if (rounded === change.oldVal) return;
    changes.push({ ...change, newVal: rounded });
  }

  for (const op of ops) {
    if (!op || typeof op !== "object") continue;

    if (op.op === "percent_adjust") {
      const pct = Number(op.pct);
      if (!Number.isFinite(pct) || pct <= -100 || pct > 500 || pct === 0) {
        warnings.push("Neteisingas procentinis pokytis (" + op.pct + " %) — praleista.");
        continue;
      }
      const factor = 1 + pct / 100;
      const reason = op.reason || ((pct >= 0 ? "+" : "") + pct + " %");

      if (op.scope === "indigo_flyers" && std.flyers) {
        for (const v of std.flyers.variants || []) {
          if (op.variantId && v.id !== op.variantId) continue;
          if (op.format && String(v.format).toUpperCase() !== String(op.format).toUpperCase()) continue;
          for (let qi = 0; qi < v.prices.length; qi++) {
            const qty = std.flyers.volumes[qi];
            if (op.qty && qty !== Number(op.qty)) continue;
            pushChange({
              kind: "indigo_flyer",
              section: "Indigo PRO (2025-02-26)",
              label: "Skrajutės · " + v.label + " · " + qty + " vnt.",
              variantId: v.id,
              qtyIdx: qi,
              oldVal: v.prices[qi],
              newVal: v.prices[qi] * factor,
              reason,
            });
          }
        }
      } else if (op.scope === "indigo_cards" && std.business_cards) {
        const bc = std.business_cards;
        const wantGroup = op.group || "all";
        if (wantGroup === "all" || wantGroup === "base") {
          for (const side of Object.keys(bc.base_prices || {})) {
            if (op.key && op.key !== side) continue;
            for (let qi = 0; qi < bc.volumes.length; qi++) {
              if (op.qty && bc.volumes[qi] !== Number(op.qty)) continue;
              pushChange({
                kind: "indigo_card",
                section: "Indigo PRO (2025-02-26)",
                label: "Vizitinės " + side + " · " + bc.volumes[qi] + " vnt.",
                group: "base",
                key: side,
                qtyIdx: qi,
                oldVal: bc.base_prices[side][qi],
                newVal: bc.base_prices[side][qi] * factor,
                reason,
              });
            }
          }
        }
        for (const grp of ["lamination", "uv3d"]) {
          if (wantGroup !== "all" && wantGroup !== grp) continue;
          for (const key of Object.keys((bc.addons && bc.addons[grp]) || {})) {
            if (op.key && op.key !== key) continue;
            const item = bc.addons[grp][key];
            for (let qi = 0; qi < bc.volumes.length; qi++) {
              if (op.qty && bc.volumes[qi] !== Number(op.qty)) continue;
              pushChange({
                kind: "indigo_card",
                section: "Indigo PRO (2025-02-26)",
                label: "Vizitinės · " + item.label + " · " + bc.volumes[qi] + " vnt.",
                group: grp,
                key,
                qtyIdx: qi,
                oldVal: item.prices[qi],
                newVal: item.prices[qi] * factor,
                reason,
              });
            }
          }
        }
        if ((wantGroup === "all" || wantGroup === "rounding") && bc.addons && bc.addons.rounding) {
          for (let qi = 0; qi < bc.volumes.length; qi++) {
            if (op.qty && bc.volumes[qi] !== Number(op.qty)) continue;
            pushChange({
              kind: "indigo_card",
              section: "Indigo PRO (2025-02-26)",
              label: "Vizitinės · Kampų apvalinimas · " + bc.volumes[qi] + " vnt.",
              group: "rounding",
              key: "rounding",
              qtyIdx: qi,
              oldVal: bc.addons.rounding.prices[qi],
              newVal: bc.addons.rounding.prices[qi] * factor,
              reason,
            });
          }
        }
      } else if (op.scope === "indigo_letterheads" && std.letterheads) {
        const lh = std.letterheads;
        for (let qi = 0; qi < lh.prices.length; qi++) {
          if (op.qty && lh.volumes[qi] !== Number(op.qty)) continue;
          pushChange({
            kind: "indigo_lh",
            section: "Indigo PRO (2025-02-26)",
            label: "Firminiai blankai A4 · " + lh.volumes[qi] + " vnt.",
            qtyIdx: qi,
            oldVal: lh.prices[qi],
            newVal: lh.prices[qi] * factor,
            reason,
          });
        }
      } else if (op.scope === "uv3d_a3" && uv.thicknesses) {
        for (const th of uv.thicknesses) {
          if (op.thicknessId && th.id !== op.thicknessId) continue;
          for (let qi = 0; qi < th.prices.length; qi++) {
            if (op.qty && uv.volumes[qi] !== Number(op.qty)) continue;
            pushChange({
              kind: "uv3d",
              section: "3D UV A3",
              label: "3D UV A3 " + th.short + " · " + uv.volumes[qi] + " lapų",
              thicknessId: th.id,
              qtyIdx: qi,
              oldVal: th.prices[qi],
              newVal: th.prices[qi] * factor,
              reason,
            });
          }
        }
      } else if (op.scope === "sirma_product" && op.productId) {
        const prod = sirmaProds.find((p) => p.id === op.productId && p.hasPublicPrices);
        if (!prod) {
          warnings.push("sirma.lt gaminys „" + op.productId + "“ neturi viešų kainų arba nerastas.");
          continue;
        }
        for (const v of prod.variants || []) {
          if (op.variantId && v.id !== op.variantId) continue;
          for (let ei = 0; ei < (v.entries || []).length; ei++) {
            const e = v.entries[ei];
            if (op.qty && Number(e.qty) !== Number(op.qty)) continue;
            pushChange({
              kind: "sirma_price",
              section: "sirma.lt",
              label: prod.name + " · " + (e.dimsCm || e.format) + " (" + v.color + ") · " + e.qty + " " + (e.unit || "vnt."),
              productId: prod.id,
              variantId: v.id,
              entryIdx: ei,
              oldVal: e.priceNet,
              newVal: e.priceNet * factor,
              reason,
            });
          }
        }
      }
    } else if (op.op === "set_price") {
      const newPrice = Number(op.newPrice);
      if (!isValidPrice(newPrice)) {
        warnings.push("Atmesta neigiama ar neteisinga kaina (" + op.newPrice + ").");
        continue;
      }
      const reason = op.reason || "Tikslus atnaujinimas";

      if (op.targetKind === "indigo_flyer" && std.flyers) {
        const v = (std.flyers.variants || []).find((x) => x.id === op.variantId);
        const qi = op.qtyIdx != null ? Number(op.qtyIdx) : std.flyers.volumes.indexOf(Number(op.qty));
        if (v && qi >= 0 && qi < v.prices.length) {
          pushChange({
            kind: "indigo_flyer",
            section: "Indigo PRO (2025-02-26)",
            label: "Skrajutės · " + v.label + " · " + std.flyers.volumes[qi] + " vnt.",
            variantId: v.id,
            qtyIdx: qi,
            oldVal: v.prices[qi],
            newVal: newPrice,
            reason,
          });
        } else {
          warnings.push("Skrajučių pozicija nerasta (" + op.variantId + " / " + op.qty + ").");
        }
      } else if (op.targetKind === "indigo_card" && std.business_cards) {
        const bc = std.business_cards;
        const qi = op.qtyIdx != null ? Number(op.qtyIdx) : bc.volumes.indexOf(Number(op.qty));
        let arr = null;
        let lbl = "";
        if (op.group === "base") {
          arr = bc.base_prices[op.key];
          lbl = "Vizitinės " + op.key;
        } else if (op.group === "lamination" || op.group === "uv3d") {
          arr = bc.addons[op.group] && bc.addons[op.group][op.key] && bc.addons[op.group][op.key].prices;
          lbl = "Vizitinės · " + (bc.addons[op.group][op.key] ? bc.addons[op.group][op.key].label : op.key);
        } else if (op.group === "rounding") {
          arr = bc.addons.rounding && bc.addons.rounding.prices;
          lbl = "Vizitinės · Kampų apvalinimas";
        }
        if (arr && qi >= 0 && qi < arr.length) {
          pushChange({
            kind: "indigo_card",
            section: "Indigo PRO (2025-02-26)",
            label: lbl + " · " + bc.volumes[qi] + " vnt.",
            group: op.group,
            key: op.key || "rounding",
            qtyIdx: qi,
            oldVal: arr[qi],
            newVal: newPrice,
            reason,
          });
        } else {
          warnings.push("Vizitinių pozicija nerasta.");
        }
      } else if (op.targetKind === "indigo_lh" && std.letterheads) {
        const lh = std.letterheads;
        const qi = op.qtyIdx != null ? Number(op.qtyIdx) : lh.volumes.indexOf(Number(op.qty));
        if (qi >= 0 && qi < lh.prices.length) {
          pushChange({
            kind: "indigo_lh",
            section: "Indigo PRO (2025-02-26)",
            label: "Firminiai blankai A4 · " + lh.volumes[qi] + " vnt.",
            qtyIdx: qi,
            oldVal: lh.prices[qi],
            newVal: newPrice,
            reason,
          });
        }
      } else if (op.targetKind === "uv3d" && uv.thicknesses) {
        const th = uv.thicknesses.find((x) => x.id === op.thicknessId);
        const qi = op.qtyIdx != null ? Number(op.qtyIdx) : uv.volumes.indexOf(Number(op.qty));
        if (th && qi >= 0 && qi < th.prices.length) {
          pushChange({
            kind: "uv3d",
            section: "3D UV A3",
            label: "3D UV A3 " + th.short + " · " + uv.volumes[qi] + " lapų",
            thicknessId: th.id,
            qtyIdx: qi,
            oldVal: th.prices[qi],
            newVal: newPrice,
            reason,
          });
        }
      } else if (op.targetKind === "sirma_price") {
        const prod = sirmaProds.find((p) => p.id === op.productId && p.hasPublicPrices);
        const variant = prod && (prod.variants || []).find((v) => v.id === op.variantId);
        const ei =
          op.entryIdx != null
            ? Number(op.entryIdx)
            : variant
            ? (variant.entries || []).findIndex((e) => Number(e.qty) === Number(op.qty))
            : -1;
        const entry = variant && ei >= 0 ? variant.entries[ei] : null;
        if (entry) {
          pushChange({
            kind: "sirma_price",
            section: "sirma.lt",
            label: prod.name + " · " + (entry.dimsCm || entry.format) + " (" + variant.color + ") · " + entry.qty + " vnt.",
            productId: prod.id,
            variantId: variant.id,
            entryIdx: ei,
            oldVal: entry.priceNet,
            newVal: newPrice,
            reason,
          });
        } else {
          warnings.push("sirma.lt įrašas nerastas (" + op.productId + " / " + op.qty + ").");
        }
      }
    } else if (op.op === "audit_margin") {
      const discPct = Math.max(0, Math.min(100, Number(op.partnerDiscountPct ?? defaults.partnerDiscountPct ?? 50)));
      const costPct = Math.max(0, Math.min(200, Number(op.costPct ?? defaults.costPct ?? 60)));
      const scope = op.scope || "all";

      function inspectRow(section, label, basePrice) {
        if (!isValidPrice(basePrice) || basePrice <= 0) return;
        const partnerNet = round2(basePrice * (1 - discPct / 100));
        const cost = round2(basePrice * (costPct / 100));
        const marginEur = round2(partnerNet - cost);
        const marginPct = partnerNet > 0 ? round1((marginEur / partnerNet) * 100) : -100;
        if (marginEur < 0) {
          auditFindings.push({ section, label, basePrice, partnerNet, cost, marginEur, marginPct, discPct, costPct });
        }
      }

      if ((scope === "all" || scope === "indigo") && std.flyers) {
        for (const v of std.flyers.variants || []) {
          for (let qi = 0; qi < v.prices.length; qi++) {
            inspectRow("Indigo PRO", "Skrajutės · " + v.label + " · " + std.flyers.volumes[qi] + " vnt.", v.prices[qi]);
          }
        }
      }
      if ((scope === "all" || scope === "indigo") && std.business_cards) {
        for (const side of Object.keys(std.business_cards.base_prices || {})) {
          for (let qi = 0; qi < std.business_cards.volumes.length; qi++) {
            inspectRow("Indigo PRO", "Vizitinės " + side + " · " + std.business_cards.volumes[qi] + " vnt.", std.business_cards.base_prices[side][qi]);
          }
        }
      }
      if ((scope === "all" || scope === "indigo") && std.letterheads) {
        for (let qi = 0; qi < std.letterheads.prices.length; qi++) {
          inspectRow("Indigo PRO", "Firminiai blankai A4 · " + std.letterheads.volumes[qi] + " vnt.", std.letterheads.prices[qi]);
        }
      }
      if ((scope === "all" || scope === "uv3d") && uv.thicknesses) {
        for (const th of uv.thicknesses) {
          for (let qi = 0; qi < th.prices.length; qi++) {
            inspectRow("3D UV A3", "3D UV A3 " + th.short + " · " + uv.volumes[qi] + " lapų", th.prices[qi]);
          }
        }
      }
      if (scope === "all" || scope === "sirma") {
        for (const prod of sirmaProds) {
          if (!prod.hasPublicPrices) continue;
          for (const v of prod.variants || []) {
            for (const e of v.entries || []) {
              inspectRow("sirma.lt", prod.name + " · " + (e.dimsCm || e.format) + " · " + e.qty + " vnt.", e.priceNet);
            }
          }
        }
      }
    }
  }

  return {
    changes,
    warnings,
    auditFindingsTotal: auditFindings.length,
    auditFindings: auditFindings.slice(0, 60),
  };
}

export default {
  async fetch(request, env) {
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    if (!env.CATALOG_KV) {
      return jsonResponse(
        { ok: false, error: "CATALOG_KV nesukonfigūruotas wrangler.toml faile." },
        503,
        corsHeaders
      );
    }

    // GET /api/catalog — public read for all staff
    if (request.method === "GET" && path === "/api/catalog") {
      const [liveRecord, backupRecord] = await Promise.all([
        env.CATALOG_KV.get(KEY_LIVE, "json"),
        env.CATALOG_KV.get(KEY_BACKUP, "json"),
      ]);

      if (!liveRecord || !liveRecord.catalog) {
        return jsonResponse(
          {
            ok: true,
            status: "empty",
            catalog: null,
            meta: null,
            backupMeta: backupRecord ? backupRecord.meta : null,
          },
          200,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          ok: true,
          status: "live",
          catalog: liveRecord.catalog,
          meta: liveRecord.meta || null,
          backupMeta: backupRecord ? backupRecord.meta : null,
        },
        200,
        corsHeaders
      );
    }

    // POST /api/auth/verify — verify admin password before opening editor
    if (request.method === "POST" && path === "/api/auth/verify") {
      const authError = await requireAdmin(request, env, corsHeaders);
      if (authError) return authError;
      const backupRecord = await env.CATALOG_KV.get(KEY_BACKUP, "json");
      const aiCfg = getAiProviderConfig(env);
      return jsonResponse(
        {
          ok: true,
          backupMeta: backupRecord ? backupRecord.meta : null,
          aiConfigured: Boolean(aiCfg),
          aiProvider: aiCfg ? aiCfg.provider : null,
        },
        200,
        corsHeaders
      );
    }

    // POST /api/assistant/draft — admin-authenticated data-only AI price assistant
    if (request.method === "POST" && path === "/api/assistant/draft") {
      const authError = await requireAdmin(request, env, corsHeaders);
      if (authError) return authError;

      const aiCfg = getAiProviderConfig(env);
      if (!aiCfg) {
        return jsonResponse(
          {
            ok: false,
            configured: false,
            error:
              "AI asistentas laukia Cloudflare Worker AI API rakto nustatymo (GEMINI_API_KEY arba OPENAI_API_KEY). Rankinis redagavimas ir juodraštis veikia įprastai.",
          },
          503,
          corsHeaders
        );
      }

      let body;
      try {
        body = await request.json();
      } catch (_) {
        return jsonResponse({ ok: false, error: "Neteisingas JSON užklausos formatas." }, 400, corsHeaders);
      }

      const prompt = String((body && body.prompt) || "").trim();
      if (!prompt) {
        return jsonResponse({ ok: false, error: "Įveskite užklausą AI asistentui." }, 400, corsHeaders);
      }
      if (prompt.length > MAX_AI_PROMPT_CHARS) {
        return jsonResponse(
          { ok: false, error: "Užklausa per ilga (maks. " + MAX_AI_PROMPT_CHARS + " simbolių)." },
          400,
          corsHeaders
        );
      }

      const guardErr = detectDisallowedAiIntent(prompt);
      if (guardErr) {
        return jsonResponse({ ok: false, blocked: true, error: guardErr }, 400, corsHeaders);
      }

      let catalog = body && body.catalog;
      if (!catalog || typeof catalog !== "object") {
        const liveRecord = await env.CATALOG_KV.get(KEY_LIVE, "json");
        catalog = liveRecord && liveRecord.catalog;
      }
      if (!catalog) {
        return jsonResponse({ ok: false, error: "Kainoraščio duomenys nerasti." }, 404, corsHeaders);
      }

      const compactIndex = buildCompactCatalogIndex(catalog);
      const defaults = {
        partnerDiscountPct: Number(body.partnerDiscountPct ?? 50),
        costPct: Number(body.costPct ?? 60),
      };

      const systemPrompt = [
        "Tu esi griežtai tik kainoraščio duomenų asistentas UAB „Indigo projektai“ (Indigo PRO).",
        "TAISYKLĖS:",
        "1. Niekada nekeisk kodo, HTML, JS, CSS, dizaino, PVM (21 %) ar formulių.",
        "2. Niekada neišgalvok kainų iš niekur — tik keisk esamas kainas nurodytu % arba vartotojo nurodyta tikslia kaina EUR be PVM, arba atlik maržos / savikainos patikrą.",
        "3. Grąžink TIK galiojantį JSON objektą formatu:",
        '{ "summary": "trumpa lietuviška santrauka", "refusedReason": null, "operations": [ ... ] }',
        "Leidžiamos operacijos masyve `operations`:",
        '- { "op": "percent_adjust", "scope": "indigo_flyers"|"indigo_cards"|"indigo_letterheads"|"uv3d_a3"|"sirma_product", "variantId"?: string, "format"?: string, "group"?: "all"|"base"|"lamination"|"uv3d"|"rounding", "key"?: string, "thicknessId"?: string, "productId"?: string, "qty"?: number, "pct": number, "reason": string }',
        '- { "op": "set_price", "targetKind": "indigo_flyer"|"indigo_card"|"indigo_lh"|"uv3d"|"sirma_price", "variantId"?: string, "group"?: string, "key"?: string, "thicknessId"?: string, "productId"?: string, "qty": number, "newPrice": number, "reason": string }',
        '- { "op": "audit_margin", "scope": "all"|"indigo"|"uv3d"|"sirma", "partnerDiscountPct": number, "costPct": number }',
        "Jei užklausa prašo išgalvoti kainas ar keisti kodą, grąžink operations: [] ir paaiškinimą lauke refusedReason.",
        "Galimi katalogo ID:",
        JSON.stringify(compactIndex),
      ].join("\n");

      try {
        const aiPlan = await callUpstreamAiModel(aiCfg, systemPrompt, prompt);
        if (aiPlan && aiPlan.refusedReason) {
          return jsonResponse(
            { ok: false, blocked: true, error: String(aiPlan.refusedReason) },
            400,
            corsHeaders
          );
        }

        const compiled = compileAndValidateAiOperations(catalog, aiPlan, defaults);
        console.log(
          JSON.stringify({
            event: "ai_draft_generated",
            provider: aiCfg.provider,
            changesCount: compiled.changes.length,
            auditFindingsTotal: compiled.auditFindingsTotal,
          })
        );

        return jsonResponse(
          {
            ok: true,
            configured: true,
            provider: aiCfg.provider,
            summary: String((aiPlan && aiPlan.summary) || "AI juodraštis paruoštas."),
            changes: compiled.changes,
            warnings: compiled.warnings,
            auditFindings: compiled.auditFindings,
            auditFindingsTotal: compiled.auditFindingsTotal,
          },
          200,
          corsHeaders
        );
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            configured: true,
            error: "AI užklausos klaida: " + String(err && err.message ? err.message : err),
          },
          502,
          corsHeaders
        );
      }
    }

    // PUT /api/catalog — authenticated publish + automatic backup of previous live catalog
    if (request.method === "PUT" && path === "/api/catalog") {
      const authError = await requireAdmin(request, env, corsHeaders);
      if (authError) return authError;

      const rawText = await request.text();
      if (rawText.length > MAX_PAYLOAD_BYTES) {
        return jsonResponse(
          { ok: false, error: "Katalogo failas viršija 2 MB limitą." },
          413,
          corsHeaders
        );
      }

      let body;
      try {
        body = JSON.parse(rawText);
      } catch (_) {
        return jsonResponse({ ok: false, error: "Neteisingas JSON." }, 400, corsHeaders);
      }

      const catalog = body && body.catalog;
      const updatedBy = String((body && body.updatedBy) || "Administratorius").trim().slice(0, 80);
      const summaryNote = String((body && body.note) || "").trim().slice(0, 240);

      const errors = validateCatalogPayload(catalog);
      if (errors.length > 0) {
        return jsonResponse(
          { ok: false, error: errors[0], errors },
          400,
          corsHeaders
        );
      }

      const existingLive = await env.CATALOG_KV.get(KEY_LIVE, "json");
      let backupMeta = null;

      if (existingLive && existingLive.catalog) {
        await env.CATALOG_KV.put(KEY_BACKUP, JSON.stringify(existingLive));
        backupMeta = existingLive.meta || null;
      }

      const prevVersion = existingLive && existingLive.meta ? Number(existingLive.meta.version || 0) : 0;
      const newMeta = {
        version: prevVersion + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: updatedBy || "Administratorius",
        note: summaryNote || "Kainoraščio atnaujinimas",
      };

      const newRecord = { catalog, meta: newMeta };
      await env.CATALOG_KV.put(KEY_LIVE, JSON.stringify(newRecord));
      console.log(JSON.stringify({ event: "catalog_published", version: newMeta.version, updatedBy: newMeta.updatedBy }));

      return jsonResponse(
        {
          ok: true,
          meta: newMeta,
          backupMeta,
        },
        200,
        corsHeaders
      );
    }

    // POST /api/catalog/restore — authenticated one-click rollback to backup version
    if (request.method === "POST" && path === "/api/catalog/restore") {
      const authError = await requireAdmin(request, env, corsHeaders);
      if (authError) return authError;

      let body = {};
      try {
        body = await request.json();
      } catch (_) {}
      const restoredBy = String((body && body.updatedBy) || "Administratorius").trim().slice(0, 80);

      const [existingLive, existingBackup] = await Promise.all([
        env.CATALOG_KV.get(KEY_LIVE, "json"),
        env.CATALOG_KV.get(KEY_BACKUP, "json"),
      ]);

      if (!existingBackup || !existingBackup.catalog) {
        return jsonResponse(
          { ok: false, error: "Ankstesnės atsarginės versijos (backup) serveryje nėra." },
          404,
          corsHeaders
        );
      }

      if (existingLive && existingLive.catalog) {
        await env.CATALOG_KV.put(KEY_BACKUP, JSON.stringify(existingLive));
      }

      const prevVersion = existingLive && existingLive.meta ? Number(existingLive.meta.version || 0) : 0;
      const restoredFromDate = existingBackup.meta ? existingBackup.meta.updatedAt : "";
      const newMeta = {
        version: prevVersion + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: restoredBy || "Administratorius",
        restoredFrom: restoredFromDate,
        note: "Atkurta ankstesnė versija" + (restoredFromDate ? " (" + restoredFromDate + ")" : ""),
      };

      const restoredRecord = {
        catalog: existingBackup.catalog,
        meta: newMeta,
      };
      await env.CATALOG_KV.put(KEY_LIVE, JSON.stringify(restoredRecord));
      console.log(JSON.stringify({ event: "catalog_restored", version: newMeta.version, updatedBy: newMeta.updatedBy, restoredFrom: restoredFromDate }));

      return jsonResponse(
        {
          ok: true,
          catalog: restoredRecord.catalog,
          meta: newMeta,
          backupMeta: existingLive ? existingLive.meta : null,
        },
        200,
        corsHeaders
      );
    }

    return jsonResponse({ ok: false, error: "Maršrutas nerastas." }, 404, corsHeaders);
  },
};
