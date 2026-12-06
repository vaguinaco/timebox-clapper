# AGENTS.md — Sistema Timecode Box DIY (ESP32-C3 + BLE + LTC + Tablet Clapper)

Este documento define las especificaciones técnicas, la arquitectura de hardware/software y las fases de desarrollo para que el agente de IA construya de forma autónoma tanto el firmware de las cajas esclavas (ESP32-C3) como la Progressive Web App (PWA) de control maestro y claqueta digital para tablet Android.

---

## ESPECIFICACIONES DE HARDWARE Y PINOUT (REFERENCIA OBLIGATORIA)

Todo el firmware debe configurarse estrictamente según el siguiente mapa de pines físicos del microcontrolador **ESP32-C3 (SuperMini / Zero)**:

* **Bus I2C Compartido (RTC DS3231 + Pantalla OLED 0.96" SSD1306 128x64):**
  * `SDA`: **GPIO 8**
  * `SCL`: **GPIO 9**
  * *Dirección I2C OLED:* `0x3C`
  * *Dirección I2C DS3231:* `0x68`
* **Salida de Audio SMPTE LTC (hacia circuito atenuador y Jack 3.5 mm):**
  * `LTC_OUT_PIN`: **GPIO 3** (Señal modulada Bi-Fase Mark a nivel lógico 3.3V, atenuada externamente mediante condensador de 10 µF y divisor resistivo).
* **Alimentación:** Batería LiPo 3.7V gestionada por módulo TP4056 externo conectado a `5V` / `GND`.

---

## FASE 1: Configuración del Workspace y Estructura de Proyecto

### Objetivos
1. Crear la estructura de carpetas limpia para el proyecto monorepo.
2. Configurar los archivos base de compilación para PlatformIO (firmware) y entorno web moderno (PWA).

### Estructura de Directorios a Generar
```text
/timecode-box-system
├── /firmware
│   ├── platformio.ini
│   ├── src/
│   │   ├── main.cpp
│   │   ├── config.h
│   │   ├── ltc_generator.h
│   │   ├── ltc_generator.cpp
│   │   ├── rtc_manager.h
│   │   ├── rtc_manager.cpp
│   │   ├── ble_sync.h
│   │   ├── ble_sync.cpp
│   │   ├── oled_ui.h
│   │   └── oled_ui.cpp
│   └── include/
└── /tablet-clapper-app
    ├── package.json
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── sw.js
    └── manifest.json
```

---

## FASE 2: Firmware del Nodo Esclavo (ESP32-C3 + DS3231 + RMT + BLE)

### Requisitos Técnicos y Dependencias (`platformio.ini`)
* **Plataforma:** `espressif32`
* **Placa:** `esp32-c3-devkitm-1` (con flags `-D ARDUINO_USB_MODE=1 -D ARDUINO_USB_CDC_ON_BOOT=1` para puerto serie USB nativo).
* **Librerías obligatorias:**
  * `adafruit/Adafruit GFX Library`
  * `adafruit/Adafruit SSD1306`
  * `adafruit/Adafruit DS3231 Library`
  * `bblanchon/ArduinoJson` (v7.x)

### Arquitectura del Código Firmware
1. **`config.h`:** Definición de constantes de pines (`I2C_SDA = 8`, `I2C_SCL = 9`, `LTC_OUT_PIN = 3`), UUIDs de BLE y tabla de frecuencias soportadas.
2. **`ltc_generator.h / .cpp` (Motor SMPTE Multi-Framerate):**
   * Debe soportar dinámicamente **23.976, 24, 25, 29.97, 30, 48 y 50 fps** (incluyendo flag *Drop-Frame* para 29.97).
   * Codificación estándar SMPTE de **80 bits por fotograma** mediante modulación *Bi-Phase Mark* (Manchester diferencial), incluyendo los 16 bits finales de palabra de sincronización (`0011 1111 1111 1101`).
   * **Precisión temporal:** Utilizar el periférico por hardware **RMT (Remote Control)** del ESP32 o un temporizador de alta resolución (`esp_timer` / `hw_timer_t`) recalculando dinámicamente la duración del medio bit (`half_bit_us = 1000000.0 / (fps * 80.0 * 2.0)`) para evitar *jitter* por interrupciones de radio Bluetooth.
3. **`rtc_manager.h / .cpp`:**
   * Sincronización y lectura del chip TCXO **DS3231**.
   * Mantiene la continuidad horaria aunque la caja se desconecte de la tablet.
4. **`ble_sync.h / .cpp` (Servidor BLE GATT):**
   * Nombre anunciante dinámico: `TC-BOX-01` (configurable o derivado de la MAC).
   * **Service UUID:** `4fafc201-1fb5-459e-8fcc-c5c9c331914b`
   * **Characteristic UUID (Sync Write):** `beb5483e-36e1-4688-b7f5-ea07361b26a6`
   * **Characteristic UUID (Status Notify/Read):** `a8b3f102-4c11-49a1-9e22-112233445566`
   * **Protocolo *Scheduled Jam-Sync*:** Al recibir el JSON `{"epoch": 1700000000000, "fps": 25.0, "delay": 2000, "name": "CAM A"}`, el ESP32 programa una alarma interna de alta precisión para iniciar la trama `00` exactamente tras `delay` milisegundos, logrando sincronización sub-milisegundo entre múltiples cajas simultáneas.
5. **`oled_ui.h / .cpp`:**
   * Interfaz gráfica limpia en la pantalla OLED 128x64:
     * Fila superior: Nombre asignado (`CAM A`), icono de estado BLE (`SYNCED` / `WAIT`) y FPS activos (`25.00 FPS`).
     * Centro (fuente grande): Timecode corriendo en tiempo real (`HH:MM:SS:FF`).
     * Fila inferior: Temperatura interna del TCXO DS3231 e indicador de modo LTC activo.

---

## FASE 3: Aplicación Maestro & Claqueta Digital para Tablet Android (PWA)

### Requisitos Técnicos
* **Tecnología:** HTML5, CSS3 y JavaScript ES6+ puro (sin frameworks pesados), instalable como **PWA** en Google Chrome para Android.
* **Orientación:** Optimizada para formato horizontal (*Landscape*) a pantalla completa (`Fullscreen API`).
* **Gestión de Energía:** Implementar `navigator.wakeLock.request('screen')` para evitar que la pantalla de la tablet se apague durante el rodaje.
* **Reloj Maestro:**
  * Consulta inicial a servidor horario HTTP/NTP (con fallback al reloj del sistema) para obtener la hora exacta.
  * Bucle de renderizado a 60 Hz mediante `requestAnimationFrame()` y `performance.now()` para calcular los fotogramas con suavidad visual frente a cámara.

### Diseño de Interfaz (Claqueta Digital + Panel BLE)
1. **Cabecera Animada (*Clapper Sticks*):**
   * Barra superior diagonal blanco/negro estilo cine.
   * Al tocar sobre ella: ejecuta animación de cierre, emite un destello blanco de 1 fotograma y genera un pitido corto de 1 kHz mediante **Web Audio API**.
   * Congela visualmente el número de Timecode en pantalla durante 2 segundos para facilitar su lectura al operador de cámara y luego incrementa automáticamente el contador de `TAKE` (+1).
2. **Display Central de Timecode:**
   * Números gigantes `HH:MM:SS:FF` en fuente monoespaciada de alto contraste.
   * Selector rápido de **FPS** (`23.976`, `24`, `25`, `29.97`, `30`, `48`, `50`) e indicador de estado de sincronización.
3. **Rejilla de Metadatos de Rodaje (Táctil):**
   * Campos grandes y editables con un toque: `ROLL` (ej. `A001`), `SCENE` (ej. `12A` con botones `+` / `-` y cambio de letra), `TAKE` (con botones `+1` / `-1`), `PROD / TITLE`, `DIRECTOR`, `DOP` y `DATE`.
4. **Cajón / Modal de Control BLE Master:**
   * Botón **"ESCANEAR CAJAS"** usando `navigator.bluetooth.requestDevice()` filtrando por el Service UUID `4fafc201-1fb5-459e-8fcc-c5c9c331914b`.
   * Permite enlazar múltiples dispositivos (`TC-BOX-01`, `TC-BOX-02`, etc.) y asignarles una etiqueta personalizada (`CAM A`, `ZOOM H6`, `CAM B`) desde la tablet.
   * Botón maestro **`JAM SYNC ALL`**: Calcula una marca de tiempo futura (`CurrentTime + 2000 ms`) y envía el paquete JSON de sincronización simultánea a todos los nodos conectados, actualizando además el reloj maestro de la propia claqueta.

---

## FASE 4: Validación, Compilación y Documentación

### Criterios de Aceptación y Tareas Finales
1. Ejecutar `pio run` dentro de `/firmware` verificando que la compilación para `esp32-c3-devkitm-1` finaliza con éxito (`SUCCESS`) y sin desbordamientos de memoria.
2. Verificar que todos los archivos de `/tablet-clapper-app` (`manifest.json`, `sw.js`, `index.html`, `styles.css`, `app.js`) son válidos y sirven correctamente mediante un servidor HTTPS/local.
3. Generar un archivo `README.md` en la raíz del repositorio con instrucciones claras para:
   * Flashear el código en las placas ESP32-C3 mediante PlatformIO.
   * Desplegar la PWA en GitHub Pages o servidor local para abrirla en Chrome en la tablet Android (requisito HTTPS para Web Bluetooth API).
   * Calibrar niveles de audio para cámaras Blackmagic y grabadoras Zoom.