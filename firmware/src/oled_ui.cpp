#include "oled_ui.h"

#include <math.h>
#include <string.h>

// ============================================================================
// oled_ui.cpp — Pantalla OLED 128x64
// Fila superior: nombre, estado BLE y FPS.
// Centro: timecode grande en fuente de 7 segmentos.
// Fila inferior: temperatura del DS3231 y estado LTC.
// ============================================================================

bool OledUi::begin() {
    // Wire ya fue inicializado en main con SDA/SCL del hardware.
    if (!_display.begin(SSD1306_SWITCHCAPVCC, OLED_I2C_ADDR, true, false)) {
        Serial.println("[OLED] SSD1306 no detectado en 0x3C");
        return false;
    }

    _display.clearDisplay();
    _display.setTextColor(SSD1306_WHITE);
    _display.setTextWrap(false);
    _display.display();

    Serial.println("[OLED] SSD1306 128x64 OK");
    return true;
}

void OledUi::render(const OledStatus& status) {
    _display.clearDisplay();
    _display.setTextSize(1);
    _display.setTextColor(SSD1306_WHITE);

    // --- Fila superior: nombre + estado BLE ---
    char label[11] = {};
    snprintf(label, sizeof(label), "%.10s",
             (status.label != nullptr && status.label[0] != '\0')
                 ? status.label
                 : "BOX");
    _display.setCursor(0, 0);
    _display.print(label);

    const char* ble =
        (status.bleStatus != nullptr && status.bleStatus[0] != '\0')
            ? status.bleStatus
            : "WAIT";
    int bleX = 128 - (int)strlen(ble) * 6;
    if (bleX < 0) {
        bleX = 0;
    }
    _display.setCursor(bleX, 0);
    _display.print(ble);

    // --- FPS y modo drop-frame ---
    char fpsText[16] = {};
    snprintf(fpsText, sizeof(fpsText), "%.3f FPS", status.fps);
    _display.setCursor(0, 9);
    _display.print(fpsText);

    if (fabs(status.fps - 29.97) < 0.05) {
        const char* mode = status.dropFrame ? "DF" : "NDF";
        _display.setCursor(128 - (int)strlen(mode) * 6, 9);
        _display.print(mode);
    }

    // --- Timecode grande ---
    const char* tc =
        (status.timecode != nullptr && strlen(status.timecode) >= 11)
            ? status.timecode
            : "00:00:00:00";
    drawTimecode(tc, 21);

    // --- Fila inferior: temperatura + LTC ---
    char tempText[16] = {};
    if (status.rtcOk && !isnan(status.temperature)) {
        snprintf(tempText, sizeof(tempText), "%.1fC", status.temperature);
    } else {
        snprintf(tempText, sizeof(tempText), "RTC --");
    }
    _display.setCursor(0, 54);
    _display.print(tempText);

    const char* ltc = status.ltcRunning ? "LTC ON" : "LTC --";
    _display.setCursor(128 - (int)strlen(ltc) * 6, 54);
    _display.print(ltc);

    _display.display();
}

void OledUi::drawTimecode(const char* timecode, int y) {
    int x = 10;

    for (int i = 0; i < 11 && timecode[i] != '\0'; i++) {
        if (timecode[i] == ':') {
            drawColon(x + 1, y + 7);
            x += 4;
        } else {
            int digit = timecode[i] - '0';
            if (digit < 0 || digit > 9) {
                digit = 0;
            }
            drawDigit(x, y, digit);
            x += 12;
        }
    }
}

void OledUi::drawDigit(int x, int y, int digit) {
    //             A B C D E F G
    static const uint8_t SEGMENTS[10] = {
        0b0111111, // 0
        0b0000110, // 1
        0b1011011, // 2
        0b1001111, // 3
        0b1100110, // 4
        0b1101101, // 5
        0b1111101, // 6
        0b0000111, // 7
        0b1111111, // 8
        0b1101111, // 9
    };

    const uint8_t segments = SEGMENTS[digit];

    if (segments & 0x01) _display.fillRect(x + 3, y, 6, 2, SSD1306_WHITE);        // A
    if (segments & 0x02) _display.fillRect(x + 9, y + 2, 2, 9, SSD1306_WHITE);    // B
    if (segments & 0x04) _display.fillRect(x + 9, y + 13, 2, 9, SSD1306_WHITE);   // C
    if (segments & 0x08) _display.fillRect(x + 3, y + 22, 6, 2, SSD1306_WHITE);   // D
    if (segments & 0x10) _display.fillRect(x + 1, y + 13, 2, 9, SSD1306_WHITE);   // E
    if (segments & 0x20) _display.fillRect(x + 1, y + 2, 2, 9, SSD1306_WHITE);    // F
    if (segments & 0x40) _display.fillRect(x + 3, y + 11, 6, 2, SSD1306_WHITE);   // G
}

void OledUi::drawColon(int x, int y) {
    _display.fillRect(x, y, 2, 2, SSD1306_WHITE);
    _display.fillRect(x, y + 9, 2, 2, SSD1306_WHITE);
}
