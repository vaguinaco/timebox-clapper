"""Genera la librería de footprints TCB para KiCad 10."""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(ROOT, "footprints", "TCB.pretty")


def pad(number, x, y, shape="circle", size=1.7, drill=1.0):
    return f"""  (pad "{number}" thru_hole {shape}
    (at {x} {y})
    (size {size} {size})
    (drill {drill})
    (layers "*.Cu" "*.Mask")
  )"""


def write_footprint(name, description, width, height, pads, tags=""):
    lines = []
    lines.append(f'(footprint "{name}"')
    lines.append("  (version 20260206)")
    lines.append('  (generator "opencode")')
    lines.append('  (layer "F.Cu")')
    lines.append(f'  (descr "{description}")')
    lines.append(f'  (tags "{tags}")')
    lines.append("  (attr through_hole)")
    lines.append(
        f'  (property "Reference" "J1"\n'
        f"    (at 0 {-height / 2 - 2} 0)\n"
        f'    (layer "F.SilkS")\n'
        f"    (effects (font (size 1 1) (thickness 0.15)))\n"
        f"  )"
    )
    lines.append(
        f'  (property "Value" "{name}"\n'
        f"    (at 0 {height / 2 + 2} 0)\n"
        f'    (layer "F.Fab")\n'
        f"    (effects (font (size 1 1) (thickness 0.15)))\n"
        f"  )"
    )
    # Contorno en F.Fab (la serigrafía se reserva para referencias)
    x1, x2 = -width / 2, width / 2
    y1, y2 = -height / 2, height / 2
    for a, b, c, d in [
        (x1, y1, x2, y1),
        (x2, y1, x2, y2),
        (x2, y2, x1, y2),
        (x1, y2, x1, y1),
    ]:
        lines.append(
            f"  (fp_line\n"
            f"    (start {a} {b})\n"
            f"    (end {c} {d})\n"
            f"    (stroke (width 0.12) (type solid))\n"
            f'    (layer "F.Fab")\n'
            f"  )"
        )
    for number, x, y, shape in pads:
        lines.append(pad(number, x, y, shape))
    lines.append(")")
    os.makedirs(LIB, exist_ok=True)
    path = os.path.join(LIB, name + ".kicad_mod")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("escrito", path)


def main():
    # ESP32-C3 SuperMini: 2 filas de 8, 2.54 mm, 15.24 mm entre filas.
    esp = []
    left = ["1", "2", "3", "4", "5", "6", "7", "8"]
    right = ["9", "10", "11", "12", "13", "14", "15", "16"]
    for i, n in enumerate(left):
        esp.append((n, -7.62, 8.89 - i * 2.54, "rect" if i == 0 else "circle"))
    for i, n in enumerate(right):
        esp.append((n, 7.62, 8.89 - i * 2.54, "circle"))
    write_footprint(
        "ESP32-C3_SuperMini",
        "ESP32-C3 SuperMini, 2x8 pads 2.54 mm, filas a 15.24 mm",
        22.5,
        18.0,
        esp,
        "ESP32 C3 SuperMini",
    )

    ds = [(str(i + 1), -6.35 + i * 2.54, -9.5, "rect" if i == 0 else "circle") for i in range(6)]
    write_footprint(
        "DS3231_Module",
        "Modulo DS3231 RTC, 1x6 pines 2.54 mm",
        38.0,
        22.0,
        ds,
        "DS3231 RTC",
    )

    oled = [(str(i + 1), -3.81 + i * 2.54, -12.0, "rect" if i == 0 else "circle") for i in range(4)]
    write_footprint(
        "OLED_SSD1306_4P",
        "Modulo OLED SSD1306 0.96 pulgadas, 1x4 pines 2.54 mm",
        27.3,
        27.8,
        oled,
        "OLED SSD1306",
    )

    tp = [
        ("1", -2.54, -4.5, "rect"),
        ("2", 0.0, -4.5, "circle"),
        ("3", 2.54, -4.5, "circle"),
        ("4", -2.54, 4.5, "circle"),
        ("5", 0.0, 4.5, "circle"),
        ("6", 2.54, 4.5, "circle"),
    ]
    write_footprint(
        "TP4056_Module",
        "Modulo TP4056, 2x3 pines 2.54 mm",
        28.0,
        17.0,
        tp,
        "TP4056 LiPo charger",
    )

    trs = [
        ("1", -2.54, 0, "rect"),
        ("2", 0, 0, "circle"),
        ("3", 2.54, 0, "circle"),
    ]
    write_footprint(
        "TRS_Jack_3P",
        "Salida TRS 3.5 mm, 3 pines 2.54 mm",
        12.0,
        10.0,
        trs,
        "TRS jack LTC",
    )

    bnc = [
        ("1", -2.54, 0, "rect"),
        ("2", 2.54, 0, "circle"),
    ]
    write_footprint(
        "BNC_Connector_2P",
        "BNC de panel, centro y malla, 2 pines 2.54 mm",
        8.0,
        8.0,
        bnc,
        "BNC LTC",
    )

    sw = [
        ("1", -2.54, 0, "rect"),
        ("2", 2.54, 0, "circle"),
    ]
    write_footprint(
        "Switch_2P",
        "Interruptor SPST, 2 pines 2.54 mm",
        10.0,
        6.0,
        sw,
        "switch power",
    )

    lipo = [
        ("1", -1.0, 0, "rect"),
        ("2", 1.0, 0, "circle"),
    ]
    write_footprint(
        "LiPo_JST_PH_2P",
        "Conector LiPo JST PH 2.0 mm, 2 pines",
        8.0,
        6.0,
        lipo,
        "LiPo battery",
    )
    # Pads JST PH mas pequenos
    path = os.path.join(LIB, "LiPo_JST_PH_2P.kicad_mod")
    text = open(path, encoding="utf-8").read()
    text = text.replace("(size 1.7 1.7)", "(size 1.2 1.2)").replace(
        "(drill 1.0)", "(drill 0.8)"
    )
    open(path, "w", encoding="utf-8").write(text)


if __name__ == "__main__":
    main()
