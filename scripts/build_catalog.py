#!/usr/bin/env python3
"""Build a compact DUPLO catalog JSON from Rebrickable CSV downloads.

Data source: Rebrickable free catalog downloads (https://rebrickable.com/downloads),
used with attribution. Downloads are refreshed at most once a day by design:
this script only reads the local copies in ../data/.
"""
import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "public" / "catalog.json"
ROOT_THEME_NAME = "Duplo"


def rows(name):
    with gzip.open(DATA / f"{name}.csv.gz", "rt", newline="", encoding="utf-8") as fh:
        yield from csv.DictReader(fh)


def main():
    themes = {int(r["id"]): r for r in rows("themes")}
    root_ids = [tid for tid, t in themes.items() if t["name"] == ROOT_THEME_NAME and not t["parent_id"]]
    assert root_ids, "Duplo root theme not found"
    # All descendant themes of the Duplo root.
    children = defaultdict(list)
    for tid, t in themes.items():
        if t["parent_id"]:
            children[int(t["parent_id"])].append(tid)
    duplo_themes, stack = set(), list(root_ids)
    while stack:
        tid = stack.pop()
        if tid not in duplo_themes:
            duplo_themes.add(tid)
            stack.extend(children[tid])

    sets = {}
    for r in rows("sets"):
        if int(r["theme_id"]) in duplo_themes and int(r["num_parts"]) > 0:
            sets[r["set_num"]] = {
                "num": r["set_num"],
                "name": r["name"],
                "year": int(r["year"]),
                "theme": themes[int(r["theme_id"])]["name"],
                "numParts": int(r["num_parts"]),
                "img": r["img_url"],
                "parts": [],
            }

    # Latest inventory version per set.
    inv_for_set = {}
    for r in rows("inventories"):
        if r["set_num"] in sets:
            version = int(r["version"])
            if r["set_num"] not in inv_for_set or version > inv_for_set[r["set_num"]][0]:
                inv_for_set[r["set_num"]] = (version, int(r["id"]))
    set_for_inv = {inv: s for s, (_, inv) in inv_for_set.items()}

    part_names = {r["part_num"]: r["name"] for r in rows("parts")}
    colors = {
        int(r["id"]): {"name": r["name"], "rgb": r["rgb"]}
        for r in rows("colors")
    }

    used_parts, used_colors = {}, {}
    for r in rows("inventory_parts"):
        inv = int(r["inventory_id"])
        if inv not in set_for_inv or r["is_spare"] == "True":
            continue
        part, color, qty = r["part_num"], int(r["color_id"]), int(r["quantity"])
        sets[set_for_inv[inv]]["parts"].append(
            {"p": part, "c": color, "q": qty, "img": r["img_url"]}
        )
        used_parts[part] = part_names.get(part, part)
        if color in colors:
            used_colors[color] = colors[color]

    # Drop sets without a usable inventory.
    sets = {k: v for k, v in sets.items() if v["parts"]}
    for s in sets.values():
        s["parts"].sort(key=lambda x: (x["p"], x["c"]))

    catalog = {
        "source": "Rebrickable (rebrickable.com/downloads)",
        "sets": sorted(sets.values(), key=lambda s: (-s["year"], s["num"])),
        "partNames": used_parts,
        "colors": {str(k): v for k, v in used_colors.items()},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(catalog['sets'])} sets, {len(used_parts)} parts, {len(used_colors)} colors")
    print(f"wrote {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)")
    for probe in ("10914-1", "10473-1"):
        s = sets.get(probe)
        print(probe, "->", s["name"], len(s["parts"]), "inventory lines" if s else "MISSING")


if __name__ == "__main__":
    main()
