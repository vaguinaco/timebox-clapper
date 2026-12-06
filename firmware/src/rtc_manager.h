#pragma once

#include <Arduino.h>
#include <RTClib.h>

// ============================================================================
// rtc_manager.h — Gestión del RTC DS3231 (TCXO)
// ============================================================================

class RtcManager {
public:
    // Inicializa I2C y el DS3231. Si perdió la hora, la ajusta a la fecha
    // de compilación del firmware (hasta el próximo Jam-Sync).
    bool begin();

    bool isPresent() const { return _present; }
    bool lostPower() const { return _lostPower; }

    // Hora Unix en milisegundos (resolución de 1 s del DS3231).
    uint64_t nowEpochMs();

    // Ajusta el RTC a una marca Unix en milisegundos.
    bool setEpochMs(uint64_t epochMs);

    // Temperatura interna del TCXO en grados Celsius.
    float temperature();

    // Fecha/hora formateada para el log serie.
    String formattedNow();

private:
    RTC_DS3231 _rtc;
    bool _present = false;
    bool _lostPower = false;
};
