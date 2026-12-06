# Fabricación — PCB principal

Paquete listo para pedir la PCB principal de 92 × 62 mm.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `timecode-box-main-gerbers.zip` | Gerbers + drill + job file |
| `gerbers/` | 9 capas Gerber + `.gbrjob` (HASL, rev A) |
| `drill/` | Excellon PTH/NPTH + mapas de taladros |
| `step/timecode-box-main.step` | Modelo STEP para comprobar el encaje |
| `BOM.csv` | BOM agrupada |
| `assembly/timecode-box-main-pos.csv` | Posición de todos los footprints |
| `assembly/timecode-box-main-pos-smd.csv` | CPL solo SMD |
| `assembly/timecode-box-main.ipc356` | Netlist IPC-D-356 |
| `manufacturing-check.txt` | Salida de los chequeos de reglas |
| `assembly/README.md` | Notas de montaje |

## Especificación de la PCB

- **Dimensiones:** 92 × 62 mm (nominal; caja Gerber 92,1 × 62,1 por el ancho de
  la línea de contorno).
- **Capas:** 2 (F.Cu / B.Cu).
- **Material:** FR4, 1,6 mm, 1 oz de cobre.
- **Acabado:** HASL.
- **Máscara:** verde; serigrafía blanca.
- **Ruteo:** 124 pistas, 5 vías.
- **DRC:** 0 infracciones, 0 pads sin conectar.

## Chequeo contra reglas de fabricante

Valores reales del diseño:

| Regla | Valor real | Mínimo estándar JLCPCB/PCBWay |
| --- | --- | --- |
| Pista / espacio | 0,20 mm | 0,15 mm |
| Vía | 0,60 mm / taladro 0,30 mm | 0,60 / 0,30 mm |
| Anillo de vía | 0,15 mm | 0,13 mm |
| Taladro de pad mínimo | 0,80 mm | 0,30 mm |
| Anillo de pad mínimo | 0,20 mm | 0,13 mm |
| Separación entre taladros | 1,20 mm | 0,50 mm |
| Margen al borde | 0,50 mm | 0,30 mm |

**Resultado: OK** para capacidades estándar de 2 capas.

El archivo `.gbrjob` se ha ajustado a **HASL** y revisión **A**. Si el fabricante
pide otro acabado (ENIG, etc.), cámbialo en el pedido.

## Pedido

1. Sube `timecode-box-main-gerbers.zip` al fabricante.
2. Configura: 2 capas, 1,6 mm, FR4, 1 oz, HASL, máscara verde, silk blanco.
3. No se necesitan impedancias controladas ni taladros especiales.
4. Revisa la vista previa Gerber del fabricante antes de confirmar.

## Montaje

- La PCB está pensada para **módulos y headers through-hole**: ESP32-C3
  SuperMini, DS3231, TP4056, OLED remoto, LiPo, interruptor, TRS y BNC.
- `BOM.csv` incluye módulos, headers y pasivos.
- `timecode-box-main-pos-smd.csv` es el CPL de los pasivos SMD; los módulos y
  headers se sueldan a mano.
- El CPL está referido al origen de la PCB. Si un servicio de ensamblaje lo
  necesita, ajusta el origen al vértice inferior izquierdo.
- El STEP sirve para comprobar la altura de los módulos y el encaje en la
  carcasa carrier.

## Limitaciones

- No se incluyen los módulos (ESP32, DS3231, TP4056, LiPo, OLED): solo la PCB y
  los pasivos/headers.
- Los footprints de los módulos son headers genéricos; verifica el orden de
  pines antes de soldar.
- El BNC y el TRS de la PCB son headers; los conectores de panel se cablean.
- El STEP incluye los modelos 3D disponibles; algunos headers propios no tienen
  modelo y aparecen solo como pads.
