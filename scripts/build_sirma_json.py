"""
Parse verified public price tables from sirma.lt WordPress dump into data/sirma-kainos.json.
STRICT RULE: Zero fabricated or formula-generated prices. Only real published tables from sirma.lt.
All prices are normalized to EUR ex-VAT (be PVM). For Fotodrobė (published su PVM on sirma.lt),
exact net prices are calculated as round(gross / 1.21, 2) while keeping originalPriceGrossIncVat.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DUMP_PATH = Path(
    r"C:\Users\Admin\.gemini\antigravity\brain\cbce1abb-3e6e-45e1-9c6a-1e148b129807\scratch\sirma_wp_dump.json"
)
OUT_PATH = ROOT / "data" / "sirma-kainos.json"

CHECKED_AT = "2026-12-22"
VAT_RATE = 0.21


def parse_eur(raw: str) -> float:
    s = str(raw).strip()
    s = s.replace("€", "").replace("Eur", "").replace("+", "").replace("\u00a0", "").replace(" ", "")
    # Sirma uses "1,416 €" as thousands separator in lankstinukai A3 10000 vnt. (1416),
    # and "." as decimal separator ("5.50 €", "12.60 €", "5.63 €").
    if "," in s and "." not in s:
        parts = s.split(",")
        if len(parts) == 2 and len(parts[1]) == 3:
            s = "".join(parts)
        else:
            s = s.replace(",", ".")
    else:
        s = s.replace(",", "")
    return round(float(s), 4)


def parse_int(raw: str) -> int:
    s = re.sub(r"[^\d]", "", str(raw))
    return int(s)


def round2(val: float) -> float:
    return round(val + 1e-12, 2)


def make_entry(
    product: str,
    fmt: str,
    paper: str,
    color: str,
    qty: int,
    price_net: float,
    url: str,
    *,
    unit: str = "vnt.",
    area_m2: float | None = None,
    dims_cm: str | None = None,
    unit_price_net: float | None = None,
    original_gross_inc_vat: float | None = None,
    addons: dict[str, float] | None = None,
) -> dict:
    rec: dict = {
        "product": product,
        "format": fmt,
        "paper": paper,
        "color": color,
        "qty": qty,
        "unit": unit,
        "priceNet": round2(price_net),
        "checkedAt": CHECKED_AT,
        "url": url,
    }
    if area_m2 is not None:
        rec["areaM2"] = round(area_m2, 4)
    if dims_cm is not None:
        rec["dimsCm"] = dims_cm
    if unit_price_net is not None:
        rec["unitPriceNet"] = round(unit_price_net, 4)
    if original_gross_inc_vat is not None:
        rec["originalPriceGrossIncVat"] = round2(original_gross_inc_vat)
    if addons:
        rec["addons"] = {k: round2(v) for k, v in addons.items()}
    return rec


def main() -> None:
    pages = json.loads(DUMP_PATH.read_text(encoding="utf-8"))
    by_slug = {p["slug"]: p for p in pages}

    products: list[dict] = []

    # 1. SKRAJUTĖS
    p = by_slug["skrajuciu-spausdinimas-gamyba"]
    t = p["tables"][0]
    url = p["link"]
    flyer_cols = [
        ("A6", "A6 (105 × 148 mm)", "4+0", 1, 8),
        ("A6", "A6 (105 × 148 mm)", "4+4", 2, 8),
        ("DL", "DL (99 × 210 mm)", "4+0", 3, 6),
        ("DL", "DL (99 × 210 mm)", "4+4", 4, 6),
        ("A5", "A5 (148 × 210 mm)", "4+0", 5, 4),
        ("A5", "A5 (148 × 210 mm)", "4+4", 6, 4),
        ("A4", "A4 (210 × 297 mm)", "4+0", 7, 2),
        ("A4", "A4 (210 × 297 mm)", "4+4", 8, 2),
    ]
    flyer_variants = []
    for fmt_id, fmt_label, color, col_idx, per_a3 in flyer_cols:
        entries = []
        for row in t[2:]:
            qty = parse_int(row[0])
            price = parse_eur(row[col_idx])
            entries.append(
                make_entry("Skrajutės", fmt_label, "130 g kreidinis blizgus", color, qty, price, url)
            )
        flyer_variants.append(
            {
                "id": f"{fmt_id}_{color.replace('+', '_')}",
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "130 g kreidinis blizgus",
                "color": color,
                "itemsPerA3": per_a3,
                "entries": entries,
            }
        )
    products.append(
        {
            "id": "skrajutes",
            "name": "Skrajutės",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "lapai"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "sheetUnitLabel": "A3 lapų",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "Popierius: 130 g kreidinis blizgus. Mažesni tiražai spausdinami skaitmenine, didesni — ofsetine spauda.",
            "defaultSelection": {"formatId": "A5", "paper": "130 g kreidinis blizgus", "color": "4+4"},
            "defaultQty": 1000,
            "variants": flyer_variants,
        }
    )

    # 2. LANKSTINUKAI
    p = by_slug["lankstinuku-spausdinimas-gamyba"]
    url = p["link"]
    t0 = p["tables"][0]
    t1 = p["tables"][1]
    folded_variants = []
    folded_defs = [
        ("A5_1F", "A5 + 1 lenkimas", 1, 4),
        ("A4_1_2F", "A4 + 1 arba 2 lenkimai", 2, 2),
        ("A3_1F", "A3 + 1 lenkimas", 3, 1),
    ]
    for fmt_id, fmt_label, col_idx, per_a3 in folded_defs:
        entries = []
        for row in t0[1:]:
            qty = parse_int(row[0])
            price = parse_eur(row[col_idx])
            crease = parse_eur(row[4])
            entries.append(
                make_entry(
                    "Lankstinukai",
                    fmt_label,
                    "150 g kreidinis blizgus",
                    "4+4",
                    qty,
                    price,
                    url,
                    addons={"bigavimas": crease},
                )
            )
        folded_variants.append(
            {
                "id": fmt_id,
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "150 g kreidinis blizgus",
                "color": "4+4",
                "itemsPerA3": per_a3,
                "addonDefs": [{"id": "bigavimas", "label": "Lenkimas su bigavimu"}],
                "entries": entries,
            }
        )
    # Table 1: Trigubas A4 lankstinukas (200 gsm)
    tri_entries = []
    for row in t1[1:]:
        qty = parse_int(row[0])
        price = parse_eur(row[1])
        tri_entries.append(
            make_entry(
                "Lankstinukai",
                "Trigubas A4 (627 × 297 mm)",
                "200 g kreidinis blizgus",
                "4+4",
                qty,
                price,
                url,
            )
        )
    folded_variants.append(
        {
            "id": "3A4_200G",
            "formatId": "3A4_200G",
            "format": "Trigubas A4 (627 × 297 mm)",
            "paper": "200 g kreidinis blizgus",
            "color": "4+4",
            "itemsPerA3": None,
            "addonDefs": [],
            "entries": tri_entries,
        }
    )
    products.append(
        {
            "id": "lankstinukai",
            "name": "Lankstinukai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "lapai"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "sheetUnitLabel": "A3 lapų",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "150 g blizgus kreidinis popierius (su pasirenkamu bigavimu) arba trigubas A4 (3×A4) ant 200 g popieriaus. Skaitmeninė 1–2 d. d., ofsetinė 3–5 d. d.",
            "defaultSelection": {"formatId": "A4_1_2F", "paper": "150 g kreidinis blizgus", "color": "4+4"},
            "defaultQty": 500,
            "variants": folded_variants,
        }
    )

    # 3. VIZITINĖS KORTELĖS
    p = by_slug["vizitiniu-korteliu-spausdinimas-gamyba"]
    url = p["link"]
    card_series = [
        (0, "Ekonominės (350 g kreidinis matinis)", "90 × 50 mm", True, True),
        (1, "Standartinės (350 g DCP)", "90 × 50 mm", True, True),
        (2, "Premium (300 g Invercote Creato)", "90 × 50 mm", True, True),
        (3, "Ekologiškos (300 g Nautilus perdirbtas)", "90 × 50 mm", True, True),
        (4, "Craft (rudo kartono)", "90 × 50 mm", True, False),
    ]
    card_variants = []
    for tbl_idx, paper_label, fmt_label, has_round, has_lam in card_series:
        tbl = p["tables"][tbl_idx]
        start_row = 2 if has_lam else 1
        for color, col_idx in [("4+0", 1), ("4+4", 2)]:
            entries = []
            for row in tbl[start_row:]:
                qty = parse_int(row[0])
                price = parse_eur(row[col_idx])
                addons = {}
                if has_round:
                    addons["kampu_apvalinimas"] = parse_eur(row[3])
                if has_lam:
                    addons["laminavimas"] = parse_eur(row[4])
                entries.append(
                    make_entry(
                        "Vizitinės kortelės",
                        fmt_label,
                        paper_label,
                        color,
                        qty,
                        price,
                        url,
                        addons=addons,
                    )
                )
            addon_defs = []
            if has_round:
                addon_defs.append({"id": "kampu_apvalinimas", "label": "Kampų apvalinimas"})
            if has_lam:
                addon_defs.append({"id": "laminavimas", "label": "Laminavimas"})
            card_variants.append(
                {
                    "id": f"cards_{tbl_idx}_{color.replace('+', '_')}",
                    "formatId": "90x50",
                    "format": fmt_label,
                    "paper": paper_label,
                    "color": color,
                    "addonDefs": addon_defs,
                    "entries": entries,
                }
            )
    # Table 5: Daugiasluoksnės su spalvotu kraštu (transposed!)
    t5 = p["tables"][5]
    t5_qtys = [parse_int(x) for x in t5[0][1:]]
    t5_4_0 = [parse_eur(x) for x in t5[1][1:]]
    t5_4_4 = [parse_eur(x) for x in t5[2][1:]]
    t5_dbl = [parse_eur(x) for x in t5[3][1:]]
    for color, prices in [("4+0", t5_4_0), ("4+4", t5_4_4)]:
        entries = []
        for idx, qty in enumerate(t5_qtys):
            entries.append(
                make_entry(
                    "Vizitinės kortelės",
                    "90 × 50 mm",
                    "Daugiasluoksnės su spalvotu kraštu",
                    color,
                    qty,
                    prices[idx],
                    url,
                    addons={"dvigubas_sluoksnis": t5_dbl[idx]},
                )
            )
        card_variants.append(
            {
                "id": f"cards_5_{color.replace('+', '_')}",
                "formatId": "90x50",
                "format": "90 × 50 mm",
                "paper": "Daugiasluoksnės su spalvotu kraštu",
                "color": color,
                "addonDefs": [{"id": "dvigubas_sluoksnis", "label": "Dvigubas spalvoto popieriaus sluoksnis"}],
                "entries": entries,
            }
        )
    products.append(
        {
            "id": "vizitines",
            "name": "Vizitinės kortelės",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "6 oficialios sirma.lt serijos (90 × 50 mm) su tiksliais kampų apvalinimo, laminavimo ir daugiasluoksnio krašto priedais.",
            "defaultSelection": {
                "formatId": "90x50",
                "paper": "Ekonominės (350 g kreidinis matinis)",
                "color": "4+4",
            },
            "defaultQty": 500,
            "variants": card_variants,
        }
    )

    # 4. PLAKATAI
    p = by_slug["plakatu-spausdinimas-gamyba"]
    url = p["link"]
    poster_variants = []
    # Table 0: A4 and A3 (170 gsm)
    t0 = p["tables"][0]
    for fmt_id, fmt_label, col_idx, per_a3 in [
        ("A4", "A4 (210 × 297 mm)", 1, 2),
        ("A3", "A3 (297 × 420 mm)", 2, 1),
    ]:
        entries = []
        for row in t0[1:]:
            qty = parse_int(row[0])
            price = parse_eur(row[col_idx])
            entries.append(
                make_entry("Plakatai", fmt_label, "170 g kreidinis blizgus", "4+0", qty, price, url)
            )
        poster_variants.append(
            {
                "id": f"poster_{fmt_id}_170g",
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "170 g kreidinis blizgus",
                "color": "4+0",
                "itemsPerA3": per_a3,
                "entries": entries,
            }
        )
    # Tables 1..3: A2, A1, A0 (140g mat, 200g mat, 220g blizg)
    large_posters = [
        (1, "A2", "A2 (420 × 594 mm)"),
        (2, "A1", "A1 (594 × 840 mm)"),
        (3, "A0", "A0 (840 × 1188 mm)"),
    ]
    large_papers = [
        ("140g_mat", "140 g matinis popierius", 1),
        ("200g_mat", "200 g matinis popierius", 2),
        ("220g_blizg", "220 g blizgus popierius", 3),
    ]
    for tbl_idx, fmt_id, fmt_label in large_posters:
        tbl = p["tables"][tbl_idx]
        for pap_id, pap_label, col_idx in large_papers:
            entries = []
            for row in tbl[1:]:
                qty = parse_int(row[0])
                price = parse_eur(row[col_idx])
                entries.append(make_entry("Plakatai", fmt_label, pap_label, "4+0", qty, price, url))
            poster_variants.append(
                {
                    "id": f"poster_{fmt_id}_{pap_id}",
                    "formatId": fmt_id,
                    "format": fmt_label,
                    "paper": pap_label,
                    "color": "4+0",
                    "itemsPerA3": None,
                    "entries": entries,
                }
            )
    products.append(
        {
            "id": "plakatai",
            "name": "Plakatai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "lapai"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "sheetUnitLabel": "A3 lapų",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "A4 ir A3 — ant 170 g kreidinio blizgaus; A2, A1 ir A0 — plačiaformatė spauda ant 140 g / 200 g matinio arba 220 g blizgaus popieriaus.",
            "defaultSelection": {"formatId": "A3", "paper": "170 g kreidinis blizgus", "color": "4+0"},
            "defaultQty": 100,
            "variants": poster_variants,
        }
    )

    # 5. FIRMINIAI BLANKAI
    p = by_slug["firminiu-blanku-spausdinimas"]
    url = p["link"]
    t0 = p["tables"][0]
    lh_entries = [
        make_entry("Firminiai blankai", "A4 (210 × 297 mm)", "90 g ofsetinis", "4+0", parse_int(r[0]), parse_eur(r[1]), url)
        for r in t0[1:]
    ]
    products.append(
        {
            "id": "blankai",
            "name": "Firminiai blankai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "lapai"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "sheetUnitLabel": "A3 lapų",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "A4 formato blankai ant 90 g ofsetinio popieriaus, tinkami lazeriniams ir rašaliniams spausdintuvams.",
            "defaultSelection": {"formatId": "A4", "paper": "90 g ofsetinis", "color": "4+0"},
            "defaultQty": 1000,
            "variants": [
                {
                    "id": "blankai_A4_90g",
                    "formatId": "A4",
                    "format": "A4 (210 × 297 mm)",
                    "paper": "90 g ofsetinis",
                    "color": "4+0",
                    "itemsPerA3": 2,
                    "entries": lh_entries,
                }
            ],
        }
    )

    # 6. UŽRAŠŲ LAPELIAI / BLOKNOTAI
    p = by_slug["bloknotu-gamyba-spausdinimas"]
    url = p["link"]
    t0 = p["tables"][0]
    pad_variants = []
    for fmt_id, fmt_label, col_idx in [
        ("A6", "A6 (105 × 148 mm)", 1),
        ("A5", "A5 (148 × 210 mm)", 2),
        ("A4", "A4 (210 × 297 mm)", 3),
    ]:
        entries = [
            make_entry(
                "Užrašų lapeliai (bloknotai)",
                fmt_label,
                "80 g ofsetinis (25 lap.) + 275 g kartonėlis",
                "4+0",
                parse_int(r[0]),
                parse_eur(r[col_idx]),
                url,
            )
            for r in t0[1:]
        ]
        pad_variants.append(
            {
                "id": f"bloknotai_{fmt_id}",
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "80 g ofsetinis (25 lap.) + 275 g kartonėlis",
                "color": "4+0",
                "sheetsPerUnit": 25,
                "entries": entries,
            }
        )
    products.append(
        {
            "id": "uzrasu_lapeliai",
            "name": "Užrašų lapeliai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "lapai"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "sheetUnitLabel": "lapelių",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "Standartiniai klijuoti bloknotai su 25 nuplėšiamais 80 g ofsetiniais lapeliais ir 275 g Arctica kartonėlio pagrindu.",
            "defaultSelection": {
                "formatId": "A5",
                "paper": "80 g ofsetinis (25 lap.) + 275 g kartonėlis",
                "color": "4+0",
            },
            "defaultQty": 100,
            "variants": pad_variants,
        }
    )

    # 7. KALENDORIAI (2027 m.)
    p = by_slug["kalendoriu-spausdinimas-gamyba"]
    url = p["link"]
    cal_variants = []
    # Table 0: Sieniniai reprezentaciniai (unit prices -> total = round2(unit * qty))
    t0 = p["tables"][0]
    rep_types = [
        ("1_dalies", "Sieninis 1 dalies (310 mm)", 1, 0.20),
        ("3_daliu", "Sieninis 3 dalių (310 mm)", 2, 0.20),
        ("3_daliu_intarpas", "Sieninis 3 dalių su intarpu", 3, 0.30),
        ("trys_viename", "Sieninis „Trys viename“", 4, 0.20),
    ]
    for fmt_id, fmt_label, col_idx, lam_per_unit in rep_types:
        entries = []
        for row in t0[2:]:
            qty = parse_int(row[0])
            unit_p = parse_eur(row[col_idx])
            total_p = round2(unit_p * qty)
            entries.append(
                make_entry(
                    "2027 m. kalendoriai",
                    fmt_label,
                    "300 g kartonas + 115 g lapeliai",
                    "4+0",
                    qty,
                    total_p,
                    url,
                    unit_price_net=unit_p,
                    addons={
                        "laminavimas": round2(lam_per_unit * qty),
                        "maiselis": round2(0.20 * qty),
                    },
                )
            )
        cal_variants.append(
            {
                "id": f"cal_rep_{fmt_id}",
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "300 g kartonas + 115 g lapeliai",
                "color": "4+0",
                "addonDefs": [
                    {"id": "laminavimas", "label": f"Reklaminių plotų laminavimas (+{lam_per_unit:.2f} €/vnt.)".replace(".", ",")},
                    {"id": "maiselis", "label": "Pakavimas į skaidrius maišelius (+0,20 €/vnt.)"},
                ],
                "entries": entries,
            }
        )
    # Table 1: Sieniniai fotokalendoriai A4 & A3 (unit prices)
    t1 = p["tables"][1]
    for fmt_id, fmt_label, col_idx in [
        ("foto_A4", "Fotokalendorius A4 (12 lap.)", 1),
        ("foto_A3", "Fotokalendorius A3 (12 lap.)", 3),
    ]:
        entries = []
        for row in t1[2:]:
            qty = parse_int(row[0])
            unit_p = parse_eur(row[col_idx])
            total_p = round2(unit_p * qty)
            entries.append(
                make_entry(
                    "2027 m. kalendoriai",
                    fmt_label,
                    "200 g blizgus kreidinis + spiralė",
                    "4+0",
                    qty,
                    total_p,
                    url,
                    unit_price_net=unit_p,
                    addons={"maiselis": round2(0.15 * qty)},
                )
            )
        cal_variants.append(
            {
                "id": f"cal_{fmt_id}",
                "formatId": fmt_id,
                "format": fmt_label,
                "paper": "200 g blizgus kreidinis + spiralė",
                "color": "4+0",
                "addonDefs": [
                    {"id": "maiselis", "label": "Pakavimas į skaidrius maišelius (+0,15 €/vnt.)"},
                ],
                "entries": entries,
            }
        )
    # Table 2: Kišeniniai kalendoriukai (60x90 mm, total prices)
    t2 = p["tables"][2]
    pocket_entries = []
    for row in t2[1:]:
        qty = parse_int(row[0])
        price = parse_eur(row[1])
        pocket_entries.append(
            make_entry(
                "2027 m. kalendoriai",
                "Kišeninis (60 × 90 mm)",
                "350 g matinis / 300 g Arctica",
                "4+4",
                qty,
                price,
                url,
                addons={
                    "kampu_apvalinimas": parse_eur(row[2]),
                    "laminavimas": parse_eur(row[3]),
                },
            )
        )
    cal_variants.append(
        {
            "id": "cal_kiseninis",
            "formatId": "kiseninis",
            "format": "Kišeninis (60 × 90 mm)",
            "paper": "350 g matinis / 300 g Arctica",
            "color": "4+4",
            "addonDefs": [
                {"id": "kampu_apvalinimas", "label": "Kampų apvalinimas"},
                {"id": "laminavimas", "label": "Laminavimas (1+0 arba 1+1)"},
            ],
            "entries": pocket_entries,
        }
    )
    products.append(
        {
            "id": "kalendoriai_2027",
            "name": "2027 m. kalendoriai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %). Reprezentacinių ir fotokalendorių lentelės pateiktos €/vnt., čia suskaičiuotos bendros sumos (vnt. × kiekis).",
            "note": "Įtraukti sieniniai reprezentaciniai (galioja iki spalio 1 d., be maketavimo 40–60 €), fotokalendoriai A4/A3 ir kišeniniai 60×90 mm. Staliniams kalendoriams sirma.lt nurodo „Informacija ruošiama“ (tik užklausa).",
            "defaultSelection": {
                "formatId": "3_daliu",
                "paper": "300 g kartonas + 115 g lapeliai",
                "color": "4+0",
            },
            "defaultQty": 100,
            "variants": cal_variants,
        }
    )

    # 8. KVIETIMAI (tik orientacinė vestuvinių 14×10 cm lentelė; bendri renginių kvietimai — tik užklausa)
    p = by_slug["vestuviniai-kvietimai"]
    url = p["link"]
    t0 = p["tables"][0]
    inv_variants = []
    for col_id, col_label, col_idx in [
        ("4+0", "4+0 standartinė spauda", 2),
        ("4+W", "4+W spauda su BALTA spalva", 1),
    ]:
        entries = [
            make_entry(
                "Kvietimai (vestuviniai 14×10 cm)",
                "140 × 100 mm (vienpusiai)",
                "Dekoratyvinis / spalvotas popierius (250–380 g)",
                col_label,
                parse_int(r[0]),
                parse_eur(r[col_idx]),
                url,
            )
            for r in t0[1:]
        ]
        inv_variants.append(
            {
                "id": f"kvietimai_14x10_{col_id.replace('+', '_')}",
                "formatId": "140x100",
                "format": "140 × 100 mm (vienpusiai)",
                "paper": "Dekoratyvinis / spalvotas popierius (250–380 g)",
                "color": col_label,
                "entries": entries,
            }
        )
    products.append(
        {
            "id": "kvietimai",
            "name": "Kvietimai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "secondaryUrl": "https://www.sirma.lt/kvietimu-spausdinimas-gamyba/",
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "vatNote": "sirma.lt pateikia tik orientacinę vestuvinių kvietimų (14×10 cm) lentelę (be PVM, be maketavimo). Standartinių/renginių kvietimų puslapyje (kvietimu-spausdinimas-gamyba/) viešos kainos nėra (tik užklausa).",
            "note": "Orientacinė lentelė 14×10 cm vienpusiams kvietimams ant dekoratyvinio popieriaus (4–32 vnt.). Dėl standartinių ar kitų dydžių kvietimų — tik užklausa.",
            "defaultSelection": {
                "formatId": "140x100",
                "paper": "Dekoratyvinis / spalvotas popierius (250–380 g)",
                "color": "4+0 standartinė spauda",
            },
            "defaultQty": 20,
            "variants": inv_variants,
        }
    )

    # 9. APLANKAI (Indigo PRO siūlo ir 1 lange su folija, sirma.lt turi tikslią lentelę)
    p = by_slug["aplanku-spausdinimas-gamyba"]
    url = p["link"]
    t0 = p["tables"][0]
    folder_entries = [
        make_entry(
            "Aplankai",
            "A4 firminis aplankas su kišene",
            "325 g Arctica kartonas + laminavimas",
            "4+0",
            parse_int(r[0]),
            parse_eur(r[1]),
            url,
        )
        for r in t0[1:]
    ]
    products.append(
        {
            "id": "aplankai",
            "name": "Aplankai",
            "category": "print",
            "hasPublicPrices": True,
            "mode": "qty_tiers",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %).",
            "note": "325 g grafinis kartonas Arctica, ofsetinė spauda, matinis arba blizgus laminavimas įskaičiuotas.",
            "defaultSelection": {
                "formatId": "A4_folder",
                "paper": "325 g Arctica kartonas + laminavimas",
                "color": "4+0",
            },
            "defaultQty": 300,
            "variants": [
                {
                    "id": "aplankai_A4_325g",
                    "formatId": "A4_folder",
                    "format": "A4 firminis aplankas su kišene",
                    "paper": "325 g Arctica kartonas + laminavimas",
                    "color": "4+0",
                    "entries": folder_entries,
                }
            ],
        }
    )

    # 10. TENTAI (20 tikslių standartinių dydžių iš lentelės)
    p = by_slug["reklaminiu-tentu-gamyba-spausdinimas"]
    url = p["link"]
    t0 = p["tables"][0]
    banner_entries = []
    for row in t0:
        for i in range(0, len(row), 2):
            dim_raw = row[i].strip()
            price_raw = row[i + 1].strip()
            if not dim_raw or not price_raw:
                continue
            m = re.match(r"(\d+)\s*[x×]\s*(\d+)", dim_raw, flags=re.I)
            w_cm, h_cm = int(m.group(1)), int(m.group(2))
            area_m2 = round((w_cm * h_cm) / 10000.0, 4)
            price = parse_eur(price_raw)
            banner_entries.append(
                make_entry(
                    "Tentai",
                    f"{w_cm} × {h_cm} cm",
                    "440 g tentinis audinys (su žiedais)",
                    "4+0",
                    1,
                    price,
                    url,
                    unit="vnt.",
                    area_m2=area_m2,
                    dims_cm=f"{w_cm} × {h_cm} cm",
                )
            )
    banner_entries.sort(key=lambda e: (e["areaM2"], e["priceNet"]))
    products.append(
        {
            "id": "tentai",
            "name": "Tentai",
            "category": "outdoor",
            "hasPublicPrices": True,
            "mode": "size_list",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["m2", "vnt"],
            "defaultUnit": "m2",
            "unitLabel": "m²",
            "vatNote": "sirma.lt lentelės kainos nurodytos be PVM (21 %). Minimali užsakymo suma — 7 € + PVM.",
            "note": "20 standartinių dydžių iš sirma.lt lentelės (440 g tentinis audinys su žiedais). Kaina perskaičiuojama tik iš realių lentelės dydžių (m² arba 1 vnt.).",
            "defaultSelection": {
                "formatId": "all_sizes",
                "paper": "440 g tentinis audinys (su žiedais)",
                "color": "4+0",
            },
            "defaultSize": "150 × 300 cm",
            "variants": [
                {
                    "id": "tentai_440g",
                    "formatId": "all_sizes",
                    "format": "20 standartinių dydžių (50×100 – 150×600 cm)",
                    "paper": "440 g tentinis audinys (su žiedais)",
                    "color": "4+0",
                    "entries": banner_entries,
                }
            ],
        }
    )

    # 11. SPAUDA ANT DROBĖS (FOTODROBĖ) — Sirma publikuoja SU PVM -> konvertuojame į BE PVM (÷ 1.21)
    p = by_slug["fotodrobes-spausdinimas-gamyba"]
    url = p["link"]
    t_rect = p["tables"][0]
    t_sq = p["tables"][1]

    rect_std, rect_disc = [], []
    for row in t_rect[1:]:
        # Left half: cols 0..3, Right half: cols 5..8
        for offset in (0, 5):
            if offset + 3 >= len(row):
                continue
            w_s, h_s, std_s, disc_s = row[offset : offset + 4]
            if not str(w_s).strip() or not str(h_s).strip():
                continue
            w_cm, h_cm = parse_int(w_s), parse_int(h_s)
            area_m2 = round((w_cm * h_cm) / 10000.0, 4)
            std_gross = parse_eur(std_s)
            disc_gross = parse_eur(disc_s)
            rect_std.append(
                make_entry(
                    "Spauda ant drobės",
                    f"{w_cm} × {h_cm} cm (stačiakampė)",
                    "Coala Canvas S matinė drobė + 2 cm porėmis",
                    "4+0",
                    1,
                    round2(std_gross / (1 + VAT_RATE)),
                    url,
                    unit="vnt.",
                    area_m2=area_m2,
                    dims_cm=f"{w_cm} × {h_cm} cm",
                    original_gross_inc_vat=std_gross,
                )
            )
            rect_disc.append(
                make_entry(
                    "Spauda ant drobės",
                    f"{w_cm} × {h_cm} cm (stačiakampė)",
                    "Coala Canvas S matinė drobė + 2 cm porėmis (Sirma akcinė)",
                    "4+0",
                    1,
                    round2(disc_gross / (1 + VAT_RATE)),
                    url,
                    unit="vnt.",
                    area_m2=area_m2,
                    dims_cm=f"{w_cm} × {h_cm} cm",
                    original_gross_inc_vat=disc_gross,
                )
            )
    rect_std.sort(key=lambda e: (e["areaM2"], e["priceNet"]))
    rect_disc.sort(key=lambda e: (e["areaM2"], e["priceNet"]))

    sq_std, sq_disc = [], []
    for row in t_sq[1:]:
        w_cm, h_cm = parse_int(row[0]), parse_int(row[1])
        area_m2 = round((w_cm * h_cm) / 10000.0, 4)
        std_gross = parse_eur(row[2])
        disc_gross = parse_eur(row[3])
        sq_std.append(
            make_entry(
                "Spauda ant drobės",
                f"{w_cm} × {h_cm} cm (kvadratinė)",
                "Coala Canvas S matinė drobė + 2 cm porėmis",
                "4+0",
                1,
                round2(std_gross / (1 + VAT_RATE)),
                url,
                unit="vnt.",
                area_m2=area_m2,
                dims_cm=f"{w_cm} × {h_cm} cm",
                original_gross_inc_vat=std_gross,
            )
        )
        sq_disc.append(
            make_entry(
                "Spauda ant drobės",
                f"{w_cm} × {h_cm} cm (kvadratinė)",
                "Coala Canvas S matinė drobė + 2 cm porėmis (Sirma akcinė)",
                "4+0",
                1,
                round2(disc_gross / (1 + VAT_RATE)),
                url,
                unit="vnt.",
                area_m2=area_m2,
                dims_cm=f"{w_cm} × {h_cm} cm",
                original_gross_inc_vat=disc_gross,
            )
        )

    products.append(
        {
            "id": "drobe",
            "name": "Spauda ant drobės",
            "category": "outdoor",
            "hasPublicPrices": True,
            "mode": "size_list",
            "url": url,
            "checkedAt": CHECKED_AT,
            "allowedUnits": ["vnt", "m2"],
            "defaultUnit": "vnt",
            "unitLabel": "vnt.",
            "vatNote": "SVARBU: sirma.lt fotodrobių kainos pateiktos SU PVM (21 %). Čia bazė tiksliai perskaičiuota į BE PVM (÷ 1,21), kad skaičiuoklėje galutinė suma su PVM tiksliai atitiktų šaltinį.",
            "note": "Natūrali matinė Coala Canvas S drobė su 2 cm mediniu porėmiu. 33 stačiakampiai ir 10 kvadratinių dydžių (standartinė ir Sirma akcinė kolonos).",
            "defaultSelection": {
                "formatId": "staciakampe",
                "paper": "Coala Canvas S matinė drobė + 2 cm porėmis",
                "color": "4+0",
            },
            "defaultSize": "60 × 90 cm",
            "variants": [
                {
                    "id": "drobe_rect_std",
                    "formatId": "staciakampe",
                    "format": "Stačiakampė (33 dydžiai)",
                    "paper": "Coala Canvas S matinė drobė + 2 cm porėmis",
                    "color": "4+0",
                    "entries": rect_std,
                },
                {
                    "id": "drobe_rect_disc",
                    "formatId": "staciakampe",
                    "format": "Stačiakampė (33 dydžiai)",
                    "paper": "Coala Canvas S matinė drobė + 2 cm porėmis (Sirma akcinė)",
                    "color": "4+0",
                    "entries": rect_disc,
                },
                {
                    "id": "drobe_sq_std",
                    "formatId": "kvadratine",
                    "format": "Kvadratinė (10 dydžių)",
                    "paper": "Coala Canvas S matinė drobė + 2 cm porėmis",
                    "color": "4+0",
                    "entries": sq_std,
                },
                {
                    "id": "drobe_sq_disc",
                    "formatId": "kvadratine",
                    "format": "Kvadratinė (10 dydžių)",
                    "paper": "Coala Canvas S matinė drobė + 2 cm porėmis (Sirma akcinė)",
                    "color": "4+0",
                    "entries": sq_disc,
                },
            ],
        }
    )

    # 12–18: QUOTE-ONLY PRODUCTS (ZERO FABRICATED PRICES!)
    quote_only_products = [
        (
            "atvirukai",
            "Atvirukai",
            "print",
            ["vnt"],
            "vnt",
            "https://www.sirma.lt/atviruciu-spausdinimas-gamyba/",
            "sirma.lt atviručių ir atvirlaiškių puslapyje kainų lentelės nėra — nurodoma susisiekti el. paštu individualiam skaičiavimui.",
        ),
        (
            "katalogai",
            "Katalogai",
            "print",
            ["vnt"],
            "vnt",
            "https://www.sirma.lt/katalogu-spausdinimas/",
            "sirma.lt bukletų ir katalogų puslapyje viešos kainų lentelės nėra — prašoma atsiųsti individualią užklausą.",
        ),
        (
            "bukletai",
            "Bukletai",
            "print",
            ["vnt"],
            "vnt",
            "https://www.sirma.lt/katalogu-spausdinimas/",
            "sirma.lt bukletai aprašyti kartu su katalogais be viešos kainų lentelės — skaičiuojama tik pagal užklausą.",
        ),
        (
            "lipdukai",
            "Lipdukai",
            "print",
            ["vnt", "m2"],
            "vnt",
            "https://www.sirma.lt/lipduku-spausdinimas-gamyba/",
            "sirma.lt lipdukų (įskaitant permatomus ir popierinius) puslapiuose viešos kainų lentelės ar skaičiuoklės nėra — tik užklausa.",
        ),
        (
            "viniliniai_lipdukai",
            "Viniliniai lipdukai",
            "outdoor",
            ["m2", "vnt"],
            "m2",
            "https://www.sirma.lt/lipduku-spausdinimas-gamyba/",
            "sirma.lt PVC / vinilinių lipdukų puslapyje viešos kainos nėra — skaičiuojama individualiai pagal plotą ir kiekį.",
        ),
        (
            "pleveliu_pjaustymas",
            "Plėvelių pjaustymas",
            "outdoor",
            ["m2", "vnt"],
            "m2",
            "https://www.sirma.lt/ploteriavimas/",
            "sirma.lt ploteriavimo puslapyje viešos kainų lentelės nėra — skaičiuojama pagal pateiktą vektorinį maketą ir užklausą.",
        ),
        (
            "veliavos",
            "Vėliavos",
            "outdoor",
            ["m2", "vnt"],
            "vnt",
            "https://www.sirma.lt/",
            "sirma.lt svetainėje vėliavų gamybos puslapio ir viešos kainų lentelės nėra — tik individuali užklausa.",
        ),
    ]

    for pid, name, cat, units, def_unit, qurl, reason in quote_only_products:
        products.append(
            {
                "id": pid,
                "name": name,
                "category": cat,
                "hasPublicPrices": False,
                "mode": "quote_only",
                "url": qurl,
                "checkedAt": CHECKED_AT,
                "allowedUnits": units,
                "defaultUnit": def_unit,
                "unitLabel": "m²" if def_unit == "m2" else "vnt.",
                "statusMessage": "sirma.lt viešos kainos nėra (tik užklausa)",
                "note": reason,
                "variants": [],
            }
        )

    total_entries = sum(
        len(v["entries"]) for prod in products for v in prod.get("variants", [])
    )
    priced_count = sum(1 for prod in products if prod["hasPublicPrices"])
    quote_count = sum(1 for prod in products if not prod["hasPublicPrices"])

    payload = {
        "source": "sirma.lt",
        "sourceUrl": "https://www.sirma.lt/",
        "currency": "EUR",
        "priceBasis": "net_ex_vat",
        "vatRate": VAT_RATE,
        "checkedAt": CHECKED_AT,
        "summary": {
            "totalProducts": len(products),
            "pricedProducts": priced_count,
            "quoteOnlyProducts": quote_count,
            "totalVerifiedPriceEntries": total_entries,
        },
        "products": products,
    }

    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH}")
    print(
        f"Products: {len(products)} total | {priced_count} priced | {quote_count} quote-only | {total_entries} verified price entries"
    )
    for prod in products:
        cnt = sum(len(v["entries"]) for v in prod.get("variants", []))
        status = f"OK ({len(prod['variants'])} variants, {cnt} entries)" if prod["hasPublicPrices"] else "NO PUBLIC PRICE (quote-only)"
        print(f"  - {prod['id']:22s} | {prod['name']:22s} | {status}")


if __name__ == "__main__":
    main()
