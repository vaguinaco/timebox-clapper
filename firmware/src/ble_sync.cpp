#include "ble_sync.h"

#include <ArduinoJson.h>
#include <math.h>

// ============================================================================
// ble_sync.cpp — GATT server (BLE core 4.x)
// Service: 4fafc201-1fb5-459e-8fcc-c5c9c331914b
// Sync:    beb5483e-36e1-4688-b7f5-ea07361b26a6 (write)
// Status:  a8b3f102-4c11-49a1-9e22-112233445566 (read/notify)
// ============================================================================

namespace {

const BLEUUID SERVICE_UUID(BLE_SERVICE_UUID);
const BLEUUID SYNC_UUID(BLE_SYNC_CHAR_UUID);
const BLEUUID STATUS_UUID(BLE_STATUS_CHAR_UUID);

void sanitizeLabel(const char* src, char* dst, size_t maxLen) {
    dst[0] = '\0';
    if (src == nullptr) {
        return;
    }

    while (*src == ' ') {
        src++;
    }

    size_t j = 0;
    for (; *src != '\0' && j < maxLen; src++) {
        char c = *src;
        if ((unsigned char)c < 0x20 || c == '"' || c == '\\') {
            c = ' ';
        }
        dst[j++] = c;
    }

    while (j > 0 && dst[j - 1] == ' ') {
        j--;
    }
    dst[j] = '\0';
}

} // namespace

bool BleSync::begin() {
    const uint64_t mac = ESP.getEfuseMac();
    snprintf(_deviceName, sizeof(_deviceName), BLE_NAME_PREFIX "%02X",
             (uint8_t)(mac & 0xFF));

    _prefsReady = _prefs.begin("tcbox", false);
    if (_prefsReady) {
        const String saved = _prefs.getString("label", "");
        if (saved.length() > 0) {
            sanitizeLabel(saved.c_str(), _label, MAX_BOX_LABEL);
        }
    }

    BTStatus status = BLE.begin(_deviceName);
    if (!status) {
        Serial.printf("[BLE] begin: %s\n", status.toString());
        return false;
    }

    status = BLE.setMTU(BLE_PREFERRED_MTU);
    if (!status) {
        Serial.printf("[BLE] setMTU: %s\n", status.toString());
    }

    _server = BLE.createServer();
    if (!_server) {
        Serial.println("[BLE] No se pudo crear el servidor");
        return false;
    }

    _server.advertiseOnDisconnect(true);

    _server.onConnect([this](BLEServer& server, const BLEConnInfo& conn) {
        (void)server;
        _connected = true;
        Serial.printf("[BLE] Tablet conectada a %s (MTU %u)\n", _deviceName,
                      conn.getMTU());
    });

    _server.onDisconnect(
        [this](BLEServer& server, const BLEConnInfo& conn, uint8_t reason) {
            (void)server;
            (void)conn;
            _connected = false;
            Serial.printf("[BLE] Tablet desconectada (0x%02X); advertising "
                          "automático\n",
                          reason);
        });

    BLEService service = _server.createService(SERVICE_UUID);
    if (!service) {
        Serial.println("[BLE] No se pudo crear el servicio");
        return false;
    }

    _syncChar = service.createCharacteristic(
        SYNC_UUID, BLEProperty::Write | BLEProperty::WriteNR,
        BLEPermission::WriteOpen);
    if (!_syncChar) {
        Serial.println("[BLE] No se pudo crear la characteristic de sync");
        return false;
    }
    _syncChar.onWrite(
        [this](BLECharacteristic& characteristic, const BLEConnInfo& conn) {
            (void)conn;
            handleSyncWrite(characteristic.getStringValue());
        });

    _statusChar = service.createCharacteristic(
        STATUS_UUID, BLEProperty::Read | BLEProperty::Notify,
        BLEPermission::ReadOpen);
    if (!_statusChar) {
        Serial.println("[BLE] No se pudo crear la characteristic de estado");
        return false;
    }

    const String initialStatus =
        "{\"name\":\"BOX\",\"fps\":25.0,\"tc\":\"00:00:00:00\","
        "\"ltc\":false,\"sync\":false,\"temp\":0.0,\"rtc\":false}";
    _statusChar.setValue(initialStatus);

    status = _server.start();
    if (!status) {
        Serial.printf("[BLE] server.start: %s\n", status.toString());
        return false;
    }

    BLEAdvertising advertising = BLE.getAdvertising();
    advertising.addServiceUUID(SERVICE_UUID);
    advertising.setName(_deviceName);
    advertising.setScanResponse(true);
    advertising.setMinPreferred(0x06);
    advertising.setMaxPreferred(0x12);
    status = advertising.start();
    if (!status) {
        Serial.printf("[BLE] advertising.start: %s\n", status.toString());
        return false;
    }

    Serial.printf("[BLE] Anunciando %s con servicio %s\n", _deviceName,
                  BLE_SERVICE_UUID);
    Serial.printf("[BLE] Etiqueta actual: %s\n", _label);
    return true;
}

void BleSync::handleSyncWrite(const String& value) {
    JsonDocument doc;
    const DeserializationError error = deserializeJson(doc, value);

    if (error) {
        Serial.printf("[BLE] JSON inválido: %s\n", error.c_str());
        return;
    }

    const uint64_t epoch = doc["epoch"] | 0ULL;
    const double fps = doc["fps"] | DEFAULT_FPS;
    uint32_t delayMs = doc["delay"] | DEFAULT_DELAY_MS;
    const char* rawName = doc["name"] | "";

    const FpsOption* opt = findFpsOption(fps);
    if (opt == nullptr) {
        Serial.printf("[BLE] FPS no soportado: %.3f\n", fps);
        return;
    }

    if (epoch == 0) {
        Serial.println("[BLE] Paquete sin epoch válido");
        return;
    }

    bool dropFrame = opt->supportsDropFrame;
    if (!doc["df"].isNull()) {
        dropFrame = doc["df"].as<bool>();
    } else if (!doc["dropFrame"].isNull()) {
        dropFrame = doc["dropFrame"].as<bool>();
    }
    if (!opt->supportsDropFrame) {
        dropFrame = false;
    }

    char name[MAX_BOX_LABEL + 1] = {};
    sanitizeLabel(rawName, name, MAX_BOX_LABEL);
    if (delayMs > 60000) {
        delayMs = 60000;
    }

    portENTER_CRITICAL(&_mux);
    if (name[0] == '\0') {
        strncpy(name, _label, MAX_BOX_LABEL);
        name[MAX_BOX_LABEL] = '\0';
    }
    _pending.valid = true;
    _pending.epochMs = epoch;
    _pending.fps = fps;
    _pending.delayMs = delayMs;
    _pending.dropFrame = dropFrame;
    _pending.receivedMs = millis();
    strncpy(_pending.label, name, MAX_BOX_LABEL);
    _pending.label[MAX_BOX_LABEL] = '\0';
    portEXIT_CRITICAL(&_mux);

    Serial.printf(
        "[BLE] Jam-Sync: epoch=%llu fps=%.3f df=%d delay=%lu name=%s\n",
        (unsigned long long)epoch, fps, dropFrame ? 1 : 0,
        (unsigned long)delayMs, name);
}

bool BleSync::consumeSyncRequest(SyncRequest& out) {
    bool received = false;

    portENTER_CRITICAL(&_mux);
    if (_pending.valid) {
        out = _pending;
        _pending.valid = false;
        received = true;
    }
    portEXIT_CRITICAL(&_mux);

    return received;
}

void BleSync::setLabel(const char* label) {
    char clean[MAX_BOX_LABEL + 1] = {};
    sanitizeLabel(label, clean, MAX_BOX_LABEL);
    if (clean[0] == '\0') {
        return;
    }

    portENTER_CRITICAL(&_mux);
    strncpy(_label, clean, MAX_BOX_LABEL);
    _label[MAX_BOX_LABEL] = '\0';
    portEXIT_CRITICAL(&_mux);

    if (_prefsReady) {
        _prefs.putString("label", clean);
    }
}

void BleSync::updateStatus(const BoxStatus& status) {
    if (!_statusChar) {
        return;
    }

    char label[MAX_BOX_LABEL + 1] = {};
    portENTER_CRITICAL(&_mux);
    strncpy(label, status.label[0] != '\0' ? status.label : _label,
            MAX_BOX_LABEL);
    label[MAX_BOX_LABEL] = '\0';
    portEXIT_CRITICAL(&_mux);

    const float temperature =
        isnan(status.temperature) ? 0.0f : status.temperature;

    char json[STATUS_JSON_MAX] = {};
    const int length = snprintf(
        json, sizeof(json),
        "{\"name\":\"%s\",\"fps\":%.3f,\"df\":%s,\"tc\":\"%s\","
        "\"ltc\":%s,\"sync\":%s,\"temp\":%.1f,\"rtc\":%s}",
        label, status.fps, status.dropFrame ? "true" : "false",
        status.timecode, status.ltcRunning ? "true" : "false",
        status.synced ? "true" : "false", temperature,
        status.rtcOk ? "true" : "false");

    if (length <= 0 || (size_t)length >= sizeof(json)) {
        Serial.println("[BLE] Estado demasiado largo, no enviado");
        return;
    }

    _statusChar.setValue((const uint8_t*)json, (size_t)length);
    if (_statusChar.getSubscribedCount() > 0) {
        _statusChar.notify();
    }
}
