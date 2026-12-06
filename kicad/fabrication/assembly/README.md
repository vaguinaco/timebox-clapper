# Montaje — PCB principal

## BOM / CPL

- `../BOM.csv`: BOM agrupada (cantidad, referencias, valor, footprint).
- `timecode-box-main-pos.csv`: posición de todos los footprints.
- `timecode-box-main-pos-smd.csv`: CPL solo de pasivos SMD.
- `timecode-box-main.ipc356`: netlist IPC-D-356.

Los módulos y headers son through-hole: se sueldan a mano. El CPL SMD solo
incluye resistencias y condensadores.

## Orden de montaje

1. Suelda primero los pasivos SMD de la cara superior: R1–R4, C1–C4.
2. Suelda los headers:
   - J1 ESP32-C3 SuperMini (2 × 8).
   - J2 DS3231 (1 × 6).
   - J3 OLED (1 × 4).
   - J4 TP4056 (2 × 3).
   - J5 LiPo JST PH (1 × 2).
   - J6 interruptor (1 × 2).
   - J7 TRS (1 × 3).
   - J8 BNC (1 × 2).
   - J9 entrada 5 V (1 × 2).
3. Monta los módulos y comprueba la orientación:
   - J1: USB arriba, pin 1 en 5V.
   - J2: VCC/GND/SDA/SCL/SQW/32K.
   - J3: GND/VCC/SCL/SDA; verifica el orden del OLED.
   - J4: IN+/IN−/B+/B−/OUT+/OUT−.
4. Conecta la LiPo y el interruptor.
5. Antes de encender, revisa continuidad de GND, polaridades y ausencia de
   cortos entre `+5V_SW`, `+3V3` y `GND`.

## Notas

- El CPL está referido al origen de la PCB; para un servicio de ensamblaje,
  desplaza el origen al vértice inferior izquierdo.
- El TP4056 debe ser la versión con protección y USB-C.
- No alimentes el ESP32 por USB y por el TP4056 a la vez.
- El OLED va en la tapa de la carcasa carrier y se conecta a J3 con 4 cables.
