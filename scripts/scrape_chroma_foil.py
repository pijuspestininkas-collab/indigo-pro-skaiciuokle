#!/usr/bin/env python3
"""Resilient Chromaprint gold-foil net price scraper & MVP JSON exporter."""

from __future__ import annotations

import argparse
import csv
import io
import itertools
import json
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
MAP_PATH = ROOT_DIR / "data" / "foil_products_map.json"
RAW_DIR = ROOT_DIR / "data" / "raw"
OUT_DIR = ROOT_DIR / "data"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)


def load_products_map(path: Path = MAP_PATH) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def canonical_params(params: dict[str, Any]) -> dict[str, str]:
    """Return sorted dict dropping None values so query/checkpoint keys are canonical."""
    return {
        k: str(params[k])
        for k in sorted(params.keys())
        if params[k] is not None and params[k] != ""
    }


def make_combo_key(params: dict[str, Any]) -> str:
    return urllib.parse.urlencode(canonical_params(params))


def generate_combinations(product_id: str, spec: dict[str, Any]) -> list[dict[str, str]]:
    """Generate all valid canonical parameter combinations for a product."""
    fixed = spec.get("fixed_params", {})
    attrs = spec.get("attributes", {})
    combos: list[dict[str, str]] = []

    if product_id in ("prod_13b", "prod_81_christmas"):
        fmt_key = "paperFormat" if "paperFormat" in attrs else "paperFormatFolded"
        for fmt, weight, color, fv in itertools.product(
            attrs[fmt_key],
            attrs["paperWeight"],
            attrs["color"],
            attrs["foil_varnish_pairs"],
        ):
            if color == "4-0" and fv["varnish"] == "uv-3d-selective-both-sides":
                continue
            p = {
                **fixed,
                fmt_key: fmt,
                "paperWeight": weight,
                "color": color,
                "foil": fv["foil"],
                "varnish": fv["varnish"],
            }
            combos.append(canonical_params(p))

    elif product_id == "prod_12":
        for fmt, weight, color, holes, fv in itertools.product(
            attrs["paperFormat"],
            attrs["paperWeight"],
            attrs["color"],
            attrs["holes"],
            attrs["foil_varnish_pairs"],
        ):
            if color == "4-0" and fv["varnish"] == "uv-3d-selective-both-sides":
                continue
            p = {
                **fixed,
                "paperFormat": fmt,
                "paperWeight": weight,
                "color": color,
                "holes": holes,
                "foil": fv["foil"],
                "varnish": fv["varnish"],
            }
            combos.append(canonical_params(p))

    elif product_id == "prod_14a":
        folding_pairs = attrs["folding_format_pairs"]
        for fp in folding_pairs:
            ftype = fp["foldingType"]
            for fmt, weight, color, fv in itertools.product(
                fp["formats"],
                attrs["paperWeight"],
                attrs["color"],
                attrs["foil_varnish_pairs"],
            ):
                p = {
                    **fixed,
                    "foldingType": ftype,
                    "paperFormatFolded": fmt,
                    "paperWeight": weight,
                    "color": color,
                    "foil": fv["foil"],
                    "varnish": fv["varnish"],
                }
                combos.append(canonical_params(p))

    elif product_id == "prod_13cards":
        for color, foil, env in itertools.product(
            attrs["color"],
            attrs["foil"],
            attrs["envelopeParchment"],
        ):
            p = {
                **fixed,
                "color": color,
                "foil": foil,
                "envelopeParchment": env,
            }
            combos.append(canonical_params(p))

    elif product_id == "prod_75lux":
        for fmt, weight, color, fv in itertools.product(
            attrs["folderFormat"],
            attrs["paperWeight"],
            attrs["color"],
            attrs["foil_varnish_pairs"],
        ):
            p = {
                **fixed,
                "folderFormat": fmt,
                "paperWeight": weight,
                "color": color,
                "foil": fv["foil"],
                "varnish": fv["varnish"],
            }
            combos.append(canonical_params(p))

    elif product_id == "prod_55lux":
        for fmt, weight, color, fv in itertools.product(
            attrs["planoFormat"],
            attrs["paperWeight"],
            attrs["color"],
            attrs["foil_varnish_pairs"],
        ):
            if color == "4-0" and fv["varnish"] == "uv-3d-selective-both-sides":
                continue
            p = {
                **fixed,
                "planoFormat": fmt,
                "paperWeight": weight,
                "color": color,
                "foil": fv["foil"],
                "varnish": fv["varnish"],
            }
            combos.append(canonical_params(p))

    else:
        raise ValueError(f"Unsupported product_id in generator: {product_id}")

    # Deduplicate while preserving order
    seen: set[str] = set()
    unique: list[dict[str, str]] = []
    for c in combos:
        k = make_combo_key(c)
        if k not in seen:
            seen.add(k)
            unique.append(c)
    return unique


def select_pilot_combinations(
    product_id: str, spec: dict[str, Any], all_combos: list[dict[str, str]], limit: int
) -> list[dict[str, str]]:
    """Put control points first and fill up to `limit` diverse combinations."""
    selected: list[dict[str, str]] = []
    seen_keys: set[str] = set()

    for cp in spec.get("control_points", []):
        cp_params = canonical_params(cp["params"])
        k = make_combo_key(cp_params)
        if k not in seen_keys:
            seen_keys.add(k)
            selected.append(cp_params)

    for c in all_combos:
        if len(selected) >= limit:
            break
        k = make_combo_key(c)
        if k not in seen_keys:
            seen_keys.add(k)
            selected.append(c)

    return selected[:limit]


def parse_csv_net_prices(csv_text: str) -> list[dict[str, Any]]:
    """Parse Chromaprint CSV price table keeping only volume and netPrice (EUR)."""
    data_lines: list[str] = []
    for raw_line in csv_text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("- ["):
            continue
        data_lines.append(line)

    if not data_lines:
        return []

    reader = csv.DictReader(io.StringIO("\n".join(data_lines)))
    tiers: list[dict[str, Any]] = []
    for row in reader:
        vol_raw = (row.get("volume") or "").strip()
        net_raw = (row.get("netPrice") or "").strip()
        if not vol_raw or not net_raw:
            continue
        net_clean = (
            net_raw.replace("EUR", "")
            .replace("eur", "")
            .replace("\u00a0", "")
            .replace(" ", "")
            .replace(",", ".")
            .strip()
        )
        tiers.append(
            {
                "volume": int(vol_raw),
                "netPrice": round(float(net_clean), 2),
            }
        )
    tiers.sort(key=lambda t: t["volume"])
    return tiers


def fetch_csv_with_retry(
    product_id: str,
    params: dict[str, str],
    max_retries: int = 5,
    timeout: int = 25,
) -> list[dict[str, Any]]:
    """Fetch CSV net prices with exponential backoff on HTTP 429 / 5xx / transient errors."""
    qs = urllib.parse.urlencode({**params, "currency": "EUR"})
    url = f"https://chromaprint.lt/api/catalog-service/products/{product_id}/csv/prices?{qs}"

    for attempt in range(max_retries + 1):
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "text/csv,text/plain,*/*",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status == 200:
                    body = resp.read().decode("utf-8", errors="replace")
                    return parse_csv_net_prices(body)
                raise urllib.error.HTTPError(
                    url, resp.status, f"Unexpected status {resp.status}", resp.headers, None
                )
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < max_retries:
                backoff = min(90.0, (2 ** attempt) * 3.0 + random.uniform(0.5, 2.0))
                print(
                    f"  [retry {attempt + 1}/{max_retries}] HTTP {e.code} -> sleeping {backoff:.1f}s",
                    flush=True,
                )
                time.sleep(backoff)
                continue
            if e.code in (400, 404, 422):
                return []
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if attempt < max_retries:
                backoff = min(90.0, (2 ** attempt) * 3.0 + random.uniform(0.5, 2.0))
                print(
                    f"  [retry {attempt + 1}/{max_retries}] Network error ({e}) -> sleeping {backoff:.1f}s",
                    flush=True,
                )
                time.sleep(backoff)
                continue
            raise
    return []


def load_checkpoint(raw_path: Path) -> dict[str, dict[str, Any]]:
    records: dict[str, dict[str, Any]] = {}
    if not raw_path.exists():
        return records
    with raw_path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                records[rec["key"]] = rec
            except (json.JSONDecodeError, KeyError):
                continue
    return records


def scrape_product(
    product_id: str,
    spec: dict[str, Any],
    pilot: bool = False,
    limit: int | None = None,
    min_delay: float = 1.2,
    max_delay: float = 1.8,
) -> dict[str, dict[str, Any]]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    raw_path = RAW_DIR / f"{product_id}.jsonl"
    existing = load_checkpoint(raw_path)

    all_combos = generate_combinations(product_id, spec)
    if pilot:
        target_limit = limit if limit is not None else 10
        combos = select_pilot_combinations(product_id, spec, all_combos, target_limit)
    elif limit is not None:
        combos = all_combos[:limit]
    else:
        combos = all_combos

    pending = [c for c in combos if make_combo_key(c) not in existing]
    print(
        f"[{product_id}] total_target={len(combos)} | cached={len(combos) - len(pending)} | pending={len(pending)}",
        flush=True,
    )

    if pending:
        with raw_path.open("a", encoding="utf-8") as f:
            for idx, params in enumerate(pending, start=1):
                key = make_combo_key(params)
                tiers = fetch_csv_with_retry(product_id, params)
                rec = {
                    "key": key,
                    "product_id": product_id,
                    "params": params,
                    "status": "ok" if tiers else "empty",
                    "tiers": tiers,
                    "fetched_at": datetime.now(timezone.utc).isoformat(),
                }
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                f.flush()
                existing[key] = rec

                sample_1000 = next(
                    (t["netPrice"] for t in tiers if t["volume"] == 1000),
                    tiers[0]["netPrice"] if tiers else None,
                )
                print(
                    f"  [{idx}/{len(pending)}] {key} -> {len(tiers)} tiers (sample={sample_1000})",
                    flush=True,
                )
                if idx < len(pending):
                    time.sleep(random.uniform(min_delay, max_delay))

    return existing


def export_product_json(
    product_id: str,
    spec: dict[str, Any],
    records: dict[str, dict[str, Any]],
) -> Path:
    """Export compact mobile-friendly JSON with array-based volumes & net prices."""
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    slug = spec["slug"]
    out_path = OUT_DIR / f"{slug}.json"

    valid_recs = [r for r in records.values() if r.get("status") == "ok" and r.get("tiers")]
    valid_recs.sort(key=lambda r: r["key"])

    # Determine canonical volume array if uniform across all valid items
    first_vols = [t["volume"] for t in valid_recs[0]["tiers"]] if valid_recs else []
    uniform_vols = all(
        [t["volume"] for t in r["tiers"]] == first_vols for r in valid_recs
    )

    items: list[dict[str, Any]] = []
    for r in valid_recs:
        if uniform_vols:
            items.append(
                {
                    "params": r["params"],
                    "prices": [t["netPrice"] for t in r["tiers"]],
                }
            )
        else:
            items.append(
                {
                    "params": r["params"],
                    "tiers": [[t["volume"], t["netPrice"]] for t in r["tiers"]],
                }
            )

    payload: dict[str, Any] = {
        "product_id": product_id,
        "slug": slug,
        "name_lt": spec["name_lt"],
        "name_source": spec.get("name_source"),
        "currency": "EUR",
        "price_basis": "net_ex_vat",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_variants": len(items),
        "attributes": spec.get("attributes", {}),
        "equivalent_weights_alias": spec.get("equivalent_weights_alias", {}),
    }
    if uniform_vols:
        payload["volumes"] = first_vols
    payload["items"] = items

    with out_path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    return out_path


def export_local_bundle(products: dict[str, Any]) -> Path:
    """Build optional file:// fallback bundle from exported JSON files."""
    bundle: dict[str, Any] = {}
    slugs = [spec["slug"] for spec in products.values()] + [
        "standartine-spauda",
        "3d-uv-lakavimas",
        "spaustuves-lt",
    ]
    for slug in slugs:
        json_path = OUT_DIR / f"{slug}.json"
        if json_path.exists():
            with json_path.open("r", encoding="utf-8") as f:
                bundle[slug] = json.load(f)
    bundle_path = OUT_DIR / "local-fallback-bundle.js"
    with bundle_path.open("w", encoding="utf-8") as f:
        f.write("window.INDIGO_MVP_BUNDLE = ")
        json.dump(bundle, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    return bundle_path


def verify_control_points(
    product_id: str,
    spec: dict[str, Any],
    records: dict[str, dict[str, Any]],
) -> bool:
    controls = spec.get("control_points", [])
    if not controls:
        return True

    ok = True
    print(f"\n=== Control Point Verification for {product_id} ===")
    for cp in controls:
        key = make_combo_key(cp["params"])
        rec = records.get(key)
        if not rec or rec.get("status") != "ok":
            print(f"  [FAIL] Missing record for {cp['description']} ({key})")
            ok = False
            continue
        actual = next(
            (t["netPrice"] for t in rec["tiers"] if t["volume"] == cp["volume"]),
            None,
        )
        expected = cp["expected_net_eur"]
        if actual == expected:
            print(
                f"  [PASS] {cp['description']}: expected={expected:.2f} EUR, actual={actual:.2f} EUR"
            )
        else:
            print(
                f"  [FAIL] {cp['description']}: expected={expected:.2f} EUR, actual={actual}"
            )
            ok = False
    return ok


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Scrape Chromaprint gold-foil net prices (EUR ex-VAT) and export compact JSON."
    )
    parser.add_argument("--product", help="Chromaprint product ID (e.g. prod_13b)")
    parser.add_argument("--all", action="store_true", help="Process all products in map sequentially")
    parser.add_argument("--pilot", action="store_true", help="Run pilot test (10 combos with control points)")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of combinations per product")
    parser.add_argument("--export-only", action="store_true", help="Skip HTTP scraping and only export JSON from raw jsonl")
    parser.add_argument("--min-delay", type=float, default=1.2, help="Min seconds delay between requests")
    parser.add_argument("--max-delay", type=float, default=1.8, help="Max seconds delay between requests")
    args = parser.parse_args()

    cfg = load_products_map()
    products = cfg["products"]

    if args.all:
        target_ids = list(products.keys())
    elif args.product:
        if args.product not in products:
            print(f"Unknown product '{args.product}'. Available: {list(products.keys())}", file=sys.stderr)
            return 2
        target_ids = [args.product]
    else:
        parser.print_help()
        return 2

    all_controls_ok = True
    for pid in target_ids:
        spec = products[pid]
        if args.export_only:
            records = load_checkpoint(RAW_DIR / f"{pid}.jsonl")
        else:
            records = scrape_product(
                pid,
                spec,
                pilot=args.pilot,
                limit=args.limit,
                min_delay=args.min_delay,
                max_delay=args.max_delay,
            )

        if not verify_control_points(pid, spec, records):
            all_controls_ok = False

        out_path = export_product_json(pid, spec, records)
        size_kb = out_path.stat().st_size / 1024.0
        print(f"Exported {out_path.relative_to(ROOT_DIR)} ({size_kb:.1f} KB)", flush=True)

    bundle_path = export_local_bundle(products)
    bundle_kb = bundle_path.stat().st_size / 1024.0
    print(f"Exported {bundle_path.relative_to(ROOT_DIR)} ({bundle_kb:.1f} KB)", flush=True)

    return 0 if all_controls_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
