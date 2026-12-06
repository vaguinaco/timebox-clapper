#pragma once

#include <Arduino.h>
#include <driver/rmt_encoder.h>
#include <driver/rmt_tx.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <freertos/semphr.h>
#include <freertos/task.h>

#include "config.h"

// ============================================================================
// ltc_generator.h — Generador SMPTE LTC multi-framerate por RMT
// ============================================================================

struct Timecode {
    uint8_t hours = 0;
    uint8_t minutes = 0;
    uint8_t seconds = 0;
    uint8_t frames = 0;
    bool dropFrame = false;
};

class LtcGenerator {
public:
    bool begin();

    // Programa un Jam-Sync: la primera trama se emite tras delayMs y su
    // timecode corresponde a epochMs (hora Unix del instante de arranque).
    void scheduleStart(uint64_t epochMs, double fps, bool dropFrame,
                       uint32_t delayMs);

    // Arranca de inmediato (free-run al bootear o al perder el enlace).
    void startImmediate(uint64_t epochMs, double fps, bool dropFrame);

    void stop();

    bool isRunning() const { return _running; }
    bool isScheduled() const { return _scheduled; }

    double getFps() const;
    bool getDropFrame() const;
    Timecode getTimecode() const;

    // Conversiones públicas (también las usará la app para validar).
    static Timecode timecodeFromFrameCount(uint32_t frameCount,
                                           const FpsOption& opt,
                                           bool dropFrame);
    static uint32_t frameCountFromEpoch(uint64_t epochMs, const FpsOption& opt);

private:
    static constexpr uint32_t RMT_RESOLUTION_HZ = 40000000; // 25 ns/tick
    static constexpr int FRAME_SYMBOLS = 80;
    static constexpr int CHUNK_SYMBOLS = 40; // 2 chunks por trama (mem = 48)
    static constexpr int RING_CHUNKS = 8;
    static constexpr int IN_FLIGHT_MAX = 4;

    enum Command : uint8_t { CMD_SCHEDULE, CMD_START, CMD_STOP };

    struct ChunkMeta {
        uint32_t frameCounter;
        bool lastChunk;
    };

    static void taskEntry(void* arg);
    static bool IRAM_ATTR onTransDone(rmt_channel_handle_t channel,
                                     const rmt_tx_done_event_data_t* edata,
                                     void* userData);
    static void onStartTimer(void* arg);

    void taskLoop();
    void handleCommand(uint8_t cmd);
    bool applyPending();
    void startEngine();
    void stopEngine();
    void enqueueChunk();
    void onChunkDone();
    void buildFrame(uint32_t frameCounter, rmt_symbol_word_t* out,
                    bool& nextLevel) const;
    void notifyTask();

    rmt_channel_handle_t _rmtChan = nullptr;
    rmt_encoder_handle_t _copyEncoder = nullptr;
    TaskHandle_t _task = nullptr;
    QueueHandle_t _cmdQueue = nullptr;
    SemaphoreHandle_t _doneSem = nullptr;
    esp_timer_handle_t _startTimer = nullptr;

    volatile bool _running = false;
    volatile bool _scheduled = false;
    volatile bool _timerFired = false;
    volatile bool _enabled = false;
    volatile uint32_t _currentFrameCounter = 0;

    double _fps = DEFAULT_FPS;
    bool _dropFrame = false;
    const FpsOption* _fpsOption = &FPS_OPTIONS[2]; // 25 fps

    uint64_t _pendingEpochMs = 0;
    double _pendingFps = DEFAULT_FPS;
    bool _pendingDropFrame = false;
    uint32_t _pendingDelayMs = 0;

    uint32_t _nextFrameCounter = 0;
    int _chunkInFrame = 0;
    int _writeIndex = 0;
    int _readIndex = 0;
    int _inFlight = 0;
    bool _startLevel = true;

    rmt_symbol_word_t _frameSymbols[FRAME_SYMBOLS] = {};
    rmt_symbol_word_t _chunks[RING_CHUNKS][CHUNK_SYMBOLS] = {};
    ChunkMeta _meta[RING_CHUNKS] = {};

    mutable portMUX_TYPE _stateMux = portMUX_INITIALIZER_UNLOCKED;
    mutable portMUX_TYPE _pendingMux = portMUX_INITIALIZER_UNLOCKED;
};
