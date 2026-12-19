#!/usr/bin/env python3
"""Build compact catalog JSON files from Rebrickable CSV downloads.

Data source: Rebrickable free catalog downloads (https://rebrickable.com/downloads),
used with attribution. This script only reads the local copies in ../data/
(refresh them at most once a day, per Rebrickable's terms).

Outputs (format v2, index-based to stay small):
  public/catalog.json      DUPLO only, loaded by default
  public/catalog-all.json  every LEGO set, loaded on demand by the app
"""
import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
PUBLIC = ROOT / "public"


def rows(name):
    with gzip.open(DATA / f"{name}.csv.gz", "rt", newline="", encoding="utf-8") as fh:
        yield from csv.DictReader(fh)


def load():
    themes = {int(r["id"]): r for r in rows("themes")}
    children = defaultdict(list)
    for tid, t in themes.items():
        if t["parent_id"]:
            children[int(t["parent_id"])].append(tid)
    duplo_root = [tid for tid, t in themes.items() if t["name"] == "Duplo" and not t["parent_id"]]
    duplo_themes, stack = set(), list(duplo_root)
    while stack:
        tid = stack.pop()
        if tid not in duplo_themes:
            duplo_themes.add(tid)
            stack.extend(children[tid])

    sets = {}
    for r in rows("sets"):
        if int(r["num_parts"]) > 0:
            sets[r["set_num"]] = {
                "num": r["set_num"], "name": r["name"], "year": int(r["year"]),
                "theme": themes[int(r["theme_id"])]["name"],
                "duplo": int(r["theme_id"]) in duplo_themes,
                "numParts": int(r["num_parts"]), "img": r["img_url"], "parts": [],
            }
    inv_for_set = {}
    for r in rows("inventories"):
        if r["set_num"] in sets:
            version = int(r["version"])
            if r["set_num"] not in inv_for_set or version > inv_for_set[r["set_num"]][0]:
                inv_for_set[r["set_num"]] = (version, int(r["id"]))
    set_for_inv = {inv: s for s, (_, inv) in inv_for_set.items()}
    part_names = {r["part_num"]: r["name"] for r in rows("parts")}
    colors = {int(r["id"]): {"name": r["name"], "rgb": r["rgb"]} for r in rows("colors")}
    for r in rows("inventory_parts"):
        inv = int(r["inventory_id"])
        if inv in set_for_inv and r["is_spare"] != "True":
            sets[set_for_inv[inv]]["parts"].append(
                (r["part_num"], int(r["color_id"]), int(r["quantity"]), r["img_url"]))
    sets = {k: v for k, v in sets.items() if v["parts"]}
    return sets, part_names, colors


def encode(selected, part_names, colors):
    """Index-based compact encoding; image URLs stored as suffixes."""
    part_index, parts, part_imgs, used_colors = {}, [], {}, {}
    out_sets = []
    for s in sorted(selected, key=lambda s: (-s["year"], s["num"])):
        lines = []
        for part, color, qty, img in sorted(s["parts"]):
            if part not in part_index:
                part_index[part] = len(parts)
                parts.append([part, part_names.get(part, part)])
            idx = part_index[part]
            lines.append([idx, color, qty])
            if img:
                part_imgs.setdefault(f"{idx}|{color}",
                                     img.split("/media/parts/", 1)[-1])
            if color in colors:
                used_colors[str(color)] = colors[color]
        out_sets.append({
            "num": s["num"], "name": s["name"], "year": s["year"],
            "theme": s["theme"], "duplo": s["duplo"], "numParts": s["numParts"],
            "img": s["img"].split("/media/sets/", 1)[-1], "parts": lines,
        })
    return {
        "v": 2, "source": "Rebrickable (rebrickable.com/downloads)",
        "sets": out_sets, "parts": parts, "partImgs": part_imgs,
        "colors": used_colors,
    }


def main():
    sets, part_names, colors = load()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    all_sets = sorted(sets.values(), key=lambda s: (-s["year"], s["num"]))
    third = (len(all_sets) + 2) // 3
    chunks = [all_sets[i:i + third] for i in range(0, len(all_sets), third)]
    # catalog-all is split in chunks: single files must stay under the
    # GitHub connector's 16 MiB snapshot limit.
    for filename, selected in (
        [("catalog.json", [s for s in sets.values() if s["duplo"]])] +
        [(f"catalog-all-{i + 1}.json", chunk) for i, chunk in enumerate(chunks)]
    ):
        catalog = encode(selected, part_names, colors)
        path = PUBLIC / filename
        raw = json.dumps(catalog, ensure_ascii=False, separators=(",", ":")).encode()
        path.write_bytes(raw)
        print(f"{filename}: {len(catalog['sets'])} sets, {len(catalog['parts'])} parts, "
              f"{len(raw)/1e6:.1f} MB raw, {len(gzip.compress(raw, 6))/1e6:.1f} MB gzipped")


if __name__ == "__main__":
    main()
