# Plano electrónico y conexiones

Documentación eléctrica del nodo esclavo: alimentación, I2C, RTC, OLED, LTC y
salidas TRS/BNC.

## Hojas

| Hoja | Archivo | Contenido |
| --- | --- | --- |
| 1/2 | [`esquema-conexiones.pdf`](esquema-conexiones.pdf) | Alimentación, USB-C, TP4056, LiPo, ESP32-C3, DS3231, OLED, red LTC y TRS/BNC pasiva |
| 2/2 | [`esquema-bnc-activa.pdf`](esquema-bnc-activa.pdf) | Driver BNC activo 75 Ω con OPA354/LMH6642 |

También están disponibles como SVG editable y PNG:

- [`esquema-conexiones.svg`](esquema-conexiones.svg) · [`esquema-conexiones.png`](esquema-conexiones.png)
- [`esquema-bnc-activa.svg`](esquema-bnc-activa.svg) · [`esquema-bnc-activa.png`](esquema-bnc-activa.png)

![Hoja 1 · conexiones principales](esquema-conexiones.png)

![Hoja 2 · BNC activa](esquema-bnc-activa.png)

## Tabla pin a pin

La referencia completa, componente por componente, está en
[`conexiones-pin-a-pin.md`](conexiones-pin-a-pin.md). Incluye alimentación,
I2C, TRS, BNC pasiva, BNC activa, pinout del OPA354 y comprobaciones previas.

## Resumen de alimentación

```text
LiPo 3.7 V ── B+/B− ── TP4056 ── OUT+ ── interruptor ── ESP32 5V
USB-C 5 V  ── IN+/IN− ─┘         OUT− ──────────────── GND
```

- El interruptor va en serie con `OUT+`, no en la masa.
- El TP4056 sigue cargando la batería aunque el interruptor esté apagado.
- `+5V_TP` y `+5V_SW` son la tensión de la batería (3,0–4,2 V), no 5 V
  regulados. El pin `5V` del ESP32-C3 alimenta su regulador de 3,3 V.
- El ESP32-C3 regula `3V3` para DS3231, OLED y, si se monta, el op-amp de la
  BNC activa.
- No alimentes el ESP32 por su USB-C y por el TP4056 a la vez.
- Opcional: fusible rearmable de 1 A en serie con la batería.

## I2C

| Señal | ESP32-C3 | DS3231 | OLED |
| --- | --- | --- | --- |
| SDA | GPIO8 | SDA | SDA |
| SCL | GPIO9 | SCL | SCL |
| VCC | 3V3 | VCC | VCC |
| GND | GND | GND | GND |

- DS3231 en `0x68`; OLED en `0x3C`.
- Una sola pareja de pull-ups de **4,7 kΩ a 3,3 V**. Si ambos módulos ya las
  traen, no añadas más.
- El módulo DS3231 ZS-042 tiene un circuito de carga para LIR2032. Con CR2032,
  elimina o corta la resistencia de carga.
- GPIO8/GPIO9 son pines de strapping: evita pull-downs fuertes.

## Salida LTC

### TRS 3,5 mm (principal)

```text
GPIO3 ── C1 10 µF ── R1 470 Ω ──┬── TIP
                                 └── R2 220 Ω ── GND
SLEEVE ── GND
RING ── NC
```

Nivel: ~1,05 Vpp en alta impedancia, ~0,84 Vpp con 600 Ω y ~0,35 Vpp con 75 Ω.

### BNC pasiva (alta impedancia)

```text
GPIO3 ── C2 10 µF ── R3 470 Ω ──┬── BNC centro
                                 └── R4 220 Ω ── GND
BNC malla ── GND
```

Solo para entradas ≥10 kΩ. Para 75 Ω usa la hoja 2.

### BNC activa 75 Ω (opcional)

Driver con OPA354/LMH6642 a 3,3 V. Resumen:

- Entrada atenuada `10 kΩ / 4,3 kΩ`, acoplada y polarizada a VBIAS.
- Ganancia ×2 con `Rf = Rg = 100 kΩ`.
- Salida `C4 220 µF + Rs 47 Ω + Rp 160 Ω`.
- Nivel: ~1,03 Vpp con 75 Ω y ~1,53 Vpp en alta impedancia.
- Pinout OPA354 SOT-23-5: 1 OUT, 2 V−, 3 +IN, 4 −IN, 5 V+.

No montes la red pasiva y la activa en el mismo conector BNC.

## Advertencias

- **LiPo:** no cargar sin supervisión; usar batería con protección y respetar
  polaridad. El TP4056 debe ser la versión con protección (DW01 o equivalente).
- **CR2032:** no cargar. Revisa el módulo DS3231 antes de usarlo.
- **USB-C:** si usas un receptáculo desnudo, añade 5,1 kΩ en CC1 y CC2 a GND.
- **Nivel LTC:** empieza con atenuación alta y sube; no superes ~2 Vpp sin
  comprobar el equipo.
- **BNC activa:** es una especificación de diseño; mide el nivel y valida el
  bloqueo de la cámara antes de usarla en rodaje.
- **Ruteo:** SDA/SCL con cable corto y apantallado; LTC con coaxil de 75 Ω;
  masa común en un solo punto.

## Comprobaciones previas

1. Continuidad de GND en todos los módulos y conectores.
2. `+3V3` solo en VCC/V+, nunca en SDA/SCL.
3. Polaridad de la LiPo y del CR2032.
4. Interruptor en `+5V_TP`, no en GND.
5. Una sola pareja de pull-ups I2C.
6. Sin cortos entre `+5V_SW`, `+3V3` y `GND`.
7. Centro de TRS/BNC sin continua (0 V).
