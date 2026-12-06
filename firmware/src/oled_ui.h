#pragma once

#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Arduino.h>
#include <Wire.h>

#include "config.h"

// ============================================================================
// oled_ui.h — Interfaz OLED SSD1306 128x64
// ============================================================================

struct OledStatus {
    const char* label = "BOX";
    const char* bleStatus = "WAIT"; // "SYNCED" / "WAIT"
    double fps = DEFAULT_FPS;
    bool dropFrame = false;
    bool ltcRunning = false;
    const char* timecode = "00:00:00:00";
    float temperature = 0.0f;
    bool rtcOk = false;
};

class OledUi {
public:
    bool begin();
    void render(const OledStatus& status);

private:
    void drawTimecode(const char* timecode, int y);
    void drawDigit(int x, int y, int digit);
    void drawColon(int x, int y);

    Adafruit_SSD1306 _display{128, 64, &Wire, -1};
};
