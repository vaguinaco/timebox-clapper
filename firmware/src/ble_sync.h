#pragma once

#include <Arduino.h>
#include <BLE.h>
#include <Preferences.h>

#include "config.h"

// ============================================================================
// ble_sync.h — Servidor BLE GATT y protocolo Scheduled Jam-Sync
// (API BLE de Arduino-ESP32 core 4.x)
// ============================================================================

struct SyncRequest {
    bool valid = false;
    uint64_t epochMs = 0;
    double fps = DEFAULT_FPS;
    uint32_t delayMs = DEFAULT_DELAY_MS;
    bool dropFrame = false;
    uint32_t receivedMs = 0;
    char label[MAX_BOX_LABEL + 1] = {};
};

struct BoxStatus {
    char label[MAX_BOX_LABEL + 1] = {};
    double fps = DEFAULT_FPS;
    bool dropFrame = false;
    bool ltcRunning = false;
    bool synced = false;
    char timecode[12] = "00:00:00:00";
    float temperature = 0.0f;
    bool rtcOk = false;
};

class BleSync {
public:
    bool begin();

    // Devuelve true una sola vez por cada paquete de sincronización recibido.
    bool consumeSyncRequest(SyncRequest& out);

    // Actualiza la characteristic de estado y emite una notificación.
    void updateStatus(const BoxStatus& status);

    bool isConnected() const { return _connected; }
    const char* deviceName() const { return _deviceName; }
    const char* label() const { return _label; }

    // Guarda la etiqueta (CAM A, ZOOM H6...) en NVS.
    void setLabel(const char* label);

private:
    void handleSyncWrite(const String& value);

    BLEServer _server;
    BLECharacteristic _syncChar;
    BLECharacteristic _statusChar;

    volatile bool _connected = false;
    bool _prefsReady = false;
    Preferences _prefs;

    char _deviceName[24] = {};
    char _label[MAX_BOX_LABEL + 1] = "BOX";
    SyncRequest _pending;

    mutable portMUX_TYPE _mux = portMUX_INITIALIZER_UNLOCKED;
};
