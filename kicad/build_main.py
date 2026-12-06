"""Genera el netlist KiCad y la base de PCB del Timecode Box."""
import csv
import os
import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))
KICAD_SHARE = os.path.join(
    os.environ["LOCALAPPDATA"], "Programs", "KiCad", "10.0", "share", "kicad"
)
FP_LIBS = os.path.join(KICAD_SHARE, "footprints")
TCB_LIB = os.path.join(ROOT, "footprints", "TCB.pretty")
PCB_OUT = os.path.join(ROOT, "pcb", "timecode-box-main.kicad_pcb")
NET_OUT = os.path.join(ROOT, "netlist", "timecode-box-main.net")
CSV_OUT = os.path.join(ROOT, "netlist", "timecode-box-main.csv")

NETS = [
    "GND",
    "+3V3",
    "+5V_TP",
    "+5V_SW",
    "VBAT+",
    "VBAT-",
    "USB_5V",
    "SDA",
    "SCL",
    "LTC",
    "LTC_AC",
    "LTC_OUT",
    "LTC_AC_BNC",
    "LTC_OUT_BNC",
]

COMPONENTS = [
    # ref, value, lib, footprint, x, y, angle, pad->net
    ("J1", "ESP32-C3 SuperMini", "TCB", "ESP32-C3_SuperMini", 24, -11, 0, {
        "1": "+5V_SW", "2": "GND", "3": "+3V3", "5": "LTC", "12": "SDA", "13": "SCL",
    }),
    ("J2", "DS3231 RTC", "TCB", "DS3231_Module", -20, 17, 0, {
        "1": "+3V3", "2": "GND", "3": "SDA", "4": "SCL",
    }),
    ("J3", "OLED header", "Connector_PinHeader_2.54mm", "PinHeader_1x04_P2.54mm_Vertical", -25, -15, 0, {
        "1": "GND", "2": "+3V3", "3": "SCL", "4": "SDA",
    }),
    ("J4", "TP4056", "TCB", "TP4056_Module", 22, 17, 0, {
        "1": "USB_5V", "2": "GND", "3": "VBAT+", "4": "VBAT-", "5": "+5V_TP", "6": "GND",
    }),
    ("J5", "LiPo 3.7V", "TCB", "LiPo_JST_PH_2P", -41, -8, 0, {
        "1": "VBAT+", "2": "VBAT-",
    }),
    ("J6", "Power switch", "TCB", "Switch_2P", -10, -27.5, 0, {
        "1": "+5V_TP", "2": "+5V_SW",
    }),
    ("J7", "TRS LTC out", "TCB", "TRS_Jack_3P", 41, 3.5, 0, {
        "1": "LTC_OUT", "3": "GND",
    }),
    ("J8", "BNC LTC out", "TCB", "BNC_Connector_2P", 41, 18, 0, {
        "1": "LTC_OUT_BNC", "2": "GND",
    }),
    ("J9", "USB 5V input", "Connector_PinHeader_2.54mm", "PinHeader_1x02_P2.54mm_Vertical", 5, 29, 180, {
        "1": "USB_5V", "2": "GND",
    }),
    ("R1", "470R", "Resistor_SMD", "R_0805_2012Metric", 24, 3, 0, {"1": "LTC", "2": "LTC_AC"}),
    ("R2", "220R", "Resistor_SMD", "R_0805_2012Metric", 28, 3, 0, {"1": "LTC_OUT", "2": "GND"}),
    ("C1", "10uF", "Capacitor_SMD", "C_1206_3216Metric", 24, 0, 0, {"1": "LTC", "2": "LTC_AC"}),
    ("R3", "470R", "Resistor_SMD", "R_0805_2012Metric", 20, 3, 0, {"1": "LTC", "2": "LTC_AC_BNC"}),
    ("R4", "220R", "Resistor_SMD", "R_0805_2012Metric", 20, 6, 0, {"1": "LTC_OUT_BNC", "2": "GND"}),
    ("C2", "10uF", "Capacitor_SMD", "C_1206_3216Metric", 30, 0, 0, {"1": "LTC", "2": "LTC_AC_BNC"}),
    ("C3", "10uF", "Capacitor_SMD", "C_1206_3216Metric", 8, -25, 0, {"1": "+3V3", "2": "GND"}),
    ("C4", "100nF", "Capacitor_SMD", "C_0805_2012Metric", 12, -25, 0, {"1": "+3V3", "2": "GND"}),
]

MOUNTING = [
    ("H1", -36, -22),
    ("H2", 36, -22),
    ("H4", 0, -27.5),
]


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
        if ref[0] in ("R", "C") or ref in ("J4", "J9"):
            fp.Reference().SetVisible(False)
            fp.Value().SetVisible(False)
        board.Add(fp)
        for pad in fp.Pads():
            n = pad.GetNumber()
            if n in padnets:
                pad.SetNet(netmap[padnets[n]])

    for ref, x, y in MOUNTING:
        fp = load_footprint("MountingHole", "MountingHole_3.2mm_M3")
        fp.SetReference(ref)
        fp.SetValue("M3")
        fp.SetPosition(pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y)))
        board.Add(fp)

    # Contorno 92 x 62 mm
    corners = [(-46, -31), (46, -31), (46, 31), (-46, 31), (-46, -31)]
    for (x1, y1), (x2, y2) in zip(corners, corners[1:]):
        shape = pcbnew.PCB_SHAPE(board)
        shape.SetShape(pcbnew.SHAPE_T_SEGMENT)
        shape.SetStart(pcbnew.VECTOR2I(pcbnew.FromMM(x1), pcbnew.FromMM(y1)))
        shape.SetEnd(pcbnew.VECTOR2I(pcbnew.FromMM(x2), pcbnew.FromMM(y2)))
        shape.SetLayer(pcbnew.Edge_Cuts)
        shape.SetWidth(pcbnew.FromMM(0.1))
        board.Add(shape)

    # Rótulos serigráficos desactivados: las referencias de los footprints
    # ya identifican cada módulo y así se evitan solapes de serigrafía.
    labels = []
    for label, x, y in labels:
        text = pcbnew.PCB_TEXT(board)
        text.SetText(label)
        text.SetPosition(pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y)))
        text.SetLayer(pcbnew.F_SilkS)
        text.SetTextSize(pcbnew.VECTOR2I(pcbnew.FromMM(1.0), pcbnew.FromMM(1.0)))
        text.SetTextThickness(pcbnew.FromMM(0.15))
        board.Add(text)

    pcbnew.SaveBoard(PCB_OUT, board)
    print("PCB:", PCB_OUT)


def write_netlist():
    os.makedirs(os.path.dirname(NET_OUT), exist_ok=True)
    lines = []
    lines.append('(export (version "E")')
    lines.append("  (design")
    lines.append('    (source "timecode-box-main.kicad_pcb")')
    lines.append('    (date "2026-12-06")')
    lines.append('    (tool "opencode")')
    lines.append("  )")
    lines.append("  (components")
    for ref, value, lib, fpname, x, y, angle, padnets in COMPONENTS:
        libname = "TCB" if lib == "TCB" else lib
        lines.append(f'    (comp (ref "{ref}")')
        lines.append(f'      (value "{value}")')
        lines.append(f'      (footprint "{lib}:{fpname}")')
        lines.append(f'      (libsource (lib "{libname}") (part "{fpname}"))')
        lines.append('      (sheetpath (names "/") (tstamps "/"))')
        lines.append("    )")
    for ref, x, y in MOUNTING:
        lines.append(f'    (comp (ref "{ref}")')
        lines.append('      (value "MountingHole M3")')
        lines.append('      (footprint "MountingHole:MountingHole_3.2mm_M3")')
        lines.append('      (libsource (lib "MountingHole") (part "MountingHole_3.2mm_M3"))')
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

    # CSV legible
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
