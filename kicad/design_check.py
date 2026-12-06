"""Comprueba espesores, taladros y anillos contra reglas estándar de fabricante."""
import os
import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(ROOT, "pcb", "timecode-box-main.kicad_pcb")
board = pcbnew.LoadBoard(PCB)
ds = board.GetDesignSettings()

print("Ajustes actuales:")
for name in sorted(a for a in dir(ds) if "Min" in a or "Clearance" in a):
    try:
        val = getattr(ds, name)
        if isinstance(val, int):
            print(f"  {name}: {pcbnew.ToMM(val):.3f} mm")
    except Exception:
        pass

widths = set()
vias = set()
for t in board.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        w = pcbnew.ToMM(t.GetWidth(pcbnew.F_Cu))
        d = pcbnew.ToMM(t.GetDrillValue())
        vias.add((round(w, 3), round(d, 3)))
    else:
        widths.add(round(pcbnew.ToMM(t.GetWidth()), 3))

print("Pistas (mm):", sorted(widths))
print("Vías (diámetro, taladro) mm:", sorted(vias))

min_pad_drill = 999.0
min_annular = 999.0
for fp in board.GetFootprints():
    for pad in fp.Pads():
        if pad.GetAttribute() != pcbnew.PAD_ATTRIB_PTH:
            continue
        drill = pad.GetDrillSize()
        dx, dy = pcbnew.ToMM(drill.x), pcbnew.ToMM(drill.y)
        if dx > 0 and dy > 0:
            min_pad_drill = min(min_pad_drill, dx, dy)
            size = pad.GetSize()
            sx, sy = pcbnew.ToMM(size.x), pcbnew.ToMM(size.y)
            min_annular = min(min_annular, (sx - dx) / 2, (sy - dy) / 2)

min_via_drill = min((d for _, d in vias), default=0)
min_via_annular = min(((w - d) / 2 for w, d in vias), default=0)
print(f"Taladro mínimo de pads: {min_pad_drill:.3f} mm")
print(f"Anillo mínimo de pads: {min_annular:.3f} mm")
print(f"Taladro mínimo de vías: {min_via_drill:.3f} mm")
print(f"Anillo mínimo de vías: {min_via_annular:.3f} mm")

limits = {
    "pista_min": (min(widths), 0.15),
    "via_taladro_min": (min_via_drill, 0.30),
    "via_anillo_min": (min_via_annular, 0.13),
    "pad_taladro_min": (min_pad_drill, 0.30),
    "pad_anillo_min": (min_annular, 0.13),
}
print("\nContra JLCPCB/PCBWay estándar:")
ok = True
for name, (value, minimum) in limits.items():
    passed = value >= minimum
    ok = ok and passed
    print(f"  {name}: {value:.3f} >= {minimum:.3f} -> {'OK' if passed else 'FALLA'}")
print("RESULTADO:", "OK" if ok else "REVISAR")
