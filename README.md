# Timecode Box DIY — ESP32-C3 + BLE + LTC + Claqueta Digital

Sistema completo de timecode para rodaje: varias cajas esclavas ESP32-C3 generan
SMPTE LTC y se sincronizan por Bluetooth Low Energy desde una tablet Android que
actúa como claqueta digital y reloj maestro.

El proyecto está terminado en sus cuatro fases: firmware, protocolo BLE, PWA y
documentación. La única validación pendiente es con hardware físico real.

**Demo en vivo:** [https://vaguinaco.github.io/timebox-clapper/](https://vaguinaco.github.io/timebox-clapper/)

---

## Contenido

- [Características](#características)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Hardware necesario](#hardware-necesario)
- [Montaje y cableado](#montaje-y-cableado)
- [Firmware](#firmware)
- [Protocolo BLE](#protocolo-ble)
- [Claqueta digital (PWA)](#claqueta-digital-pwa)
- [Flujo de trabajo en rodaje](#flujo-de-trabajo-en-rodaje)
- [Calibración del nivel LTC](#calibración-del-nivel-ltc)
- [Solución de problemas](#solución-de-problemas)
- [Validación realizada](#validación-realizada)
- [Renders conceptuales](#renders-conceptuales)
- [CAD y plano mecánico](#cad-y-plano-mecánico)
- [Esquema eléctrico](#esquema-eléctrico)
- [KiCad: netlist y PCB ruteada](#kicad-netlist-y-pcb-ruteada)
- [Licencia](#licencia)

---

## Características

**Cajas esclavas (ESP32-C3)**

- Generación LTC por hardware RMT, sin *jitter* por las interrupciones de radio.
- 80 bits por fotograma con modulación Bi-Phase Mark y palabra de sincronización
  SMPTE.
- Velocidades: 23.976, 24, 25, 29.97 (DF/NDF), 30, 48 y 50 fps. En 48/50 fps se
  cuenta un par de fotogramas por codeword (24/25 direcciones por segundo), según
  SMPTE ST 12-1 §12.
- Sincronización programada (*scheduled jam-sync*): la trama `epoch` arranca en un
  instante futuro común a todas las cajas.
- RTC DS3231 con TCXO: mantiene la hora y el timecode aunque se desconecte la
  tablet.
- Servidor BLE GATT con nombre `TC-BOX-XX`, etiqueta persistente y estado en vivo.
- OLED 128×64 con nombre, estado BLE, FPS, timecode, temperatura y LTC.
- Salida LTC por jack de 3.5 mm, con variante opcional BNC pasiva o activa 75 Ω.

**Claqueta digital (PWA)**

- Timecode gigante a 60 Hz con `requestAnimationFrame`.
- Varillas animadas, destello de un fotograma, pitido de 1 kHz, congelación de 2 s
  y aumento automático de `TAKE`.
- Metadatos de rodaje editables y persistentes: `ROLL`, `SCENE`, `TAKE`,
  `PROD/TITLE`, `DIRECTOR`, `DOP` y `DATE`.
- Reloj maestro con hora de red (varias fuentes HTTP con CORS) y corrección por
  RTT; si no hay red, usa el reloj del sistema.
- Panel BLE para enlazar varias cajas, renombrarlas y lanzar `JAM SYNC ALL`.
- Pantalla completa, bloqueo de orientación y Wake Lock.
- Instalable como PWA y funcional sin conexión gracias al service worker.

---

## Estructura del repositorio

```text
codigo/
├── agents.md                     Especificación del proyecto
├── README.md                     Este documento
├── .gitignore
├── docs/                         Renders conceptuales
├── cad/                          CAD paramétrico, STL y plano mecánico
│   ├── build.js                  Fuente paramétrica Manifold (módulos)
│   ├── stl/                      Carcasa inferior y tapa
│   ├── plano-mecanico.pdf        Plano A3 1:1
│   ├── carrier/                  Variante para PCB de 92 × 62
│   └── README.md                 Notas de impresión y montaje
├── electronics/                  Esquema eléctrico y conexiones
│   ├── esquema-conexiones.pdf    Hoja 1/2: alimentación, I2C y LTC
│   ├── esquema-bnc-activa.pdf    Hoja 2/2: driver BNC 75 Ω
│   └── conexiones-pin-a-pin.md   Tabla completa de conexiones
├── kicad/                        Netlist y PCB ruteada
│   ├── pcb/                      Placas .kicad_pcb
│   ├── netlist/                  Netlists .net y CSV
│   ├── fabrication/              Gerbers, drill, STEP, BOM y CPL
│   └── README.md                 Mapa de pines y limitaciones
├── firmware/
│   ├── platformio.ini            Configuración de PlatformIO
│   ├── include/
│   └── src/
│       ├── main.cpp              Arranque, bucle y Jam-Sync
│       ├── config.h              Pines, UUIDs, tabla de FPS
│       ├── ltc_generator.h/.cpp  Motor SMPTE LTC por RMT
│       ├── rtc_manager.h/.cpp    DS3231
│       ├── ble_sync.h/.cpp       Servidor GATT y protocolo
│       └── oled_ui.h/.cpp        Interfaz OLED
└── tablet-clapper-app/
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── sw.js
    ├── manifest.json
    ├── package.json
    └── icons/
        ├── icon.svg
        ├── icon-maskable.svg
        ├── icon-192.png
        ├── icon-512.png
        └── icon-maskable-512.png
```

---

## Hardware necesario

Por cada caja esclava:

| Elemento | Cantidad | Notas |
| --- | --- | --- |
| ESP32-C3 SuperMini o Zero | 1 | Placa con USB-C y antena integrada |
| Módulo DS3231 | 1 | Imprescindible que sea DS3231 con TCXO; pila CR2032 |
| OLED SSD1306 0.96" | 1 | I2C, 128×64, dirección `0x3C` |
| TP4056 con protección | 1 | Módulo de carga LiPo con DW01 o equivalente |
| Batería LiPo 3.7 V | 1 | 500–2000 mAh según autonomía |
| Condensador 10 µF | 1 | Acoplamiento AC de la salida LTC |
| Resistencia 470 Ω | 1 | R1 del divisor (ejemplo) |
| Resistencia 220 Ω | 1 | R2 del divisor (ejemplo) |
| Jack TRS 3.5 mm | 1 | Salida LTC |
| BNC hembra de panel 75 Ω | 1 | Opcional; variante BNC |
| OPA354 o LMH6642 | 1 | Opcional; driver BNC de 75 Ω |
| Componentes BNC | — | Ver BOM de la variante BNC |
| Interruptor | 1 | Corte de batería |
| Caja / soporte | 1 | Impresa en 3D o comercial |

Además:

- Tablet Android con Chrome actualizado (Web Bluetooth).
- Cables TRS 3.5 mm para cámara/grabadora.
- Opcional: conector BNC y componentes de la variante BNC descrita más abajo.

---

## Montaje y cableado

### Pinout obligatorio

| Señal | GPIO ESP32-C3 | Destino |
| --- | --- | --- |
| I2C SDA | **GPIO 8** | DS3231 SDA + OLED SDA |
| I2C SCL | **GPIO 9** | DS3231 SCL + OLED SCL |
| LTC OUT | **GPIO 3** | Circuito atenuador → jack 3.5 mm / BNC opcional |
| Alimentación | 5V / GND | Salida del TP4056 |

Direcciones I2C: OLED `0x3C`, DS3231 `0x68`.

### Bus I2C compartido

```text
ESP32-C3                 DS3231              OLED SSD1306
GPIO 8  ──────────────── SDA ──────────────── SDA
GPIO 9  ──────────────── SCL ──────────────── SCL
3V3     ──────────────── VCC ──────────────── VCC
GND     ──────────────── GND ──────────────── GND
```

Alimenta los módulos a **3.3 V**, no a 5 V: el ESP32-C3 no tolera 5 V en sus
GPIO y muchas placas I2C llevan pull-ups al rail de alimentación.

### Salida LTC

El GPIO 3 entrega una onda cuadrada de 0–3.3 V. Hay que eliminar la componente
continua y atenuarla hasta un nivel de línea apto para la entrada de timecode:

```text
GPIO 3 ────┤├──── R1 ────┬──── TIP (señal LTC)
           10 µF         │
        (polarizado:    R2
         + hacia GPIO)   │
                         ├──── SLEEVE (GND)
GND ─────────────────────┘
```

- `R1 = 470 Ω`, `R2 = 220 Ω` dan aproximadamente **1.0 Vpp** en vacío y
  **0.85 Vpp** con una carga de 600 Ω. Es un buen punto de partida.
- Si usas un potenciómetro de 1 kΩ en lugar de R2, podrás ajustar el nivel en el
  set con la cámara conectada.
- Para BNC: consulta la [variante opcional de salida BNC](#variante-opcional-salida-bnc).
- No conectes esta salida a una entrada de micrófono con *plug-in power* activo.
  Usa la entrada de timecode o configura la entrada como línea.

### Variante opcional: salida BNC

La caja puede incorporar una salida BNC adicional para cámaras y grabadores con
entrada de timecode BNC. Hay dos implementaciones; elige según la impedancia de
entrada del equipo:

| Variante | Cuándo usarla | Nivel típico | Complejidad |
| --- | --- | --- | --- |
| BNC pasiva | Entrada de alta impedancia (≥10 kΩ) | 1.0–1.5 Vpp | Baja |
| BNC activa 75 Ω | Entrada terminada a 75 Ω o impedancia desconocida | ~1.0 Vpp | Media |

La variante activa es la recomendada para equipos de broadcast y cine. La salida
TRS de 3.5 mm puede convivir con cualquiera de las dos, pero no paraleles las dos
redes en el mismo conector.

#### BNC pasiva (alta impedancia)

Añade una segunda rama de atenuación independiente desde GPIO 3:

```text
GPIO 3 ──┬── C1 10 µF ── R1 470 Ω ──┬── TIP (TRS)
         │                           └── R2 220 Ω ── GND
         │
         └── C2 10 µF ── R3 470 Ω ──┬── BNC centro
                                     └── R4 220 Ω ── GND

GND ───────────────────────────────── SLEEVE TRS + malla BNC
```

- Si solo montas BNC, puedes omitir la rama TRS.
- C1 y C2 son el acoplamiento AC; si son electrolíticos, el positivo va hacia
  GPIO 3.
- R1/R3 y R2/R4 forman dos divisores independientes. Con ambas salidas conectadas
  a cargas de alta impedancia, GPIO 3 ve aproximadamente 345 Ω, dentro de su
  capacidad de corriente.
- Nivel aproximado con `R1 = R3 = 470 Ω` y `R2 = R4 = 220 Ω`:

| Carga en la entrada | Nivel aproximado |
| --- | --- |
| ≥10 kΩ (alta impedancia) | 1.05 Vpp |
| 600 Ω | 0.84 Vpp |
| 75 Ω | 0.35 Vpp |

La versión pasiva **no sirve para entradas terminadas a 75 Ω**: el nivel cae por
debajo de lo que suelen necesitar las cámaras. Para esos equipos usa la variante
activa.

#### BNC activa 75 Ω

Buffer de línea con OPA354 (o LMH6642), alimentado a 3.3 V. Atenúa la señal del
GPIO, la centra en Vcc/2, la amplifica ×2 y la entrega a través de una red de 75 Ω
con terminación de compromiso:

```text
GPIO 3 ── C1 10 µF ── R1 10 kΩ ──┬── C2 100 µF ──┬── OPAMP +
                                  │                │
                                 R2 4.3 kΩ         R3 100 kΩ
                                  │                │
                                 GND              Vbias

3V3 ── R4 4.7 kΩ ──┬── R5 4.7 kΩ ── GND
                   │
                   ├── C3 10 µF ── GND
                   │
                   └── Vbias

OPAMP out ──┬── Rf 100 kΩ ── OPAMP −
            │                  │
            │                 Rg 100 kΩ ── Vbias
            │
            └── C4 220 µF ── Rs 47 Ω ──┬── BNC centro
                                        └── Rp 160 Ω ── GND

GND ────────────────────────────────────── BNC malla
```

BOM de la variante activa:

| Componente | Valor | Notas |
| --- | --- | --- |
| C1 | 10 µF / 16 V | Acoplamiento de entrada; + hacia GPIO 3 |
| R1 | 10 kΩ 1 % | Entrada del divisor |
| R2 | 4.3 kΩ 1 % | Divisor de entrada |
| C2 | 100 µF / 16 V | Acoplamiento hacia el op-amp; + hacia OPAMP + |
| R3 | 100 kΩ 1 % | Polarización de OPAMP + |
| R4, R5 | 4.7 kΩ 1 % | Divisor de Vbias |
| C3 | 10 µF / 16 V | Filtro de Vbias; + hacia Vbias |
| U1 | OPA354 o LMH6642 | Rail-to-rail, ≥50 mA, ≥50 MHz |
| Rf, Rg | 100 kΩ 1 % | Ganancia ×2 |
| C4 | 220 µF / 16 V | Acoplamiento de salida; + hacia el op-amp |
| Rs | 47 Ω 1 % | Resistencia serie de salida |
| Rp | 160 Ω 1 % | Terminación de compromiso |
| C5 | 100 nF | Desacoplo de U1 |
| C6 | 10 µF | Desacoplo de U1 |
| BNC | Hembra de panel 75 Ω | Centro = señal, malla = GND |

Cálculo de niveles:

```text
Entrada:   3.3 Vpp × 4.3 / (10 + 4.3)         ≈ 0.99 Vpp
Ganancia:  1 + Rf / Rg = 1 + 100k / 100k      = 2
Op-amp:    0.99 × 2                           ≈ 1.98 Vpp
75 Ω:      1.98 × (160||75) / (47 + 160||75)  ≈ 1.03 Vpp
Alta Z:    1.98 × 160 / (47 + 160)            ≈ 1.53 Vpp
```

Notas de montaje y ajuste:

- Alimenta U1 desde **3.3 V**, no desde 5 V, para no añadir un rail ni superar los
  niveles del GPIO. Coloca C5 y C6 junto a los pines de alimentación.
- U1 debe ser rail-to-rail de entrada y salida y capaz de entregar al menos 50 mA.
  No uses un op-amp lento tipo LM358: los flancos del LTC quedarían redondeados.
- C4 elimina el offset de continua; el centro del BNC debe quedar a 0 V. Respeta
  la polaridad: positivo hacia el op-amp.
- Con entrada de 75 Ω el nivel queda en ~1.0 Vpp; con entrada de alta impedancia
  sube a ~1.5 Vpp, dentro del rango habitual. Si necesitas ajustar, cambia Rp
  entre 150 Ω y 180 Ω o R2 entre 3.9 kΩ y 4.7 kΩ.
- Usa cable coaxial de 75 Ω y mantén el tramo hasta el BNC lo más corto posible.
  Conecta la malla del BNC a GND en un solo punto, preferiblemente al plano de
  masa de la placa, para evitar bucles.
- No conectes a la vez la salida pasiva y la activa al mismo conector. Si quieres
  seleccionar entre TRS y BNC, usa un conmutador de dos posiciones o deja ambas
  etapas independientes y conecta solo la que vayas a usar.

Esta variante es una **especificación de diseño**: todavía no se ha validado en
un prototipo físico. Antes de usarla en rodaje, mide el nivel y comprueba el
bloqueo de la cámara.

### Alimentación

```text
LiPo 3.7 V ─── B+/B− ─── TP4056 ─── OUT+/OUT− ─── 5V/GND del ESP32-C3
USB-C ──────── IN+/IN− ─┘
```

El TP4056 entrega como máximo 4.2 V, que el regulador de la placa acepta en su
pin `5V`. Une todas las masas. Si vas a cargar y usar la caja a la vez, usa un
módulo TP4056 con *load sharing* o alimenta la placa por separado durante la
carga.

---

## Firmware

### Requisitos

- [PlatformIO Core](https://docs.platformio.org/en/latest/core/installation/) o
  la extensión PlatformIO IDE para VS Code.
- Cable USB con datos (no solo carga).
- Controladores USB del ESP32-C3 si el sistema no detecta el puerto.

Las librerías se instalan solas desde `platformio.ini`:

- Adafruit GFX Library
- Adafruit SSD1306
- RTClib (DS3231)
- ArduinoJson 7.x

### Compilar

```bash
cd firmware
pio run
```

En Windows, si `pio` no está en el `PATH`:

```powershell
cd firmware
& "$env:USERPROFILE\.platformio\penv\Scripts\pio.exe" run
```

Resultado esperado al final:

```text
RAM:   [=         ]   6.6% (used 21772 bytes from 327680 bytes)
Flash: [=====     ]  53.4% (used 700267 bytes from 1310720 bytes)
========================= [SUCCESS] =========================
```

### Flashear

```bash
pio run -t upload
pio device monitor -b 115200
```

Si la placa no entra en modo descarga:

1. Mantén pulsado **BOOT**.
2. Pulsa y suelta **RESET**.
3. Suelta **BOOT**.
4. Repite `pio run -t upload`.

Para elegir un puerto concreto:

```bash
pio device list
pio run -t upload --upload-port COM5
```

### Primer arranque

El monitor serie debe mostrar algo similar a:

```text
==============================================
 Timecode Box - Nodo esclavo ESP32-C3
 SMPTE LTC + DS3231 + BLE GATT + OLED
==============================================
[BOOT] RTC: OK
[BOOT] OLED: OK
[BOOT] LTC: OK
[BOOT] Free-run LTC a 25.000 fps (hora del RTC)
[BOOT] BLE: OK
[BLE] Anunciando TC-BOX-3A con servicio 4fafc201-...
[BLE] Etiqueta actual: TC-BOX-3A
```

La caja arranca en **free-run a 25 fps** tomando la hora del RTC. Si no hay RTC,
usa el reloj interno y el timecode empieza cerca de cero hasta el primer Jam-Sync.
La pantalla OLED muestra:

- Fila superior: etiqueta, `SYNCED`/`WAIT` y FPS.
- Centro: timecode `HH:MM:SS:FF`.
- Fila inferior: temperatura del DS3231 y estado `LTC`.

### Configuración

Los valores principales están en `firmware/src/config.h`:

| Constante | Valor | Uso |
| --- | --- | --- |
| `I2C_SDA` / `I2C_SCL` | 8 / 9 | Bus I2C |
| `LTC_OUT_PIN` | 3 | Salida LTC |
| `DEFAULT_FPS` | 25.0 | FPS de arranque |
| `DEFAULT_DELAY_MS` | 2000 | Retardo por defecto del Jam-Sync |
| `MAX_BOX_LABEL` | 23 | Longitud máxima de etiqueta (bytes) |
| `BLE_NAME_PREFIX` | `TC-BOX-` | Prefijo del nombre anunciado |

El nombre BLE se completa con el último byte de la MAC (`TC-BOX-3A`). La etiqueta
de trabajo se guarda en NVS y sobrevive a reinicios y cortes de corriente.

Para borrar también la etiqueta guardada puedes hacer un borrado completo de
flash antes de volver a flashear:

```bash
pio run -t erase
pio run -t upload
```

---

## Protocolo BLE

### UUIDs

| Elemento | UUID |
| --- | --- |
| Servicio | `4fafc201-1fb5-459e-8fcc-c5c9c331914b` |
| Sync (write) | `beb5483e-36e1-4688-b7f5-ea07361b26a6` |
| Status (read/notify) | `a8b3f102-4c11-49a1-9e22-112233445566` |

La PWA filtra el escaneo por el UUID del servicio. El firmware negocia un MTU
preferido de 185 bytes y vuelve a anunciarse al desconectarse.

### Paquete Jam-Sync

Se escribe como texto JSON en la characteristic de sync:

```json
{
  "epoch": 1796581825208,
  "fps": 29.97,
  "delay": 2000,
  "name": "CAM A",
  "df": true
}
```

| Campo | Tipo | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `epoch` | entero | Sí | Instante UTC en ms en el que debe sonar la primera trama |
| `fps` | número | No | 23.976, 24, 25, 29.97, 30, 48 o 50; por defecto 25 |
| `delay` | entero | No | ms desde la recepción hasta `epoch`; por defecto 2000, máximo 60000 |
| `name` | string | No | Etiqueta de la caja; máximo 23 bytes |
| `df` | booleano | No | Drop-frame; solo aplica a 29.97. También se acepta `dropFrame` |

Semántica temporal:

1. La tablet calcula `epoch = ahora + delay`.
2. La caja descuenta el tiempo ya transcurrido desde que recibió el paquete.
3. Programa el inicio de la trama `epoch` para ese instante futuro.
4. Ajusta el RTC a `epoch − delay`, es decir, a la hora actual.
5. A partir de ahí el LTC corre solo, aunque se corte el BLE.

Todas las cajas que reciben el mismo `epoch` arrancan la misma trama en el mismo
instante, con independencia de su latencia BLE individual.

### Estado de la caja

La characteristic de status se puede leer al conectar y se notifica a 2 Hz:

```json
{
  "name": "CAM A",
  "fps": 25.000,
  "df": false,
  "tc": "18:27:25:16",
  "ltc": true,
  "sync": true,
  "temp": 32.4,
  "rtc": true
}
```

| Campo | Descripción |
| --- | --- |
| `name` | Etiqueta actual |
| `fps` | FPS nominales |
| `df` | Drop-frame activo |
| `tc` | Timecode actual `HH:MM:SS:FF` |
| `ltc` | Generador LTC en marcha |
| `sync` | Hay una tablet conectada por BLE (no implica fase correcta) |
| `temp` | Temperatura del DS3231 en °C |
| `rtc` | DS3231 presente |

---

## Claqueta digital (PWA)

### Requisitos

- Android con Chrome o Edge actualizado.
- **HTTPS** o `localhost`. Web Bluetooth, el service worker y la instalación PWA
  no funcionan sobre `http://` en una IP de la red local.
- Bluetooth activado y permiso de ubicación si Android lo exige para escanear.

### Probar en el PC

```bash
cd tablet-clapper-app
npm start
```

Abre `http://localhost:5173`. En `localhost` Web Bluetooth sí está disponible,
aunque el escaneo real necesita un adaptador Bluetooth y Chrome de escritorio.

### Probar en la tablet por LAN con HTTPS

La forma rápida es desplegar en GitHub Pages (siempre HTTPS). Para probar en
local sin publicar:

```bash
# Instala mkcert una sola vez
mkcert -install

cd tablet-clapper-app
mkcert -cert-file cert.pem -key-file key.pem 192.168.1.50 localhost 127.0.0.1
npm run start:https
```

Sustituye `192.168.1.50` por la IP del PC. Abre en la tablet:

```text
https://192.168.1.50:8443
```

La tablet debe confiar en la CA de mkcert. Copia `rootCA.pem` al dispositivo e
instálalo como certificado de usuario/CA. Si Chrome sigue avisando, importa la CA
en el almacén de usuario de Android. Como alternativa, usa una PWA ya publicada
en HTTPS.

### Desplegar en GitHub Pages

**Opción A — repositorio solo para la PWA**

1. Crea un repositorio nuevo, por ejemplo `timecode-clapper`.
2. Sube el contenido de `tablet-clapper-app/` a la raíz del repositorio.
3. En GitHub: **Settings → Pages → Build and deployment**.
4. Source: **Deploy from a branch**, branch `main`, carpeta `/ (root)`.
5. Abre `https://TU_USUARIO.github.io/timecode-clapper/` en la tablet.

**Opción B — monorepo con GitHub Actions (la usada en este repositorio)**

Este repositorio incluye `.github/workflows/pages.yml`, que publica
`tablet-clapper-app/` en GitHub Pages en cada push a `main`. La web está
disponible en:

```text
https://vaguinaco.github.io/timebox-clapper/
```

Pasos para replicarlo desde cero:

1. Sube el proyecto completo a GitHub.
2. Ve a **Settings → Pages → Build and deployment**.
3. En **Source**, elige **GitHub Actions**.
4. Haz push a `main` o lanza el workflow manualmente desde **Actions**.

El workflow incluido es:

```yaml
name: Deploy PWA to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: tablet-clapper-app
      - uses: actions/deploy-pages@v5
        id: deployment
```

### Instalar en la tablet

1. Abre la URL HTTPS en Chrome.
2. Menú `⋮` → **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Ábrela desde el icono; entra en pantalla completa con el botón o la tecla `F`.
4. Deja la tablet conectada al cargador para rodajes largos: el Wake Lock evita
   que se apague la pantalla, pero consume batería.

### Controles y atajos

| Acción | Cómo |
| --- | --- |
| Claqueta | Toca las varillas o pulsa `Espacio` |
| Panel BLE | Botón `CAJAS` o tecla `B` |
| Pantalla completa | Botón o tecla `F` |
| Jam Sync | Botón `JAM SYNC ALL` o tecla `J` |
| Cambiar FPS | Botones `23.976` … `50` |
| DF / NDF | Interruptor junto a 29.97 |
| Editar metadatos | Toca cada campo |

Al claquear: las varillas se cierran, se emite un destello de un fotograma y un
pitido de 1 kHz, el timecode se congela 2 segundos y después `TAKE` sube en uno.
La sincronización **no** se lanza automáticamente: usa `JAM SYNC ALL` cuando
quieras reajustar las cajas.

---

## Flujo de trabajo en rodaje

1. Enciende las cajas. La OLED debe mostrar `WAIT` y el timecode en free-run.
2. Abre la PWA y espera a que el chip del reloj indique `NTP ±… ms` en verde. Si
   no hay red, seguirá con el reloj del sistema.
3. Abre el panel **CAJAS** y pulsa **ESCANEAR CAJAS**. Selecciona una caja en el
   diálogo de Chrome y repite para cada unidad.
4. Asigna etiquetas: `CAM A`, `CAM B`, `ZOOM H6`, etc. Se guardan en la caja y en
   la tablet.
5. Selecciona el FPS del rodaje y, para 29.97, DF o NDF.
6. Rellena `ROLL`, `SCENE`, `TAKE`, `PROD/TITLE`, `DIRECTOR`, `DOP` y `DATE`.
7. Pulsa **JAM SYNC ALL**. Verás la cuenta atrás y, en cada caja, `SYNCED` con el
   mismo timecode.
8. Claquea al empezar cada toma. Comprueba que la cámara muestra `EXT` o el
   indicador de timecode externo.
9. Repite el Jam-Sync al cambiar de hora, de batería o cada varias horas si
   necesitas máxima precisión.

El timecode maestro es la **hora UTC del día**, igual que en el firmware. A
medianoche el contador vuelve a `00:00:00:00`. El campo `DATE` es la fecha de
producción y no altera el timecode.

---

## Calibración del nivel LTC

### Nivel objetivo

- Valores habituales: **1.0–1.5 Vpp** en la entrada de la cámara.
- Entradas BNC de 75 Ω: **1.0 Vpp**. Entradas BNC de alta impedancia:
  **1.0–1.5 Vpp**.
- Blackmagic Pocket acepta LTC por el canal izquierdo del jack de 3.5 mm y tolera
  hasta unos 3 Vpp según Blackmagic; aun así, empieza bajo y sube.
- Zoom F6 admite **0.2–5.0 Vpp** en su entrada de timecode de 4.6 kΩ.

El divisor del ejemplo (`470 Ω` + `220 Ω`) entrega ~1.0 Vpp en vacío y ~0.85 Vpp
con 600 Ω. Si tu cámara carga la línea, reduce R1 o aumenta R2 ligeramente.

### Cables

| Destino | Conexión |
| --- | --- |
| Cámara con jack 3.5 mm (BMPCC) | TIP = señal, SLEEVE = GND; el LTC va por el canal izquierdo |
| Zoom F6 | TIP = entrada al F6, RING = salida del F6, SLEEVE = GND; para alimentar el F6 usa TIP + SLEEVE |
| Entrada BNC de alta impedancia | Centro = señal, malla = GND; variante pasiva o activa |
| Entrada BNC de 75 Ω | Centro = señal, malla = GND; coaxial de 75 Ω y variante activa |

No uses un cable de micrófono estéreo si el anillo queda flotando o conectado a
otra cosa: en el F6 el anillo es la salida y no debe recibir señal.

### Con osciloscopio

1. Conecta la caja a la entrada de timecode de la cámara/grabadora.
2. Sonda en el TIP, pinza en SLEEVE, acoplamiento **AC**, 1 MΩ.
3. Ajusta el divisor hasta medir **1.0–1.5 Vpp** estables.
4. Comprueba que no hay offset DC apreciable (el condensador de 10 µF lo elimina).
5. Verifica que la forma de onda no está recortada ni deformada.

### Sin osciloscopio

Un multímetro en **V AC** puede servir de aproximación: para una onda cuadrada
simétrica, `Vrms ≈ Vpp / 2`. Para 1.0 Vpp busca unos **0.5 V AC**. Muchos
multímetros pierden precisión a 1 kHz, así que úsalo solo como orientación.

### Salida BNC

- **Pasiva:** mide en el centro del BNC con una sonda de 10 MΩ. En alta impedancia
  debe dar **1.0–1.5 Vpp**. Si al conectar la cámara cae por debajo de ~0.5 Vpp,
  la entrada es de 75 Ω y necesitas la variante activa.
- **Activa 75 Ω:** termina la entrada con 75 Ω y ajusta Rp o R2 hasta medir
  **1.0 Vpp ±10 %**. En alta impedancia quedará alrededor de 1.5 Vpp.
- Comprueba que el centro del BNC está a **0 V DC**. Si hay offset, revisa C4 y su
  polaridad.
- Para 75 Ω usa cable coaxial de 75 Ω y evita derivaciones; para alta impedancia,
  un cable corto apantallado es suficiente.

### Blackmagic Pocket 4K / 6K

1. En el menú de audio, pon el canal 1 en **3.5mm Left – Line** (recomendado) o
   `3.5mm Left – Mic` si el nivel es bajo.
2. Conecta el LTC al jack de 3.5 mm.
3. La cámara detecta el timecode automáticamente y muestra **EXT** junto al
   contador. No hay un menú de "jam" que activar.
4. Ajusta el nivel hasta que `EXT` aparezca de forma estable.
5. Graba un clip de prueba y comprueba el timecode en DaVinci Resolve.

Mientras el generador está conectado, la cámara se reajusta continuamente. Al
desconectarlo mantiene la hora varias horas, pero conviene volver a conectarlo
para reajustar.

### Zoom F6

1. `MENU → TIMECODE → Mode → Ext`.
2. Ajusta `FPS` al mismo valor que la claqueta.
3. Conecta TIP (señal) y SLEEVE (GND) al jack **TIMECODE IN/OUT**.
4. La pantalla debe mostrar el timecode externo y el indicador `EXT`.
5. Si no engancha, revisa que no estés usando el anillo por error y que el nivel
   esté dentro de 0.2–5.0 Vpp.

### Verificación final

- La caja y la cámara deben avanzar fotograma a fotograma sin saltos visibles.
- Graba 30–60 s y compara el timecode del archivo con el de la tablet.
- Si hay deriva, vuelve a hacer Jam-Sync y revisa el nivel y el FPS.
- Si la cámara muestra el timecode pero el audio suena a pitido, es normal: el
  LTC es audible. No lo monitors; solo se usa para incrustar metadatos.

---

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `pio` no se reconoce | No está en el `PATH` | Usa la ruta completa `%USERPROFILE%\.platformio\penv\Scripts\pio.exe` |
| Falla la subida | Placa no en modo descarga | Mantén BOOT, pulsa RESET, suelta BOOT y reintenta |
| No hay monitor serie | USB de solo carga o puerto ocupado | Cambia el cable, cierra otros monitores, revisa `pio device list` |
| OLED en blanco | Dirección o cableado I2C | Revisa `0x3C`, SDA/SCL y alimentación a 3.3 V; el firmware reintenta cada 10 s |
| `DS3231 no detectado` | Módulo, pila o pull-ups | Revisa `0x68`, la pila CR2032 y las soldaduras; sin RTC la caja funciona pero pierde la hora |
| No aparece `TC-BOX-XX` | BLE ocupado o filtro | Cierra el panel y vuelve a escanear; comprueba que la caja está encendida y no conectada a otro dispositivo |
| Web Bluetooth no disponible | HTTP sin TLS o navegador no compatible | Usa HTTPS o `localhost`; Chrome/Edge en Android, no Safari |
| `JAM SYNC` no arranca | JSON inválido, FPS no soportado o `epoch` a cero | Mira el monitor serie; usa uno de los FPS de la tabla y un `epoch` futuro |
| La cámara no muestra `EXT` | Nivel, cable o entrada mal configurada | Ajusta el divisor, usa el canal izquierdo y selecciona Line/Mic según corresponda |
| BNC sin bloqueo y nivel bajo | Entrada de 75 Ω con divisor pasivo | Monta la variante BNC activa o añade un buffer |
| BNC recorta o nivel demasiado alto | Entrada de alta impedancia con driver activo | Aumenta Rp, reduce R2 o usa la variante pasiva |
| BNC inestable o con ruido | Falta de desacoplo o masa mal tendida | Coloca C5/C6 junto a U1, usa masa única y coaxial corto |
| Timecode correcto pero sin audio | El LTC no se está grabando como audio | Es lo esperado: la cámara lo incrusta como metadato |
| Deriva tras horas | Precisión del RTC o falta de re-jam | Vuelve a sincronizar; el DS3231 es de ±2 ppm típicos |
| La PWA muestra una versión antigua | Service worker en caché | Recarga; si persiste, borra los datos del sitio o sube la versión de `CACHE_NAME` en `sw.js` |

---

## Validación realizada

### Firmware

- Compilación limpia y recompilación final para `esp32-c3-devkitm-1` con la
  plataforma `espressif32` 9.0.0 y Arduino-ESP32 4.0.0: **SUCCESS**.
- Memoria final: **RAM 6.6 %** (21.772 / 327.680 bytes) y **Flash 53.4 %**
  (700.267 / 1.310.720 bytes).
- Sin errores ni avisos de compilación.
- LTC validado por lógica: 80 bits, sync SMPTE, FPS soportados, drop-frame y
  conteo por pares en 48/50.

### PWA

- `node --check app.js` y `node --check sw.js`: correctos.
- `manifest.json` y `package.json`: JSON válido; manifest sin errores de
  instalación.
- 46 comprobaciones de timecode, incluida la consistencia completa de 24 h en
  29.97 DF (1.296 saltos drop-frame, sin pasos inválidos).
- Chrome headless: sin excepciones ni errores de consola en uso online.
- Claqueta: destello de ~18 ms (un fotograma a 60 Hz), pitido de 1 kHz,
  congelación de 2 s y `TAKE +1`.
- Layout sin desbordamiento en 1280×800, 1366×768, 1024×600 y 800×1280.
- Service worker v5: 10 recursos en caché, recarga offline correcta.
- Flujo BLE simulado con dos cajas: escaneo, conexión, notificaciones, etiquetas
  persistentes, desconexión y Jam-Sync con `epoch` común y `delay 2000`.

### CAD

- Modelo generado con Manifold; `status()` devuelve `NoError` en base y tapa.
- Base: 7.048 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  44,57 cm³.
- Tapa: 3.872 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  16,57 cm³.
- Plano A3 a escala 1:1 con PDF de 420 × 297 mm, notas de impresión y BOM.
- Validación reproducible con `cd cad && npm run all`.

### Electrónica

- Dos hojas A3: conexiones principales y driver BNC activo 75 Ω.
- Tabla pin a pin completa, contrastada con `config.h`: GPIO8 = SDA,
  GPIO9 = SCL, GPIO3 = LTC.
- Pinout del OPA354, cálculos de nivel y BOM de la variante activa.
- PDFs, SVG editables y PNG de ambas hojas.

### KiCad

- KiCad 10.0.8; DRC con 0 infracciones en la PCB principal y en la BNC activa.
- PCB principal ruteada: **0 pads sin conectar**.
- PCB BNC activa: 29 pads sin pistas (base sin rutear).
- Netlist principal: 20 componentes, 14 nets, 46 nodos.
- Netlist BNC activa: 18 componentes, 11 nets, 40 nodos.
- `kicad/validate_netlist.py` y CSV generados y comprobados.

### Pendiente con hardware físico

- Conectar cajas ESP32-C3 reales y comprobar el enganche LTC en las cámaras.
- Instalar la PWA por HTTPS en la tablet Android y probar el escaneo BLE real.
- Calibrar el nivel de salida con la cámara/grabadora definitiva.
- Montar y validar la variante BNC (pasiva y activa 75 Ω) con el equipo real.
- Imprimir el CAD y validar tolerancias, encaje de módulos y conectores.
- Revisar el paquete Gerber/STEP con el fabricante antes de pedir la PCB.
- Verificar el orden físico de pines de los módulos reales antes de fabricar.

---

## Renders conceptuales

Imágenes orientativas del montaje. Los renders usan una carcasa aproximada de
95 × 62 × 28 mm. Hay dos CAD: la variante de módulos (100 × 70 × 34 mm) y la
variante carrier para PCB de 92 × 62 mm (100 × 70 × 40 mm).

### Vista exterior

![Vista exterior del Timecode Box](docs/montaje-exterior.jpg)

### Vista explosionada

![Vista explosionada con los componentes internos](docs/montaje-explosionado.jpg)

### Esquema de reparto interno

![Esquema del reparto interno y pila de montaje](docs/montaje-esquema.png)

El esquema también está disponible como SVG editable en
[`docs/montaje-esquema.svg`](docs/montaje-esquema.svg).

---

## CAD y plano mecánico

El CAD paramétrico y el plano A3 están en [`cad/`](cad/README.md).

- **Dimensiones exteriores:** 100 × 70 × 34 mm.
- **STL:** [carcasa inferior](cad/stl/timecode-box-base.stl) ·
  [tapa](cad/stl/timecode-box-lid.stl).
- **Plano:** [PDF A3](cad/plano-mecanico.pdf) ·
  [SVG editable](cad/plano-mecanico.svg) ·
  [PNG](cad/plano-mecanico.png).
- **Fuente paramétrica:** [`cad/build.js`](cad/build.js), construida con
  Manifold.
- **Validación:** mallas manifold, 0 aristas abiertas, 0 no-manifold y
  0 triángulos degenerados.

![Plano mecánico A3 del Timecode Box](cad/plano-mecanico.png)

Incluye alojamientos para ESP32-C3, DS3231, OLED, TP4056, batería LiPo y placa
LTC; cutouts para BNC, TRS, USB-C e interruptor; insertos M3 y ventana OLED.
El plano está a escala 1:1, con notas de impresión y lista de piezas.

> El CAD es un diseño de referencia: imprime una prueba y comprueba las
> tolerancias de tus módulos y conectores concretos antes de fabricar varias
> unidades.

### Variante carrier 92 × 62 mm

Carcasa rediseñada para la PCB portadora ruteada:

- **Dimensiones:** 100 × 70 × 40 mm.
- **PCB:** 92 × 62 mm apoyada a 13,4 mm, con 3 standoffs M3.
- **Batería:** LiPo 50 × 34 × 10 mm bajo la PCB.
- **Archivos:** [STL base](cad/carrier/stl/timecode-box-base.stl) ·
  [STL tapa](cad/carrier/stl/timecode-box-lid.stl) ·
  [plano PDF](cad/carrier/plano-mecanico.pdf) ·
  [README](cad/carrier/README.md).

![Carcasa carrier · plano A3](cad/carrier/plano-mecanico.png)

![Carcasa carrier · vista base](cad/carrier/preview-base.png)

Validación: base 5.408 triángulos y 50,25 cm³; tapa 3.504 triángulos y
16,57 cm³; 0 aristas abiertas y 0 no-manifold en ambas.

---

## Esquema eléctrico

El plano de conexiones pin a pin está en [`electronics/`](electronics/README.md).

- **Hoja 1/2 — Alimentación, I2C y LTC:**
  [PDF](electronics/esquema-conexiones.pdf) ·
  [SVG](electronics/esquema-conexiones.svg) ·
  [PNG](electronics/esquema-conexiones.png).
- **Hoja 2/2 — Driver BNC activo 75 Ω:**
  [PDF](electronics/esquema-bnc-activa.pdf) ·
  [SVG](electronics/esquema-bnc-activa.svg) ·
  [PNG](electronics/esquema-bnc-activa.png).
- **Tabla completa:**
  [`electronics/conexiones-pin-a-pin.md`](electronics/conexiones-pin-a-pin.md).

![Hoja 1: alimentación, I2C y LTC](electronics/esquema-conexiones.png)

![Hoja 2: driver BNC activo 75 Ω](electronics/esquema-bnc-activa.png)

Incluye:

- Cadena USB-C → TP4056 → LiPo → interruptor → ESP32-C3.
- Bus I2C con DS3231 y OLED, direcciones y pull-ups.
- Salida LTC por TRS 3,5 mm con divisor 470/220 Ω.
- Variante BNC pasiva para alta impedancia.
- Variante BNC activa 75 Ω con OPA354/LMH6642, BOM y cálculos de nivel.
- Comprobaciones previas y avisos de polaridad, CR2032 y alimentación USB.

> El esquema está contrastado con el firmware: **GPIO8 = SDA**, **GPIO9 = SCL**
> y **GPIO3 = LTC**. La variante BNC activa sigue siendo una especificación de
> diseño pendiente de medida física.

---

## KiCad: netlist y PCB ruteada

El proyecto KiCad está en [`kicad/`](kicad/README.md).

- **PCB principal:** 92 × 62 mm, 2 capas, 20 componentes, 14 nets y **ruteada**.
  [Archivo .kicad_pcb](kicad/pcb/timecode-box-main.kicad_pcb).
- **PCB BNC activa:** 50 × 40 mm, 18 componentes y 11 nets, sin rutear.
  [Archivo .kicad_pcb](kicad/pcb/timecode-box-bnc-active.kicad_pcb).
- **Netlists KiCad:** [principal](kicad/netlist/timecode-box-main.net) ·
  [BNC activa](kicad/netlist/timecode-box-bnc-active.net).
- **Tablas CSV:** [principal](kicad/netlist/timecode-box-main.csv) ·
  [BNC activa](kicad/netlist/timecode-box-bnc-active.csv).
- **Footprints propios:** [`kicad/footprints/TCB.pretty`](kicad/footprints/TCB.pretty).
- **Fabricación:** [Gerbers + drill](kicad/fabrication/timecode-box-main-gerbers.zip) ·
  [STEP](kicad/fabrication/step/timecode-box-main.step) ·
  [BOM](kicad/fabrication/BOM.csv) ·
  [CPL SMD](kicad/fabrication/assembly/timecode-box-main-pos-smd.csv) ·
  [chequeo de reglas](kicad/fabrication/manufacturing-check.txt).

![PCB principal ruteada · vista 2D](kicad/preview/pcb-main-routed-2d.png)

![PCB BNC activa · vista 3D](kicad/preview/pcb-preview-active.png)

Estado:

- KiCad **10.0.8**; DRC con **0 infracciones** en ambas placas.
- PCB principal: **0 pads sin conectar**; ruteada con Freerouting.
- PCB principal: 124 pistas y 5 vías; 92 × 62 mm.
- PCB BNC activa: 29 pads sin pistas; es una base sin rutear.
- Netlist principal: 20 componentes, 14 nets, 46 nodos.
- Netlist BNC activa: 18 componentes, 11 nets, 40 nodos.
- `validate_netlist.py` valida referencias, nets y correspondencia con el CSV y
  con los pads reales de la PCB.
- Reglas de fabricante: pista/espacio 0,20 mm, vía 0,60/0,30 mm, anillo 0,15 mm,
  taladro a taladro 1,20 mm y margen al borde 0,50 mm. **OK** para 2 capas
  estándar.

> La PCB principal de 92 × 62 mm encaja en la nueva carcasa
> [`cad/carrier/`](cad/carrier/README.md). No hay `.kicad_sch` nativo: la
> referencia eléctrica es el plano de `electronics/`.

---

## Licencia

MIT. Puedes usar, modificar y distribuir el proyecto citando la fuente.
