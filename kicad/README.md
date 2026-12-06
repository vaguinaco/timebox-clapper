# KiCad — netlist y base de PCB

Proyecto de partida para llevar el Timecode Box a una PCB. Incluye dos bases:

| Placa | Archivo | Tamaño | Componentes | Nets | Estado |
| --- | --- | --- | --- | --- | --- |
| Principal | `pcb/timecode-box-main.kicad_pcb` | 92 × 62 mm | 20 | 14 | 0 DRC · ruteada |
| BNC activa | `pcb/timecode-box-bnc-active.kicad_pcb` | 50 × 40 mm | 18 | 11 | 0 DRC · sin rutear |

La PCB principal está **ruteada** con Freerouting y no tiene pads sin conectar.
La placa BNC activa sigue siendo una base sin pistas: sus 29 conexiones pendientes
son las pistas que faltan, no violaciones de reglas.

![PCB principal · vista 3D](preview/pcb-preview-main-routed.png)

![PCB principal · vista 2D ruteada](preview/pcb-main-routed-2d.png)

![PCB BNC activa · vista 3D](preview/pcb-preview-active.png)

## Archivos

| Archivo | Contenido |
| --- | --- |
| `pcb/timecode-box-main.kicad_pcb` | PCB principal ruteada, 92 × 62 mm, 2 capas |
| `pcb/timecode-box-main.kicad_pro` | Proyecto KiCad y reglas de la PCB principal |
| `pcb/timecode-box-main.dsn` / `.ses` | Entrada y sesión de Freerouting |
| `pcb/timecode-box-bnc-active.kicad_pcb` | Base del driver BNC activo 75 Ω |
| `netlist/timecode-box-main.net` | Netlist KiCad (formato `export version E`) |
| `netlist/timecode-box-bnc-active.net` | Netlist KiCad del driver BNC |
| `netlist/*.csv` | Tabla net / ref / pin / valor / footprint |
| `footprints/TCB.pretty/` | Footprints propios de los módulos |
| `preview/` | Vistas 2D/3D y SVG de las placas |
| `fabrication/` | Gerbers, drill, STEP, BOM, CPL e IPC-356 |
| `reports/drc-main-routed.txt` | DRC de la PCB principal ruteada |
| `reports/drc-active.txt` | DRC de la base BNC activa |
| `make_footprints.py` | Genera la librería `TCB.pretty` |
| `build_main.py` | Genera netlist y PCB principal |
| `build_active.py` | Genera netlist y PCB BNC activa |
| `route_main.py` | Exporta DSN e importa la sesión SES de Freerouting |
| `design_check.py` / `fab_check.py` | Chequeos de pistas, vías, anillos y taladros |
| `make_bom.py` | Genera `fabrication/BOM.csv` |
| `validate_netlist.py` | Comprueba sintaxis, referencias, nets y CSV |

## Validación

- KiCad **10.0.8**.
- `kicad-cli pcb drc`: **0 infracciones** en ambas placas.
- PCB principal: **0 pads sin conectar**; ruteada con Freerouting.
- PCB principal: 124 pistas, 5 vías, 20 footprints, 92 × 62 mm.
- PCB BNC activa: 0 infracciones y 29 pads sin pistas (base sin rutear).
- Netlist principal: 20 componentes, 14 nets, 46 nodos.
- Netlist BNC activa: 18 componentes, 11 nets, 40 nodos.
- `validate_netlist.py`: paréntesis, referencias, correspondencia CSV/netlist y
  contraste de cada nodo con los pads reales de la PCB.
- Vistas 3D generadas con `kicad-cli pcb render` y 2D con export SVG.

## Fabricación

Paquete en [`fabrication/`](fabrication/README.md):

- [Gerbers + drill + job](fabrication/timecode-box-main-gerbers.zip).
- [STEP](fabrication/step/timecode-box-main.step).
- [BOM](fabrication/BOM.csv) · [CPL SMD](fabrication/assembly/timecode-box-main-pos-smd.csv) ·
  [IPC-356](fabrication/assembly/timecode-box-main.ipc356) ·
  [chequeo de reglas](fabrication/manufacturing-check.txt).

Chequeo contra reglas estándar JLCPCB/PCBWay:

| Regla | Real | Mínimo |
| --- | --- | --- |
| Pista / espacio | 0,20 mm | 0,15 mm |
| Vía / taladro | 0,60 / 0,30 mm | 0,60 / 0,30 mm |
| Anillo de vía | 0,15 mm | 0,13 mm |
| Taladro de pad | 0,80 mm | 0,30 mm |
| Anillo de pad | 0,20 mm | 0,13 mm |
| Taladro a taladro | 1,20 mm | 0,50 mm |
| Margen al borde | 0,50 mm | 0,30 mm |

**Resultado: OK.** El `.gbrjob` está en HASL, revisión A.

## Cómo abrir

1. Abre `pcb/timecode-box-main.kicad_pcb` directamente en KiCad 10.
2. La PCB principal ya está ruteada; revisa el ruteo y ajusta si quieres.
3. La PCB BNC activa está sin rutear; es una base para ese driver.
4. Los footprints propios están embebidos en la placa. Para editar la librería,
   añade `footprints/TCB.pretty` en **Preferences → Manage Footprint Libraries**
   o usa el `fp-lib-table` del proyecto.
5. El netlist `.net` sirve como referencia y para herramientas externas. No hay
   un `.kicad_sch` nativo: la fuente eléctrica es
   [`../electronics/conexiones-pin-a-pin.md`](../electronics/conexiones-pin-a-pin.md).

## Mapa de pines de los módulos

### J1 · ESP32-C3 SuperMini (2 × 8, 2,54 mm, filas a 15,24 mm)

| Pad | Señal | Pad | Señal |
| --- | --- | --- | --- |
| 1 | 5V | 9 | GPIO5 |
| 2 | GND | 10 | GPIO6 |
| 3 | 3V3 | 11 | GPIO7 |
| 4 | GPIO4 | 12 | GPIO8 / SDA |
| 5 | GPIO3 / LTC | 13 | GPIO9 / SCL |
| 6 | GPIO2 | 14 | GPIO10 |
| 7 | GPIO1 | 15 | GPIO20 |
| 8 | GPIO0 | 16 | GPIO21 |

La numeración sigue el orden físico de la fila con el USB arriba. Verifica la
serigrafía de tu SuperMini; hay clones con distinto orden.

### J2 · DS3231

| Pad | Señal |
| --- | --- |
| 1 | VCC |
| 2 | GND |
| 3 | SDA |
| 4 | SCL |
| 5 | SQW |
| 6 | 32K |

### J3 · OLED SSD1306

| Pad | Señal |
| --- | --- |
| 1 | GND |
| 2 | VCC |
| 3 | SCL |
| 4 | SDA |

Algunos módulos OLED usan el orden `GND/VCC/SDA/SCL`. Comprueba el tuyo antes de
conectar; el footprint es un header genérico.

### J4 · TP4056

| Pad | Señal |
| --- | --- |
| 1 | IN+ |
| 2 | IN− |
| 3 | B+ |
| 4 | B− |
| 5 | OUT+ |
| 6 | OUT− |

### Conectores

| Ref. | Pin | Señal |
| --- | --- | --- |
| J5 LiPo | 1 / 2 | VBAT+ / VBAT− |
| J6 Switch | 1 / 2 | +5V_TP / +5V_SW |
| J7 TRS | 1 / 2 / 3 | TIP / RING / SLEEVE |
| J8 BNC | 1 / 2 | Centro / Malla |
| J9 USB 5V | 1 / 2 | USB_5V / GND |

J9 es una entrada de 5 V de 2 pines. El conector USB-C real está en el módulo
TP4056; si quieres un USB-C en la propia PCB, añade el receptáculo y sus
resistencias CC de 5,1 kΩ.

## Nets principales

| Net | Uso |
| --- | --- |
| `GND` | Masa común |
| `+3V3` | DS3231, OLED, decoupling y BNC activa |
| `+5V_TP` | Salida del TP4056 antes del interruptor |
| `+5V_SW` | Alimentación conmutada al pin 5V del ESP32 |
| `VBAT+` / `VBAT-` | Batería al TP4056 |
| `USB_5V` | Entrada de carga |
| `SDA` / `SCL` | I2C |
| `LTC` | GPIO3 |
| `LTC_AC` | Después de C1 |
| `LTC_OUT` | Salida TRS |
| `LTC_AC_BNC` | Después de C2 |
| `LTC_OUT_BNC` | Salida BNC pasiva |

## Limitaciones importantes

- La PCB principal de **92 × 62 mm** encaja en la nueva carcasa carrier de
  [`cad/carrier/`](../cad/carrier/README.md), con 3 standoffs M3.
- El ruteo y el paquete de fabricación están generados; revisa la vista previa
  Gerber del fabricante antes de confirmar el pedido.
- El CPL está referido al origen de la PCB; para un servicio de ensamblaje hay
  que desplazar el origen al vértice inferior izquierdo.
- Los footprints de los módulos son headers genéricos. Confirma el orden físico
  de tu DS3231, OLED, TP4056 y SuperMini.
- El BNC y el TRS de la PCB son headers de 2/3 pines; los conectores de panel se
  cablean desde ahí.
- El netlist es independiente del `.kicad_sch`; no se ha generado un esquema
  nativo de KiCad. La referencia eléctrica es el plano de `electronics/`.
- La placa BNC activa es una base de 50 × 40 mm sin taladros de montaje y sin
  rutear.

## Regenerar

Con KiCad 10 instalado:

```powershell
$py = "$env:LOCALAPPDATA\Programs\KiCad\10.0\bin\python.exe"
cd kicad
& $py make_footprints.py
& $py build_main.py
& $py build_active.py
& $py validate_netlist.py
```

Ruteo de la PCB principal:

```powershell
& $py route_main.py export
& "C:\ruta\a\freerouting-cli.exe" -de pcb/timecode-box-main.dsn `
  -do pcb/timecode-box-main.ses -mp 100 -mt 8
& $py route_main.py import
```

DRC:

```powershell
$cli = "$env:LOCALAPPDATA\Programs\KiCad\10.0\bin\kicad-cli.exe"
& $cli pcb drc --output reports/drc-main-routed.txt --severity-all pcb/timecode-box-main.kicad_pcb
& $cli pcb drc --output reports/drc-active.txt --severity-all pcb/timecode-box-bnc-active.kicad_pcb
```

Vistas previas:

```powershell
& $cli pcb render --output preview/pcb-preview-main-routed.png --width 1600 --height 1000 `
  --side top --background opaque --quality high --rotate "-35,0,35" `
  pcb/timecode-box-main.kicad_pcb
& $cli pcb export svg --output preview/pcb-main-routed.svg `
  --layers "F.Cu,B.Cu,F.Silkscreen,Edge.Cuts" --mode-single `
  --page-size-mode 2 --fit-page-to-board --exclude-drawing-sheet `
  pcb/timecode-box-main.kicad_pcb
```
