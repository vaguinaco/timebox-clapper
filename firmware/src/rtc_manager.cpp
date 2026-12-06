#include "rtc_manager.h"

#include "config.h"

bool RtcManager::begin() {
    _present = _rtc.begin(&Wire);

    if (!_present) {
        Serial.println("[RTC] DS3231 no detectado en 0x68");
        return false;
    }

    _lostPower = _rtc.lostPower();

    if (_lostPower) {
        // Hora provisional hasta el próximo Jam-Sync desde la tablet.
        _rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
        Serial.println("[RTC] Pérdida de alimentación: hora provisional de compilación");
    }

    Serial.printf("[RTC] DS3231 OK, hora: %s\n", formattedNow().c_str());
    return true;
}

uint64_t RtcManager::nowEpochMs() {
    if (!_present) {
        return 0;
    }
    DateTime now = _rtc.now();
    return (uint64_t)now.unixtime() * 1000ULL;
}

bool RtcManager::setEpochMs(uint64_t epochMs) {
    if (!_present) {
        return false;
    }

    // El DS3231 solo tiene resolución de 1 s: redondear al segundo más
    // cercano minimiza el error de fase al programar un Jam-Sync.
    DateTime dt((uint32_t)((epochMs + 500ULL) / 1000ULL));
    _rtc.adjust(dt);

    const bool ok = (_rtc.now().unixtime() == dt.unixtime());
    if (ok) {
        _lostPower = false;
        Serial.printf("[RTC] Hora ajustada: %s\n", formattedNow().c_str());
    } else {
        Serial.println("[RTC] Error al ajustar la hora");
    }

    return ok;
}

float RtcManager::temperature() {
    if (!_present) {
        return NAN;
    }
    return _rtc.getTemperature();
}

String RtcManager::formattedNow() {
    if (!_present) {
        return String("--");
    }

    DateTime now = _rtc.now();
    char buf[32];
    snprintf(buf, sizeof(buf), "%04d-%02d-%02d %02d:%02d:%02d",
             now.year(), now.month(), now.day(),
             now.hour(), now.minute(), now.second());
    return String(buf);
}
