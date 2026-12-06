"""Genera el netlist y la PCB base del driver BNC activo 75 ohm."""
import csv
import os
import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))
KICAD_SHARE = os.path.join(
    os.environ["LOCALAPPDATA"], "Programs", "KiCad", "10.0", "share", "kicad"
)
FP_LIBS = os.path.join(KICAD_SHARE, "footprints")
TCB_LIB = os.path.join(ROOT, "footprints", "TCB.pretty")
PCB_OUT = os.path.join(ROOT, "pcb", "timecode-box-bnc-active.kicad_pcb")
NET_OUT = os.path.join(ROOT, "netlist", "timecode-box-bnc-active.net")
CSV_OUT = os.path.join(ROOT, "netlist", "timecode-box-bnc-active.csv")

NETS = [
    "GND",
    "+3V3",
    "LTC",
    "LTC_AC",
    "LTC_ATT",
    "INP",
    "VBIAS",
    "FB",
    "OUT_OP",
    "OUT_AC",
    "BNC_OUT",
]

COMPONENTS = [
    ("J1", "LTC/3V3/GND input", "Connector_PinHeader_2.54mm", "PinHeader_1x03_P2.54mm_Vertical", -17, -13, 0, {"1": "LTC", "2": "+3V3", "3": "GND"}),
    ("J2", "BNC output", "TCB", "BNC_Connector_2P", 19, 0, 0, {"1": "BNC_OUT", "2": "GND"}),
    ("U1", "OPA354", "Package_TO_SOT_SMD", "SOT-23-5", 0, 0, 0, {"1": "OUT_OP", "2": "GND", "3": "INP", "4": "FB", "5": "+3V3"}),
    ("R1", "10k", "Resistor_SMD", "R_0805_2012Metric", -14, -4, 0, {"1": "LTC_AC", "2": "LTC_ATT"}),
    ("R2", "4.3k", "Resistor_SMD", "R_0805_2012Metric", -10, -9, 0, {"1": "LTC_ATT", "2": "GND"}),
    ("R3", "100k", "Resistor_SMD", "R_0805_2012Metric", -3, -4, 0, {"1": "INP", "2": "VBIAS"}),
    ("R4", "4.7k", "Resistor_SMD", "R_0805_2012Metric", 0, 15, 0, {"1": "+3V3", "2": "VBIAS"}),
    ("R5", "4.7k", "Resistor_SMD", "R_0805_2012Metric", 5, 15, 0, {"1": "VBIAS", "2": "GND"}),
    ("Rf", "100k", "Resistor_SMD", "R_0805_2012Metric", 6, -7, 0, {"1": "OUT_OP", "2": "FB"}),
    ("Rg", "100k", "Resistor_SMD", "R_0805_2012Metric", 10, -7, 0, {"1": "FB", "2": "VBIAS"}),
    ("Rs", "47R", "Resistor_SMD", "R_0805_2012Metric", 10, 0, 0, {"1": "OUT_AC", "2": "BNC_OUT"}),
    ("Rp", "160R", "Resistor_SMD", "R_0805_2012Metric", 13, 6, 0, {"1": "BNC_OUT", "2": "GND"}),
    ("C1", "10uF", "Capacitor_SMD", "C_1206_3216Metric", -14, 1, 0, {"1": "LTC", "2": "LTC_AC"}),
    ("C2", "100uF", "Capacitor_THT", "CP_Radial_D6.3mm_P2.50mm", -8, 6, 0, {"1": "LTC_ATT", "2": "INP"}),
    ("C3", "10uF", "Capacitor_SMD", "C_1206_3216Metric", 10, 15, 0, {"1": "VBIAS", "2": "GND"}),
    ("C4", "220uF", "Capacitor_THT", "CP_Radial_D6.3mm_P2.50mm", 6, 8, 0, {"1": "OUT_OP", "2": "OUT_AC"}),
    ("C5", "100nF", "Capacitor_SMD", "C_0805_2012Metric", -6, 11, 0, {"1": "+3V3", "2": "GND"}),
    ("C6", "10uF", "Capacitor_SMD", "C_1206_3216Metric", -2, 11, 0, {"1": "+3V3", "2": "GND"}),
]

MOUNTING = []


def load_footprint(lib, name):
    if lib == "TCB":
        path = TCB_LIB
    else:
        path = os.path.join(FP_LIBS, lib + ".pretty")
    fp = pcbnew.FootprintLoad(path, name)
    if fp is None:
        raise RuntimeError(f"No se pudo cargar {lib}:{name}")
    return fp


def build_pcb():
    os.makedirs(os.path.dirname(PCB_OUT), exist_ok=True)
    board = pcbnew.BOARD()
    board.SetFileName(PCB_OUT)

    netmap = {}
    for name in NETS:
        net = pcbnew.NETINFO_ITEM(board, name)
        board.Add(net)
        netmap[name] = net

    for ref, value, lib, fpname, x, y, angle, padnets in COMPONENTS:
        fp = load_footprint(lib, fpname)
        fp.SetReference(ref)
        fp.SetValue(value)
        fp.SetPosition(pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y)))
        if angle:
            fp.SetOrientationDegrees(angle)
        if ref[0] in ("R", "C"):
            fp.Reference().SetVisible(False)
            fp.Value().SetVisible(False)
        board.Add(fp)
        for pad in fp.Pads():
            n = pad.GetNumber()
            if n in padnets:
                pad.SetNet(netmap[padnets[n]])

    for ref, x, y in MOUNTING:
        fp = load_footprint("MountingHole", "MountingHole_2.7mm_M2.5")
        fp.SetReference(ref)
        fp.SetValue("M2.5")
        fp.SetPosition(pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y)))
        board.Add(fp)

    corners = [(-25, -20), (25, -20), (25, 20), (-25, 20), (-25, -20)]
    for (x1, y1), (x2, y2) in zip(corners, corners[1:]):
        shape = pcbnew.PCB_SHAPE(board)
        shape.SetShape(pcbnew.SHAPE_T_SEGMENT)
        shape.SetStart(pcbnew.VECTOR2I(pcbnew.FromMM(x1), pcbnew.FromMM(y1)))
        shape.SetEnd(pcbnew.VECTOR2I(pcbnew.FromMM(x2), pcbnew.FromMM(y2)))
        shape.SetLayer(pcbnew.Edge_Cuts)
        shape.SetWidth(pcbnew.FromMM(0.1))
        board.Add(shape)

    pcbnew.SaveBoard(PCB_OUT, board)
    print("PCB:", PCB_OUT)


def write_netlist():
    os.makedirs(os.path.dirname(NET_OUT), exist_ok=True)
    lines = []
    lines.append('(export (version "E")')
    lines.append("  (design")
    lines.append('    (source "timecode-box-bnc-active.kicad_pcb")')
    lines.append('    (date "2026-12-06")')
    lines.append('    (tool "opencode")')
    lines.append("  )")
    lines.append("  (components")
    for ref, value, lib, fpname, x, y, angle, padnets in COMPONENTS:
        lines.append(f'    (comp (ref "{ref}")')
        lines.append(f'      (value "{value}")')
        lines.append(f'      (footprint "{lib}:{fpname}")')
        lines.append(f'      (libsource (lib "{lib}") (part "{fpname}"))')
        lines.append('      (sheetpath (names "/") (tstamps "/"))')
        lines.append("    )")
    for ref, x, y in MOUNTING:
        lines.append(f'    (comp (ref "{ref}")')
        lines.append('      (value "MountingHole M2.5")')
        lines.append('      (footprint "MountingHole:MountingHole_2.7mm_M2.5")')
        lines.append('      (libsource (lib "MountingHole") (part "MountingHole_2.7mm_M2.5"))')
        lines.append('      (sheetpath (names "/") (tstamps "/"))')
        lines.append("    )")
    lines.append("  )")
    lines.append("  (nets")
    for code, name in enumerate(NETS, start=1):
        nodes = []
        for ref, value, lib, fpname, x, y, angle, padnets in COMPONENTS:
            for pin, netname in padnets.items():
                if netname == name:
                    nodes.append((ref, pin))
        if not nodes:
            continue
        lines.append(f'    (net (code "{code}") (name "{name}")')
        for ref, pin in nodes:
            lines.append(f'      (node (ref "{ref}") (pin "{pin}"))')
        lines.append("    )")
    lines.append("  )")
    lines.append(")")
    with open(NET_OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("NET:", NET_OUT)

    with open(CSV_OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["net", "ref", "pin", "value", "footprint"])
        for ref, value, lib, fpname, x, y, angle, padnets in COMPONENTS:
            for pin, netname in padnets.items():
                w.writerow([netname, ref, pin, value, f"{lib}:{fpname}"])
    print("CSV:", CSV_OUT)


if __name__ == "__main__":
    write_netlist()
    build_pcb()
