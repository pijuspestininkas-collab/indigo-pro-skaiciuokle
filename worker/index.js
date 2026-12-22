/**
 * Indigo PRO Shared Price Catalog API — Cloudflare Worker + KV
 *
 * Endpoints:
 *   GET  /api/catalog          — Public read of live shared catalog + version/backup metadata
 *   POST /api/auth/verify      — Verify admin password before opening editor
 *   PUT  /api/catalog          — Admin-authenticated update (validates, saves previous live to backup)
 *   POST /api/catalog/restore  — Admin-authenticated one-click restore of previous backup version
 */

const KEY_LIVE = "catalog:live";
const KEY_BACKUP = "catalog:backup";
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB guard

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

  // Validate standartine-spauda (kainynas 2025 02 26.xlsx)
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

  // Validate 3D UV lakavimas (A3)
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

  // Validate sirma-kainos (including newly added prices for quote-only products)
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

  // Validate optional foilOverrides: { slug: { variantKey: { volumeStr: netPrice } } }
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
      return jsonResponse(
        { ok: true, backupMeta: backupRecord ? backupRecord.meta : null },
        200,
        corsHeaders
      );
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

      // Swap safely so even a rollback is reversible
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
