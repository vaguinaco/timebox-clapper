# Conexiones pin a pin — Timecode Box

Tabla de referencia para montar el nodo esclavo. Las hojas gráficas son
[`esquema-conexiones.pdf`](esquema-conexiones.pdf) (hoja 1/2) y
[`esquema-bnc-activa.pdf`](esquema-bnc-activa.pdf) (hoja 2/2).

> Todas las masas van a un punto común. Usa cable apantallado o trenzado para
> SDA/SCL y coaxil de 75 Ω para BNC. No conectes el USB-C del ESP32 y el del
> TP4056 a la vez.

## 1. Alimentación y batería

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| LiPo + | TP4056 B+ | `VBAT+` | Batería 3,7 V; 4,2 V máximo |
| LiPo − | TP4056 B− | `VBAT−` / `GND` | Masa común |
| USB-C VBUS | TP4056 IN+ | `USB_5V` | 5 V de carga |
| USB-C GND | TP4056 IN− | `GND` | Masa común |
| TP4056 OUT+ | Interruptor IN | `+5V_TP` | Interruptor SPST ≥ 1 A |
| Interruptor OUT | ESP32-C3 5V | `+5V_SW` | Alimentación conmutada |
| TP4056 OUT− | GND | `GND` | Masa común |
| ESP32-C3 3V3 | DS3231 VCC | `+3V3` | 3,3 V regulados |
| ESP32-C3 3V3 | OLED VCC | `+3V3` | 3,3 V regulados |
| ESP32-C3 3V3 | U1 V+ (pin 5) | `+3V3` | Solo variante BNC activa |
| ESP32-C3 GND | GND | `GND` | Masa común |

> `+5V_TP` y `+5V_SW` son la **tensión de la batería conmutada** (3,0–4,2 V),
> no 5 V regulados. El pin `5V` del ESP32-C3 alimenta su regulador interno de
> 3,3 V. Opcional: añade un fusible rearmable de 1 A en serie con la batería.

**USB-C:** si usas un receptáculo desnudo, añade `5,1 kΩ` de CC1 a GND y de CC2
a GND. Si usas un módulo TP4056 con USB-C integrado, ya los incorpora. No
alimentes el ESP32 por su USB-C y por el TP4056 al mismo tiempo.

## 2. I2C: RTC y OLED

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| ESP32-C3 GPIO8 | DS3231 SDA | `SDA` | I2C datos |
| ESP32-C3 GPIO8 | OLED SDA | `SDA` | I2C datos |
| ESP32-C3 GPIO9 | DS3231 SCL | `SCL` | I2C reloj |
| ESP32-C3 GPIO9 | OLED SCL | `SCL` | I2C reloj |
| DS3231 SQW | — | `NC` | No conectar |
| DS3231 32K | — | `NC` | No conectar |

- Direcciones: DS3231 `0x68`, OLED `0x3C`.
- El bus necesita **una sola pareja de pull-ups de 4,7 kΩ a 3,3 V**. Muchos
  módulos ya las traen; si sumas dos parejas, la resistencia resultante baja.
- El DS3231 ZS-042 lleva un circuito de carga para LIR2032. Si usas **CR2032**,
  elimina o corta la resistencia de carga para no cargarla.
- GPIO8 y GPIO9 son pines de strapping del ESP32-C3. No añadas pull-downs
  fuertes; las pull-ups I2C mantienen el nivel alto al arrancar.

## 3. Salida LTC principal (TRS 3,5 mm)

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| ESP32-C3 GPIO3 | C1 + | `LTC` | Señal LTC 0–3,3 V |
| C1 − | R1 | `LTC` | C1 = 10 µF; + hacia GPIO3 |
| R1 | Nodo TRS | `LTC_OUT` | R1 = 470 Ω |
| Nodo TRS | R2 | `LTC_OUT` | R2 = 220 Ω |
| R2 | GND | `GND` | Divisor a masa |
| Nodo TRS | TRS TIP | `LTC_OUT` | Señal al cámara/grabadora |
| TRS SLEEVE | GND | `GND` | Masa |
| TRS RING | — | `NC` | Sin conectar |

Nivel aproximado: **1,05 Vpp** en alta impedancia, **0,84 Vpp** con 600 Ω y
**0,35 Vpp** con 75 Ω. Para 75 Ω usa la variante activa.

## 4. BNC pasiva (alta impedancia)

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| ESP32-C3 GPIO3 | C2 + | `LTC` | Comparte la señal del GPIO3 |
| C2 − | R3 | `LTC` | C2 = 10 µF; + hacia GPIO3 |
| R3 | Nodo BNC | `LTC_OUT_BNC` | R3 = 470 Ω |
| Nodo BNC | R4 | `LTC_OUT_BNC` | R4 = 220 Ω |
| R4 | GND | `GND` | Divisor a masa |
| Nodo BNC | BNC centro | `LTC_OUT_BNC` | Señal |
| BNC malla | GND | `GND` | Masa del conector |

Solo para entradas de **alta impedancia (≥10 kΩ)**. Con una entrada de 75 Ω el
nivel cae a ~0,35 Vpp y no es fiable; en ese caso usa la hoja 2.

## 5. BNC activa 75 Ω (opcional)

### Entrada y atenuador

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| ESP32-C3 GPIO3 | C1 + | `LTC` | C1 = 10 µF; + hacia GPIO3 |
| C1 − | R1 | `LTC` | R1 = 10 kΩ |
| R1 | Nodo A | `LTC_ATT` | Atenuación de entrada |
| Nodo A | R2 | `LTC_ATT` | R2 = 4,3 kΩ |
| R2 | GND | `GND` | Divisor |
| Nodo A | C2 − | `LTC_ATT` | C2 = 100 µF; − hacia nodo A |
| C2 + | U1 +IN (pin 3) | `LTC_ATT` | + hacia +IN, polarizado por VBIAS |
| U1 +IN (pin 3) | R3 | — | R3 = 100 kΩ |
| R3 | VBIAS | `VBIAS` | Polarización |

### Polarización y alimentación del op-amp

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| 3V3 | R4 | `+3V3` | R4 = 4,7 kΩ |
| R4 | VBIAS | `VBIAS` | Nodo de polarización |
| VBIAS | R5 | `VBIAS` | R5 = 4,7 kΩ |
| R5 | GND | `GND` | Divisor |
| VBIAS | C3 + | `VBIAS` | C3 = 10 µF; + hacia VBIAS |
| C3 − | GND | `GND` | Filtro de VBIAS |
| 3V3 | U1 V+ (pin 5) | `+3V3` | Alimentación |
| U1 V− (pin 2) | GND | `GND` | Alimentación |
| 3V3 | C5 / C6 | `+3V3` | C5 = 100 nF, C6 = 10 µF |
| C5 / C6 | GND | `GND` | Desacoplo junto a U1 |

### Realimentación

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| U1 OUT (pin 1) | Rf | `OUT_OP` | Rf = 100 kΩ |
| Rf | U1 −IN (pin 4) | `FB` | Ganancia ×2 |
| U1 −IN (pin 4) | Rg | `FB` | Rg = 100 kΩ |
| Rg | VBIAS | `VBIAS` | Referencia de ganancia |

### Salida y BNC

| Desde | Hasta | Net | Notas |
| --- | --- | --- | --- |
| U1 OUT (pin 1) | C4 + | `OUT_OP` | C4 = 220 µF; + hacia U1 |
| C4 − | Rs | — | Rs = 47 Ω |
| Rs | Nodo BNC | `BNC_OUT` | Red de salida |
| Nodo BNC | Rp | `BNC_OUT` | Rp = 160 Ω |
| Rp | GND | `GND` | Terminación |
| Nodo BNC | BNC centro | `BNC_OUT` | Señal |
| BNC malla | GND | `GND` | Masa |

Nivel: **~1,03 Vpp con 75 Ω** y **~1,53 Vpp en alta impedancia**. Ajusta Rp
(150–180 Ω) o R2 (3,9–4,7 kΩ) si necesitas afinar.

**Pinout OPA354 SOT-23-5:** 1 = OUT, 2 = V−, 3 = +IN, 4 = −IN, 5 = V+.
Verifica el pinout si usas LMH6642 u otro encapsulado.

## 6. Resumen por componente

### ESP32-C3 SuperMini / Zero

| Pin | Conexión |
| --- | --- |
| 5V | `+5V_SW` desde el interruptor |
| GND | `GND` común |
| 3V3 | DS3231 VCC, OLED VCC, U1 V+ (opcional) |
| GPIO8 | `SDA` |
| GPIO9 | `SCL` |
| GPIO3 | `LTC` |
| USB-C | Solo programación; no alimentar a la vez que el TP4056 |

### DS3231

| Pin | Conexión |
| --- | --- |
| VCC | `+3V3` |
| GND | `GND` |
| SDA | `SDA` |
| SCL | `SCL` |
| SQW | `NC` |
| 32K | `NC` |
| CR2032 | En el portapilas del módulo |

### OLED SSD1306 I2C

| Pin | Conexión |
| --- | --- |
| GND | `GND` |
| VCC | `+3V3` |
| SDA | `SDA` |
| SCL | `SCL` |

### TP4056

| Pin | Conexión |
| --- | --- |
| IN+ | `USB_5V` |
| IN− | `GND` |
| B+ | `VBAT+` |
| B− | `VBAT−` |
| OUT+ | `+5V_TP` → interruptor |
| OUT− | `GND` |

### Conectores

| Conector | Pin | Conexión |
| --- | --- | --- |
| TRS 3,5 mm | TIP | `LTC_OUT` |
| TRS 3,5 mm | RING | `NC` |
| TRS 3,5 mm | SLEEVE | `GND` |
| BNC pasiva | Centro | `LTC_OUT_BNC` |
| BNC pasiva | Malla | `GND` |
| BNC activa | Centro | `BNC_OUT` |
| BNC activa | Malla | `GND` |
| USB-C | VBUS | `USB_5V` |
| USB-C | GND | `GND` |
| USB-C | CC1 / CC2 | 5,1 kΩ a GND si es receptáculo desnudo |

## 7. Comprobaciones antes de encender

1. Continuidad de GND entre TP4056, ESP32, DS3231, OLED, TRS y BNC.
2. `+3V3` solo en VCC de DS3231/OLED y V+ del op-amp; nunca en el bus I2C.
3. `VBAT+` y `VBAT−` no invertidos en la LiPo.
4. Interruptor en serie con `+5V_TP`, no en la masa.
5. I2C con una sola pareja de pull-ups.
6. Sin cortos entre `+5V_SW`, `+3V3` y `GND`.
7. BNC/TRS sin continua: el centro debe quedar a 0 V.
