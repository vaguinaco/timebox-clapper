#include <Arduino.h>
#include <Wire.h>

#include "ble_sync.h"
#include "config.h"
#include "ltc_generator.h"
#include "oled_ui.h"
#include "rtc_manager.h"

// ============================================================================
// main.cpp — Nodo esclavo Timecode Box
// ----------------------------------------------------------------------------
// Flujo:
//   1. I2C (DS3231 + OLED), motor LTC por RMT y servidor BLE GATT.
//   2. Al arrancar, LTC corre libre tomando la hora del RTC.
//   3. Cada paquete Jam-Sync de la tablet ajusta el RTC a (epoch - delay) y
//      programa el arranque de la trama en el instante "epoch".
//   4. La OLED y la characteristic de estado se refrescan periódicamente.
// ============================================================================

namespace {

RtcManager rtc;
LtcGenerator ltc;
BleSync ble;
OledUi oled;

constexpr uint32_t RENDER_INTERVAL_MS = 100;  // 10 Hz OLED
constexpr uint32_t STATUS_INTERVAL_MS = 500;  // 2 Hz notificación BLE
constexpr uint32_t TEMP_INTERVAL_MS = 5000;   // DS3231 cada 5 s
constexpr uint32_t RETRY_INTERVAL_MS = 10000;

uint32_t lastRenderMs = 0;
uint32_t lastStatusMs = 0;
uint32_t lastTempMs = 0;
uint32_t lastRetryMs = 0;
float temperature = NAN;
bool oledReady = false;
bool bleReady = false;

// Reloj local de alta resolución anclado al Jam-Sync: representa la hora
// Unix estimada entre sincronizaciones (el DS3231 solo da segundos).
bool anchorValid = false;
uint64_t anchorEpochMs = 0;
uint32_t anchorMillis = 0;

uint64_t estimatedEpochMs() {
    if (anchorValid) {
        const int32_t delta = (int32_t)(millis() - anchorMillis);
        const int64_t estimate = (int64_t)anchorEpochMs + delta;
        return estimate > 0 ? (uint64_t)estimate : 0;
    }
    if (rtc.isPresent()) {
        return rtc.nowEpochMs();
    }
    return (uint64_t)millis();
}

void formatTimecode(const Timecode& tc, char* out, size_t length) {
    const unsigned hh = tc.hours % 24u;
    const unsigned mm = tc.minutes % 60u;
    const unsigned ss = tc.seconds % 60u;
    const unsigned ff = tc.frames % 100u;
    snprintf(out, length, "%02u:%02u:%02u:%02u", hh, mm, ss, ff);
}

Timecode freeRunTimecode() {
    const FpsOption* opt = findFpsOption(ltc.getFps());
    if (opt == nullptr) {
        opt = &FPS_OPTIONS[2];
    }

    return LtcGenerator::timecodeFromFrameCount(
        LtcGenerator::frameCountFromEpoch(estimatedEpochMs(), *opt), *opt,
        ltc.getDropFrame());
}

void applySyncRequest(const SyncRequest& request) {
    // Descontar el tiempo transcurrido desde que el paquete llegó por BLE
    // (el bucle principal puede estar refrescando la OLED).
    const uint32_t elapsedMs = millis() - request.receivedMs;
    uint32_t remainingMs = 10;
    if (request.delayMs > elapsedMs) {
        remainingMs = request.delayMs - elapsedMs;
    }

    if (request.label[0] != '\0') {
        ble.setLabel(request.label);
    }

    // Anclar el reloj local al instante en que debe sonar la primera trama.
    anchorEpochMs = request.epochMs;
    anchorMillis = millis() + remainingMs;
    anchorValid = true;

    // Programar primero el LTC (minimiza la latencia hasta el arranque) y
    // ajustar después el RTC para que mantenga la hora sin la tablet.
    ltc.scheduleStart(request.epochMs, request.fps, request.dropFrame,
                      remainingMs);

    // La trama "epoch" empieza tras "delay" ms: ahora son (epoch - delay).
    const uint64_t setToMs = (request.epochMs > request.delayMs)
                                 ? request.epochMs - request.delayMs
                                 : 0;
    if (rtc.isPresent()) {
        if (!rtc.setEpochMs(setToMs)) {
            Serial.println("[SYNC] No se pudo ajustar el RTC");
        }
    } else {
        Serial.println("[SYNC] Sin RTC: solo se programa el LTC");
    }

    Serial.printf("[SYNC] '%s' | %.3f fps%s | arranque en %lu ms\n",
                  ble.label(), request.fps,
                  request.dropFrame ? " DF" : " NDF",
                  (unsigned long)remainingMs);
}

void renderOled() {
    if (!oledReady) {
        return;
    }

    static char tcText[12] = "00:00:00:00";
    const Timecode tc = ltc.isRunning() ? ltc.getTimecode() : freeRunTimecode();
    formatTimecode(tc, tcText, sizeof(tcText));

    OledStatus status;
    status.label = ble.label();
    status.bleStatus = ble.isConnected() ? "SYNCED" : "WAIT";
    status.fps = ltc.getFps();
    status.dropFrame = ltc.getDropFrame();
    status.ltcRunning = ltc.isRunning();
    status.timecode = tcText;
    status.temperature = temperature;
    status.rtcOk = rtc.isPresent();

    oled.render(status);
}

void updateBleStatus() {
    if (!bleReady) {
        return;
    }

    const Timecode tc = ltc.isRunning() ? ltc.getTimecode() : freeRunTimecode();

    BoxStatus status;
    strncpy(status.label, ble.label(), MAX_BOX_LABEL);
    status.label[MAX_BOX_LABEL] = '\0';
    status.fps = ltc.getFps();
    status.dropFrame = ltc.getDropFrame();
    status.ltcRunning = ltc.isRunning();
    status.synced = ble.isConnected();
    formatTimecode(tc, status.timecode, sizeof(status.timecode));
    status.temperature = temperature;
    status.rtcOk = rtc.isPresent();

    ble.updateStatus(status);
}

} // namespace

void setup() {
    Serial.begin(115200);
    delay(300);

    Serial.println();
    Serial.println("==============================================");
    Serial.println(" Timecode Box - Nodo esclavo ESP32-C3");
    Serial.println(" SMPTE LTC + DS3231 + BLE GATT + OLED");
    Serial.println("==============================================");

    Wire.begin(I2C_SDA, I2C_SCL, 400000);
    Wire.setTimeOut(50);

    const bool rtcOk = rtc.begin();
    Serial.printf("[BOOT] RTC: %s\n", rtcOk ? "OK" : "ausente");

    oledReady = oled.begin();
    Serial.printf("[BOOT] OLED: %s\n", oledReady ? "OK" : "ausente");

    const bool ltcOk = ltc.begin();
    Serial.printf("[BOOT] LTC: %s\n", ltcOk ? "OK" : "error");

    if (ltcOk) {
        const uint64_t epochMs =
            rtc.isPresent() ? rtc.nowEpochMs() : (uint64_t)millis();
        ltc.startImmediate(epochMs, DEFAULT_FPS, false);
        Serial.printf("[BOOT] Free-run LTC a %.3f fps (%s)\n", DEFAULT_FPS,
                      rtc.isPresent() ? "hora del RTC"
                                      : "sin RTC, reloj interno");
    }

    bleReady = ble.begin();
    Serial.printf("[BOOT] BLE: %s\n", bleReady ? "OK" : "error");

    temperature = rtc.temperature();
    lastTempMs = millis();
    lastRetryMs = millis();

    renderOled();
    updateBleStatus();
}

void loop() {
    const uint32_t now = millis();

    // --- Jam-Sync recibido por BLE ---
    SyncRequest request;
    if (ble.consumeSyncRequest(request)) {
        applySyncRequest(request);
        updateBleStatus();
    }

    // --- Refresco de pantalla ---
    if (now - lastRenderMs >= RENDER_INTERVAL_MS) {
        lastRenderMs = now;
        renderOled();
    }

    // --- Notificación BLE de estado ---
    if (now - lastStatusMs >= STATUS_INTERVAL_MS) {
        lastStatusMs = now;
        updateBleStatus();
    }

    // --- Temperatura del TCXO ---
    if (now - lastTempMs >= TEMP_INTERVAL_MS) {
        lastTempMs = now;
        if (rtc.isPresent()) {
            temperature = rtc.temperature();
        }
    }

    // --- Reintento de inicialización de la pantalla si estaba ausente ---
    if (!oledReady && now - lastRetryMs >= RETRY_INTERVAL_MS) {
        lastRetryMs = now;
        oledReady = oled.begin();
        if (oledReady) {
            Serial.println("[OLED] Reconectada");
        }
    }

    delay(5);
}
