/**
 * Zero-dependency client-side PDF 1.4 generator for Indigo PRO Commercial Offers.
 * Renders crisp Lithuanian UTF-8 content onto an A4 high-DPI canvas and wraps the JPEG
 * stream in a valid PDF 1.4 document with exact xref byte offsets.
 */
(function (global) {
  "use strict";

  function formatEur(num) {
    return Number(num || 0).toFixed(2).replace(".", ",") + " €";
  }

  function base64ToUint8Array(base64) {
    const binary = global.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function buildPdfFromJpeg(jpegBytes, imgWidth, imgHeight) {
    const pageW = 595.28;
    const pageH = 841.89;
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let byteLen = 0;

    function pushStr(str) {
      const b = enc.encode(str);
      parts.push(b);
      byteLen += b.length;
    }

    function pushBytes(b) {
      parts.push(b);
      byteLen += b.length;
    }

    pushStr("%PDF-1.4\n");

    // Obj 1: Catalog
    offsets.push(byteLen);
    pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    // Obj 2: Pages
    offsets.push(byteLen);
    pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    // Obj 3: Page
    offsets.push(byteLen);
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    // Obj 4: Image XObject
    offsets.push(byteLen);
    pushStr(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr("\nendstream\nendobj\n");

    // Obj 5: Content stream placing image full-page
    const content = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(byteLen);
    pushStr(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

    // XRef table
    const xrefStart = byteLen;
    pushStr(`xref\n0 ${offsets.length}\n`);
    pushStr("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i++) {
      pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    }

    pushStr(
      `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
    );

    return new Blob(parts, { type: "application/pdf" });
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text).split(" ");
    let line = "";
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  function generateCommercialOfferPdf(summaryMeta, result) {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Header Band
    const grad = ctx.createLinearGradient(0, 0, W, 220);
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(1, "#3730a3");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 210);

    // Brand Title
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("INDIGO PRO", 70, 82);

    ctx.fillStyle = "#c7d2fe";
    ctx.font = "22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("UAB „Indigo projektai“ · Komercinis spaudos pasiūlymas", 70, 122);
    ctx.fillText("Savanorių pr. 66, Kaunas · Tel. +370 37 203374 · spauda@indigopro.lt", 70, 158);

    // Date & Quote Ref
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const quoteCode = "IP-" + dateStr.replace(/-/g, "") + "-" + String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0");

    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Pasiūlymas Nr. " + quoteCode, W - 70, 82);
    ctx.fillStyle = "#c7d2fe";
    ctx.font = "21px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Data: " + dateStr, W - 70, 122);
    ctx.fillText("Galioja 14 kalendorinių dienų", W - 70, 158);
    ctx.textAlign = "left";

    // Section 1: Order Specifications
    let y = 275;
    ctx.fillStyle = "#1e1b4b";
    ctx.font = "bold 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("1. Užsakymo specifikacija", 70, y);

    y += 22;
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.fillRect(70, y, W - 140, 270);
    ctx.strokeRect(70, y, W - 140, 270);

    const qtyLine = summaryMeta.isAreaMode
      ? `${summaryMeta.quantity} vnt. (viso ${Number(summaryMeta.totalAreaM2 || 0).toFixed(2).replace(".", ",")} m²)`
      : `${summaryMeta.quantity} vnt.`;

    const rows = [
      ["Gaminys ir formatas:", summaryMeta.productLabel],
      ["Tiražas / plotas:", qtyLine],
      ["Technologija ir spauda:", (summaryMeta.technologyLabel || "Skaitmeninė spauda") + " · " + summaryMeta.sidesLabel],
      ["Medžiaga / popierius:", summaryMeta.paperLabel],
      ["Apdaila ir darbai:", summaryMeta.finishesLabel],
      ["Terminas ir pristatymas:", summaryMeta.turnaroundLabel + " · " + summaryMeta.deliveryLabel]
    ];

    let rowY = y + 44;
    rows.forEach(([label, val]) => {
      ctx.fillStyle = "#475569";
      ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(label, 96, rowY);
      ctx.fillStyle = "#0f172a";
      ctx.font = "21px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(val, 400, rowY);
      rowY += 40;
    });

    // Section 2: Offer Summary Card
    y += 320;
    ctx.fillStyle = "#eef2ff";
    ctx.strokeStyle = "#4f46e5";
    ctx.lineWidth = 3;
    ctx.fillRect(70, y, W - 140, 200);
    ctx.strokeRect(70, y, W - 140, 200);

    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
    const ppl = result.offer.partnerPriceList || { used: false };
    const offerHeadingPdf = result.offer.isPartnerMode
      ? ppl.used
        ? `2. Indigo PRO Partnerių Kainynas${result.offer.discountPct > 0 ? ` (-${result.offer.discountPct} %)` : ""}`
        : `2. Indigo PRO Partnerio Pasiūlymas (-${result.offer.discountPct} %)`
      : "2. Indigo PRO Pasiūlymo Kaina";
    ctx.fillText(offerHeadingPdf, 96, y + 46);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 46px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(formatEur(result.offer.kainaBePVM) + " be PVM", 96, y + 112);

    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Su PVM (21%): " + formatEur(result.offer.kainaSuPVM), 96, y + 160);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
    const unitTextLabel = (result.offer.unitLabel || "€ / vnt.").replace(" ", "");
    const unitTitle = result.areaInfo && result.areaInfo.isAreaMode ? "Kaina už m²: " : "Vieneto kaina: ";
    ctx.fillText(unitTitle + result.offer.unitNet.toFixed(3).replace(".", ",") + " " + unitTextLabel, W - 96, y + 100);
    ctx.fillStyle = "#475569";
    ctx.font = "21px 'Segoe UI', Arial, sans-serif";
    const rightSubText = result.offer.isPartnerMode
      ? ppl.used
        ? result.offer.discountPct > 0
          ? `Kainynas: ${formatEur(result.offer.preDiscountTotalNet)} · Papildoma nuolaida: -${formatEur(result.offer.discountAmountNet)}`
          : `Šaltinis: ${ppl.source}`
        : `Prieš nuolaidą: ${formatEur(result.offer.preDiscountTotalNet)} · Partnerio nuolaida: -${formatEur(result.offer.discountAmountNet)}`
      : `Rinkos vidurkis (su priedais): ${formatEur(result.stats.totalVid)} be PVM`;
    ctx.fillText(rightSubText, W - 96, y + 150);
    ctx.textAlign = "left";

    // Section 3: Market Analysis & Competitor Comparison
    y += 255;
    ctx.fillStyle = "#1e1b4b";
    ctx.font = "bold 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`3. Rinkos kainų analizė ir palyginimas (${result.activeCount} Lietuvos spaustuvės)`, 70, y);

    y += 34;
    ctx.fillStyle = "#334155";
    ctx.font = "21px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(
      `Rinkos bazinės gamybos ribos: Min ${formatEur(result.stats.kMin)} · Vidurkis ${formatEur(result.stats.kVid)} · Mediana ${formatEur(result.stats.kMed)} · Max ${formatEur(result.stats.kMax)} (be PVM)`,
      70,
      y
    );

    // Table Header
    y += 28;
    ctx.fillStyle = "#312e81";
    ctx.fillRect(70, y, W - 140, 46);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Spaustuvė", 90, y + 30);
    ctx.textAlign = "right";
    ctx.fillText("Bazinė (be PVM)", 690, y + 30);
    ctx.fillText("Su priedais (be PVM)", 940, y + 30);
    ctx.fillText("Galutinė (su PVM)", W - 90, y + 30);
    ctx.textAlign = "left";

    y += 46;
    const maxRows = Math.min(result.competitors.length, 12);
    const rowH = maxRows > 8 ? 40 : 44;
    const textOffsetY = maxRows > 8 ? 27 : 29;
    for (let i = 0; i < maxRows; i++) {
      const c = result.competitors[i];
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#f8fafc";
      ctx.fillRect(70, y, W - 140, rowH);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.strokeRect(70, y, W - 140, rowH);

      ctx.fillStyle = "#0f172a";
      ctx.font = "19px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(c.name, 90, y + textOffsetY);

      ctx.textAlign = "right";
      ctx.fillText(formatEur(c.baseNet), 690, y + textOffsetY);
      ctx.fillText(formatEur(c.totalNet), 940, y + textOffsetY);
      ctx.fillText(formatEur(c.totalGross), W - 90, y + textOffsetY);
      ctx.textAlign = "left";
      y += rowH;
    }

    // Highlighted Indigo PRO Offer Row
    ctx.fillStyle = "#e0e7ff";
    ctx.fillRect(70, y, W - 140, 46);
    ctx.strokeStyle = "#4f46e5";
    ctx.lineWidth = 2;
    ctx.strokeRect(70, y, W - 140, 46);

    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
    const offerRowLabelPdf = result.offer.isPartnerMode
      ? ppl.used
        ? `Indigo PRO Partnerių Kainynas${result.offer.discountPct > 0 ? ` (-${result.offer.discountPct} %)` : ""}`
        : `Indigo PRO Partnerio Pasiūlymas (-${result.offer.discountPct} %)`
      : "Indigo PRO Pasiūlymas (× 0,95 nuo rinkos)";
    ctx.fillText(offerRowLabelPdf, 90, y + 30);
    ctx.textAlign = "right";
    ctx.fillText(formatEur(result.offer.kainaStd), 690, y + 30);
    ctx.fillText(formatEur(result.offer.kainaBePVM), 940, y + 30);
    ctx.fillText(formatEur(result.offer.kainaSuPVM), W - 90, y + 30);
    ctx.textAlign = "left";

    // Footer Note
    y = H - 140;
    ctx.strokeStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(70, y);
    ctx.lineTo(W - 70, y);
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "19px 'Segoe UI', Arial, sans-serif";
    const noteY = wrapText(
      ctx,
      "Pastaba: Pateiktos rinkos kainos yra orientacinės ir suformuotos pagal viešus Kauno bei Lietuvos spaustuvių įkainius. Galutiniam užsakymui su nestandartiniais reikalavimais susisiekite el. paštu spauda@indigopro.lt.",
      70,
      y + 36,
      W - 140,
      28
    );
    ctx.fillStyle = "#312e81";
    ctx.font = "bold 19px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("https://www.indigopro.lt/ · Nemokamas atsiėmimas ir pristatymas Kaune", 70, noteY + 12);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.split(",")[1];
    const jpegBytes = base64ToUint8Array(base64);
    const pdfBlob = buildPdfFromJpeg(jpegBytes, W, H);

    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `IndigoPRO_Pasiulymas_${dateStr}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return quoteCode;
  }

  global.IndigoPdf = {
    generateCommercialOfferPdf
  };
})(window);
