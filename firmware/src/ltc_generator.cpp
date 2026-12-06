#include "ltc_generator.h"

#include <esp_err.h>
#include <math.h>
#include <string.h>

// ============================================================================
// ltc_generator.cpp — Motor SMPTE LTC por RMT
// ----------------------------------------------------------------------------
// Cada codeword LTC tiene 80 bits y se emite como 80 símbolos RMT (un símbolo
// por bit, con dos medios bits). El RMT de la ESP32-C3 dispone de 48 símbolos
// de memoria por canal, por lo que cada codeword se divide en 2 transacciones
// de 40 símbolos que se mantienen encoladas de forma continua.
//
// En 48p/50p el codeword cubre un par de tramas de vídeo y la dirección LTC
// cuenta 24/25 por segundo (SMPTE ST 12-1 §12), igual que los generadores
// comerciales (p. ej. Tentacle Sync).
// ============================================================================

namespace {

void setBcd(uint8_t* bits, int offset, uint8_t value, int count) {
    for (int i = 0; i < count; i++) {
        bits[offset + i] = (value >> i) & 0x01;
    }
}

// Palabra de sincronización SMPTE: 0011 1111 1111 1101 en orden de emisión.
const uint8_t LTC_SYNC[16] = {
    0, 0, 1, 1, 1, 1, 1, 1,
    1, 1, 1, 1, 1, 1, 0, 1,
};

} // namespace

bool LtcGenerator::begin() {
    pinMode(LTC_OUT_PIN, OUTPUT);
    digitalWrite(LTC_OUT_PIN, LOW);

    _cmdQueue = xQueueCreate(8, sizeof(uint8_t));
    _doneSem = xSemaphoreCreateCounting(IN_FLIGHT_MAX, 0);
    if (_cmdQueue == nullptr || _doneSem == nullptr) {
        Serial.println("[LTC] No se pudieron crear colas RTOS");
        return false;
    }

    rmt_tx_channel_config_t txCfg = {};
    txCfg.clk_src = RMT_CLK_SRC_DEFAULT;
    txCfg.gpio_num = (gpio_num_t)LTC_OUT_PIN;
    txCfg.resolution_hz = RMT_RESOLUTION_HZ;
    txCfg.mem_block_symbols = 48;
    txCfg.trans_queue_depth = 8;

    esp_err_t err = rmt_new_tx_channel(&txCfg, &_rmtChan);
    if (err != ESP_OK) {
        Serial.printf("[LTC] rmt_new_tx_channel: %s\n", esp_err_to_name(err));
        return false;
    }

    rmt_copy_encoder_config_t copyCfg = {};
    err = rmt_new_copy_encoder(&copyCfg, &_copyEncoder);
    if (err != ESP_OK) {
        Serial.printf("[LTC] rmt_new_copy_encoder: %s\n", esp_err_to_name(err));
        return false;
    }

    rmt_tx_event_callbacks_t callbacks = {};
    callbacks.on_trans_done = &LtcGenerator::onTransDone;
    err = rmt_tx_register_event_callbacks(_rmtChan, &callbacks, this);
    if (err != ESP_OK) {
        Serial.printf("[LTC] rmt_tx_register_event_callbacks: %s\n",
                      esp_err_to_name(err));
        return false;
    }

    esp_timer_create_args_t timerArgs = {};
    timerArgs.callback = &LtcGenerator::onStartTimer;
    timerArgs.arg = this;
    timerArgs.dispatch_method = ESP_TIMER_TASK;
    timerArgs.name = "ltc_start";
    err = esp_timer_create(&timerArgs, &_startTimer);
    if (err != ESP_OK) {
        Serial.printf("[LTC] esp_timer_create: %s\n", esp_err_to_name(err));
        return false;
    }

    BaseType_t ok = xTaskCreatePinnedToCore(taskEntry, "ltc", 6144, this, 10,
                                            &_task, 0);
    if (ok != pdPASS) {
        Serial.println("[LTC] No se pudo crear la tarea LTC");
        return false;
    }

    Serial.println("[LTC] Motor RMT listo (40 MHz, 80 bits/trama)");
    return true;
}

void LtcGenerator::taskEntry(void* arg) {
    static_cast<LtcGenerator*>(arg)->taskLoop();
}

void LtcGenerator::taskLoop() {
    for (;;) {
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);

        uint8_t cmd;
        while (_cmdQueue != nullptr &&
               xQueueReceive(_cmdQueue, &cmd, 0) == pdTRUE) {
            handleCommand(cmd);
        }

        if (_timerFired) {
            _timerFired = false;
            if (_scheduled) {
                _scheduled = false;
                startEngine();
            }
        }

        while (_doneSem != nullptr && xSemaphoreTake(_doneSem, 0) == pdTRUE) {
            onChunkDone();
        }
    }
}

void LtcGenerator::handleCommand(uint8_t cmd) {
    switch (cmd) {
    case CMD_SCHEDULE: {
        stopEngine();
        esp_timer_stop(_startTimer);
        _timerFired = false;

        if (!applyPending()) {
            return;
        }

        uint32_t delayMs = 0;
        portENTER_CRITICAL(&_pendingMux);
        delayMs = _pendingDelayMs;
        portEXIT_CRITICAL(&_pendingMux);

        if (delayMs < 10) {
            delayMs = 10;
        }

        _scheduled = true;
        esp_err_t err =
            esp_timer_start_once(_startTimer, (uint64_t)delayMs * 1000ULL);
        if (err != ESP_OK) {
            Serial.printf("[LTC] esp_timer_start_once: %s\n",
                          esp_err_to_name(err));
            _scheduled = false;
            return;
        }

        Timecode tc = getTimecode();
        Serial.printf("[LTC] Jam programado en %lu ms -> %02u:%02u:%02u:%02u\n",
                      (unsigned long)delayMs, tc.hours, tc.minutes, tc.seconds,
                      tc.frames);
        break;
    }

    case CMD_START: {
        stopEngine();
        esp_timer_stop(_startTimer);
        _timerFired = false;
        if (applyPending()) {
            _scheduled = false;
            startEngine();
        }
        break;
    }

    case CMD_STOP:
        esp_timer_stop(_startTimer);
        _timerFired = false;
        _scheduled = false;
        stopEngine();
        break;
    }
}

bool LtcGenerator::applyPending() {
    portENTER_CRITICAL(&_pendingMux);
    double fps = _pendingFps;
    bool dropFrame = _pendingDropFrame;
    uint64_t epochMs = _pendingEpochMs;
    portEXIT_CRITICAL(&_pendingMux);

    const FpsOption* opt = findFpsOption(fps);
    if (opt == nullptr) {
        Serial.printf("[LTC] FPS no soportado: %.3f\n", fps);
        return false;
    }

    uint32_t frameCount = frameCountFromEpoch(epochMs, *opt);

    portENTER_CRITICAL(&_stateMux);
    _fps = fps;
    _dropFrame = dropFrame && opt->supportsDropFrame;
    _fpsOption = opt;
    _currentFrameCounter = frameCount;
    portEXIT_CRITICAL(&_stateMux);

    return true;
}

void LtcGenerator::startEngine() {
    stopEngine();

    _nextFrameCounter = _currentFrameCounter;
    _chunkInFrame = 0;
    _writeIndex = 0;
    _readIndex = 0;
    _inFlight = 0;
    _startLevel = true;

    esp_err_t err = rmt_enable(_rmtChan);
    if (err != ESP_OK) {
        Serial.printf("[LTC] rmt_enable: %s\n", esp_err_to_name(err));
        return;
    }
    _enabled = true;
    _running = true;

    for (int i = 0; i < IN_FLIGHT_MAX; i++) {
        enqueueChunk();
    }

    Timecode tc = getTimecode();
    Serial.printf("[LTC] RUN %.3f fps%s -> %02u:%02u:%02u:%02u\n", getFps(),
                  getDropFrame() ? " DF" : "", tc.hours, tc.minutes,
                  tc.seconds, tc.frames);
}

void LtcGenerator::stopEngine() {
    _running = false;

    if (_enabled) {
        rmt_disable(_rmtChan);
        _enabled = false;
    }

    if (_doneSem != nullptr) {
        while (xSemaphoreTake(_doneSem, 0) == pdTRUE) {
        }
    }

    _inFlight = 0;
    digitalWrite(LTC_OUT_PIN, LOW);
}

void LtcGenerator::enqueueChunk() {
    if (!_running || _inFlight >= IN_FLIGHT_MAX) {
        return;
    }

    const int slot = _writeIndex % RING_CHUNKS;
    const uint32_t frameForChunk = _nextFrameCounter;

    if (_chunkInFrame == 0) {
        bool nextLevel = _startLevel;
        buildFrame(_nextFrameCounter, _frameSymbols, nextLevel);
        _startLevel = nextLevel;
        _nextFrameCounter++;
    }

    memcpy(_chunks[slot],
           _frameSymbols + (_chunkInFrame ? CHUNK_SYMBOLS : 0),
           sizeof(rmt_symbol_word_t) * CHUNK_SYMBOLS);

    _meta[slot].frameCounter = frameForChunk;
    _meta[slot].lastChunk = (_chunkInFrame == 1);

    rmt_transmit_config_t txCfg = {};
    txCfg.loop_count = 0;
    txCfg.flags.eot_level = _chunks[slot][CHUNK_SYMBOLS - 1].level1;

    esp_err_t err = rmt_transmit(_rmtChan, _copyEncoder, _chunks[slot],
                                 sizeof(rmt_symbol_word_t) * CHUNK_SYMBOLS,
                                 &txCfg);
    if (err != ESP_OK) {
        Serial.printf("[LTC] rmt_transmit: %s\n", esp_err_to_name(err));
        _running = false;
        return;
    }

    _inFlight++;
    _writeIndex++;
    _chunkInFrame ^= 1;
}

bool IRAM_ATTR LtcGenerator::onTransDone(
    rmt_channel_handle_t channel, const rmt_tx_done_event_data_t* edata,
    void* userData) {
    (void)channel;
    (void)edata;

    auto* self = static_cast<LtcGenerator*>(userData);
    if (self == nullptr || !self->_running || self->_doneSem == nullptr ||
        self->_task == nullptr) {
        return false;
    }

    BaseType_t woken = pdFALSE;
    xSemaphoreGiveFromISR(self->_doneSem, &woken);
    vTaskNotifyGiveFromISR(self->_task, &woken);
    return woken == pdTRUE;
}

void LtcGenerator::onChunkDone() {
    if (!_running || _inFlight <= 0) {
        return;
    }

    _inFlight--;

    const ChunkMeta meta = _meta[_readIndex % RING_CHUNKS];
    _readIndex++;

    if (meta.lastChunk) {
        portENTER_CRITICAL(&_stateMux);
        _currentFrameCounter = meta.frameCounter + 1;
        portEXIT_CRITICAL(&_stateMux);
    }

    if (_inFlight < IN_FLIGHT_MAX) {
        enqueueChunk();
    }
}

void LtcGenerator::onStartTimer(void* arg) {
    auto* self = static_cast<LtcGenerator*>(arg);
    if (self == nullptr) {
        return;
    }
    self->_timerFired = true;
    if (self->_task != nullptr) {
        xTaskNotifyGive(self->_task);
    }
}

void LtcGenerator::buildFrame(uint32_t frameCounter, rmt_symbol_word_t* out,
                              bool& nextLevel) const {
    const FpsOption& opt = *_fpsOption;
    const Timecode tc = timecodeFromFrameCount(frameCounter, opt, _dropFrame);

    // Estructura SMPTE ST 12-1 (bits 0..63):
    //   0-3 unidades de trama, 8-9 decenas de trama, 10 drop-frame,
    //   11 color frame, 16-19 segundos, 24-26 decenas de segundo,
    //   32-35 minutos, 40-42 decenas de minuto, 48-51 horas,
    //   56-57 decenas de hora. El resto son user bits y flags a cero.
    uint8_t bits[FRAME_SYMBOLS] = {};
    setBcd(bits, 0, tc.frames % 10, 4);
    setBcd(bits, 8, tc.frames / 10, 2);
    bits[10] = tc.dropFrame ? 1 : 0;
    bits[11] = 0; // color frame flag

    setBcd(bits, 16, tc.seconds % 10, 4);
    setBcd(bits, 24, tc.seconds / 10, 3);

    setBcd(bits, 32, tc.minutes % 10, 4);
    setBcd(bits, 40, tc.minutes / 10, 3);

    setBcd(bits, 48, tc.hours % 10, 4);
    setBcd(bits, 56, tc.hours / 10, 2);

    // Bit de corrección de polaridad: se ajusta para que el codeword tenga
    // un número par de ceros y la palabra de sincronismo mantenga su fase.
    // En sistemas de 25 fps (incluido 50p) es el bit 59; si no, el 27.
    const int polarityBit = (opt.labelFps == 25) ? 59 : 27;
    int zeros = 0;
    for (int i = 0; i < 64; i++) {
        if (i != polarityBit && bits[i] == 0) {
            zeros++;
        }
    }
    bits[polarityBit] = (zeros % 2 == 1) ? 1 : 0;

    // Palabra de sincronismo (bits 64..79).
    for (int i = 0; i < 16; i++) {
        bits[64 + i] = LTC_SYNC[i];
    }

    // Duración de cada medio bit en ticks RMT, con reparto fraccional para
    // que la duración media del codeword sea exacta. En 48/50p el codeword
    // abarca dos tramas de vídeo (ltcDivisor = 2).
    uint32_t durations[FRAME_SYMBOLS * 2] = {};
    uint64_t acc = 0;
    const uint64_t numTicks =
        (uint64_t)RMT_RESOLUTION_HZ * opt.den * opt.ltcDivisor;
    const uint64_t denom = (uint64_t)opt.num * (FRAME_SYMBOLS * 2);

    for (int i = 0; i < FRAME_SYMBOLS * 2; i++) {
        acc += numTicks;
        durations[i] = (uint32_t)(acc / denom);
        acc %= denom;
    }

    bool level = _startLevel;
    for (int b = 0; b < FRAME_SYMBOLS; b++) {
        out[b].level0 = level ? 1 : 0;
        out[b].duration0 = durations[b * 2];

        if (bits[b]) {
            out[b].level1 = level ? 0 : 1;
            out[b].duration1 = durations[b * 2 + 1];
        } else {
            out[b].level1 = level ? 1 : 0;
            out[b].duration1 = durations[b * 2 + 1];
            level = !level;
        }
    }

    nextLevel = level;
}

Timecode LtcGenerator::timecodeFromFrameCount(uint32_t frameCount,
                                              const FpsOption& opt,
                                              bool dropFrame) {
    Timecode tc;
    tc.dropFrame = dropFrame && opt.supportsDropFrame;

    uint32_t fn = frameCount;

    if (tc.dropFrame) {
        const uint32_t dropFrames = 2;
        const uint32_t framesPerHour =
            (uint32_t)lroundf(opt.fps * 3600.0f);
        const uint32_t framesPer24Hours = framesPerHour * 24;
        const uint32_t framesPer10Minutes =
            (uint32_t)lroundf(opt.fps * 600.0f);
        const uint32_t framesPerMinute =
            opt.labelFps * 60 - dropFrames;

        fn %= framesPer24Hours;

        const uint32_t d = fn / framesPer10Minutes;
        const uint32_t m = fn % framesPer10Minutes;

        if (m > dropFrames) {
            fn += dropFrames * 9 * d +
                  dropFrames * ((m - dropFrames) / framesPerMinute);
        } else {
            fn += dropFrames * 9 * d;
        }

        const uint32_t rate = opt.labelFps;
        tc.frames = fn % rate;
        tc.seconds = (fn / rate) % 60;
        tc.minutes = (fn / (rate * 60)) % 60;
        tc.hours = (fn / (rate * 3600)) % 24;
    } else {
        const uint32_t rate = opt.labelFps;
        fn %= rate * 86400UL;
        tc.frames = fn % rate;
        const uint32_t totalSeconds = fn / rate;
        tc.seconds = totalSeconds % 60;
        tc.minutes = (totalSeconds / 60) % 60;
        tc.hours = (totalSeconds / 3600) % 24;
    }

    return tc;
}

uint32_t LtcGenerator::frameCountFromEpoch(uint64_t epochMs,
                                           const FpsOption& opt) {
    const uint64_t msOfDay = epochMs % 86400000ULL;
    // En 48/50p cada codeword LTC cubre un par de tramas de vídeo.
    uint64_t frames = (msOfDay * (uint64_t)opt.num) /
                      (1000ULL * (uint64_t)opt.den * opt.ltcDivisor);

    if (opt.supportsDropFrame) {
        const uint32_t framesPerHour =
            (uint32_t)lroundf(opt.fps * 3600.0f);
        frames %= (uint64_t)framesPerHour * 24ULL;
    } else {
        frames %= (uint64_t)opt.labelFps * 86400ULL;
    }

    return (uint32_t)frames;
}

double LtcGenerator::getFps() const {
    portENTER_CRITICAL(&_stateMux);
    const double fps = _fps;
    portEXIT_CRITICAL(&_stateMux);
    return fps;
}

bool LtcGenerator::getDropFrame() const {
    portENTER_CRITICAL(&_stateMux);
    const bool dropFrame = _dropFrame;
    portEXIT_CRITICAL(&_stateMux);
    return dropFrame;
}

Timecode LtcGenerator::getTimecode() const {
    portENTER_CRITICAL(&_stateMux);
    const uint32_t frameCount = _currentFrameCounter;
    const bool dropFrame = _dropFrame;
    const FpsOption* opt = _fpsOption;
    portEXIT_CRITICAL(&_stateMux);

    if (opt == nullptr) {
        opt = &FPS_OPTIONS[2];
    }

    return timecodeFromFrameCount(frameCount, *opt, dropFrame);
}

void LtcGenerator::scheduleStart(uint64_t epochMs, double fps, bool dropFrame,
                                 uint32_t delayMs) {
    const FpsOption* opt = findFpsOption(fps);
    if (opt == nullptr) {
        Serial.printf("[LTC] scheduleStart: FPS no soportado %.3f\n", fps);
        return;
    }

    portENTER_CRITICAL(&_pendingMux);
    _pendingEpochMs = epochMs;
    _pendingFps = fps;
    _pendingDropFrame = dropFrame && opt->supportsDropFrame;
    _pendingDelayMs = delayMs;
    portEXIT_CRITICAL(&_pendingMux);

    if (_cmdQueue == nullptr) {
        return;
    }

    const uint8_t cmd = CMD_SCHEDULE;
    if (xQueueSend(_cmdQueue, &cmd, 0) != pdTRUE) {
        Serial.println("[LTC] Cola de comandos llena (schedule)");
    }
    notifyTask();
}

void LtcGenerator::startImmediate(uint64_t epochMs, double fps,
                                  bool dropFrame) {
    const FpsOption* opt = findFpsOption(fps);
    if (opt == nullptr) {
        Serial.printf("[LTC] startImmediate: FPS no soportado %.3f\n", fps);
        return;
    }

    portENTER_CRITICAL(&_pendingMux);
    _pendingEpochMs = epochMs;
    _pendingFps = fps;
    _pendingDropFrame = dropFrame && opt->supportsDropFrame;
    _pendingDelayMs = 0;
    portEXIT_CRITICAL(&_pendingMux);

    if (_cmdQueue == nullptr) {
        return;
    }

    const uint8_t cmd = CMD_START;
    if (xQueueSend(_cmdQueue, &cmd, 0) != pdTRUE) {
        Serial.println("[LTC] Cola de comandos llena (start)");
    }
    notifyTask();
}

void LtcGenerator::stop() {
    if (_cmdQueue == nullptr) {
        return;
    }

    const uint8_t cmd = CMD_STOP;
    if (xQueueSend(_cmdQueue, &cmd, 0) != pdTRUE) {
        Serial.println("[LTC] Cola de comandos llena (stop)");
    }
    notifyTask();
}

void LtcGenerator::notifyTask() {
    if (_task != nullptr) {
        xTaskNotifyGive(_task);
    }
}
