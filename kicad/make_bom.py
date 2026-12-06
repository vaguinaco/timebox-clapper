"""Genera un BOM agrupado para fabricación."""
import csv
import os
from collections import defaultdict

import build_main

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "fabrication", "BOM.csv")

groups = defaultdict(list)
meta = {}
for ref, value, lib, fpname, x, y, angle, padnets in build_main.COMPONENTS:
    key = (value, f"{lib}:{fpname}")
    groups[key].append(ref)
    meta[key] = (value, f"{lib}:{fpname}")
for ref, x, y in build_main.MOUNTING:
    key = ("MountingHole M3", "MountingHole:MountingHole_3.2mm_M3")
    groups[key].append(ref)
    meta[key] = key

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Qty", "References", "Value", "Footprint", "Notes"])
    for key in sorted(groups):
        value, fp = meta[key]
        refs = " ".join(sorted(groups[key]))
        w.writerow([len(groups[key]), refs, value, fp, ""])
print("BOM:", OUT)
