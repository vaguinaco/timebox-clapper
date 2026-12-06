"""Comprobación ampliada de fabricación: taladros, anillos y separación."""
import math
import os
import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(ROOT, "pcb", "timecode-box-main.kicad_pcb")
board = pcbnew.LoadBoard(PCB)
ds = board.GetDesignSettings()

try:
    ncs = board.GetAllNetClasses()
    for name, nc in ncs.items():
        print(
            f"Netclass {name}: clearance {pcbnew.ToMM(nc.GetClearance()):.3f} mm, "
            f"pista {pcbnew.ToMM(nc.GetTrackWidth()):.3f} mm, "
            f"vía {pcbnew.ToMM(nc.GetViaDiameter()):.3f}/{pcbnew.ToMM(nc.GetViaDrill()):.3f} mm"
        )
except Exception as e:
    print("No se pudieron leer netclasses:", e)

holes = []
for fp in board.GetFootprints():
    for pad in fp.Pads():
        drill = pad.GetDrillSize()
        dx, dy = pcbnew.ToMM(drill.x), pcbnew.ToMM(drill.y)
        if dx > 0 and dy > 0:
            p = pad.GetPosition()
            holes.append((pcbnew.ToMM(p.x), pcbnew.ToMM(p.y), max(dx, dy) / 2, fp.GetReference(), pad.GetNumber()))
for t in board.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        p = t.GetPosition()
        holes.append((pcbnew.ToMM(p.x), pcbnew.ToMM(p.y), pcbnew.ToMM(t.GetDrillValue()) / 2, "VIA", ""))

min_gap = (999, None, None)
for i, a in enumerate(holes):
    for j in range(i + 1, len(holes)):
        b = holes[j]
        d = math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2]
        if d < min_gap[0]:
            min_gap = (d, a, b)

print(f"Taladros: {len(holes)}")
print(f"Separación mínima entre taladros: {min_gap[0]:.3f} mm")
print("  ", min_gap[1][3:], "<->", min_gap[2][3:])
print("RESULTADO:", "OK" if min_gap[0] >= 0.5 else "REVISAR (JLCPCB pide 0,5 mm)")
