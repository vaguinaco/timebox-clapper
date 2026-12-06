#pragma once

#include <Arduino.h>
#include <stddef.h>
#include <stdint.h>

// ============================================================================
// config.h — Configuración global del nodo esclavo Timecode Box
// ============================================================================

// ---------------------------------------------------------------------------
// Hardware (ESP32-C3 SuperMini / Zero)
// ---------------------------------------------------------------------------
#define I2C_SDA 8
#define I2C_SCL 9
#define OLED_I2C_ADDR 0x3C
#define DS3231_I2C_ADDR 0x68
#define LTC_OUT_PIN 3

// ---------------------------------------------------------------------------
// BLE GATT
// ---------------------------------------------------------------------------
#define BLE_SERVICE_UUID "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define BLE_SYNC_CHAR_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a6"
#define BLE_STATUS_CHAR_UUID "a8b3f102-4c11-49a1-9e22-112233445566"
#define BLE_NAME_PREFIX "TC-BOX-"
#define BLE_PREFERRED_MTU 185

// ---------------------------------------------------------------------------
// Valores por defecto
// ---------------------------------------------------------------------------
#define DEFAULT_FPS 25.0
#define DEFAULT_DELAY_MS 2000
#define MAX_BOX_LABEL 23
#define STATUS_JSON_MAX 160

// ---------------------------------------------------------------------------
// Tabla de framerates soportados
// ---------------------------------------------------------------------------
struct FpsOption {
    float fps;              // Valor nominal (23.976, 24, ...)
    uint32_t num;           // Numerador de la tasa real
    uint32_t den;           // Denominador de la tasa real
    uint8_t labelFps;       // FPS de etiqueta del timecode (24, 25, 30...)
    bool supportsDropFrame; // Solo 29.97
    uint8_t ltcDivisor;     // 1 = una trama por codeword; 2 = par (48/50p)
};

static const FpsOption FPS_OPTIONS[] = {
    {23.976f, 24000, 1001, 24, false, 1},
    {24.0f, 24, 1, 24, false, 1},
    {25.0f, 25, 1, 25, false, 1},
    {29.97f, 30000, 1001, 30, true, 1},
    {30.0f, 30, 1, 30, false, 1},
    // SMPTE ST 12-1 §12: por encima de 30 fps el código cuenta pares de
    // tramas (48p -> 24, 50p -> 25 direcciones por segundo).
    {48.0f, 48, 1, 24, false, 2},
    {50.0f, 50, 1, 25, false, 2},
};

static const size_t FPS_OPTION_COUNT =
    sizeof(FPS_OPTIONS) / sizeof(FPS_OPTIONS[0]);

// Busca una opción por valor nominal con tolerancia (acepta 23.98, 29.970...)
static inline const FpsOption* findFpsOption(double fps) {
    for (size_t i = 0; i < FPS_OPTION_COUNT; i++) {
        if (fabs(fps - (double)FPS_OPTIONS[i].fps) < 0.05) {
            return &FPS_OPTIONS[i];
        }
    }
    return nullptr;
}
