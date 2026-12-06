/* ==========================================================================
   Timecode Box — Claqueta Digital
   Fase 3: reloj maestro, timecode SMPTE, claqueta y control BLE.
   ========================================================================== */

(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // Constantes del sistema
  // -------------------------------------------------------------------------

  const SERVICE_UUID = "4fafc201-1fb5-459e-8fcc-c5c9c331914b";
  const SYNC_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26a6";
  const STATUS_UUID = "a8b3f102-4c11-49a1-9e22-112233445566";

  const STATUS_JSON_MAX = 160;
  const JAM_DELAY_MS = 2000;
  const HOLD_DURATION_MS = 2000;
  const STORAGE_KEY = "tc-clapper-state-v1";
  const MAX_BOX_LABEL = 23;

  // Fuentes horarias HTTP con CORS. Se consultan en paralelo y se usa la
  // muestra con menor RTT; si todas fallan, queda el reloj del sistema.
  const TIME_SOURCES = Object.freeze([
    {
      name: "binance",
      url: "https://api.binance.com/api/v3/time",
      parse: function (data) {
        return Number(data && data.serverTime);
      },
    },
    {
      name: "bybit",
      url: "https://api.bybit.com/v5/market/time",
      parse: function (data) {
        const nanos = Number(
          data && data.result && data.result.timeNano,
        );
        if (Number.isFinite(nanos)) {
          return nanos / 1e6;
        }
        return Number(data && data.time);
      },
    },
    {
      name: "okx",
      url: "https://www.okx.com/api/v5/public/time",
      parse: function (data) {
        return Number(
          data && data.data && data.data[0] && data.data[0].ts,
        );
      },
    },
    {
      name: "bitget",
      url: "https://api.bitget.com/api/v2/public/time",
      parse: function (data) {
        return Number(data && data.data && data.data.serverTime);
      },
    },
  ]);

  // Debe coincidir con FPS_OPTIONS del firmware (config.h).
  const FPS_OPTIONS = Object.freeze([
    { fps: 23.976, num: 24000, den: 1001, labelFps: 24, divisor: 1, supportsDF: false },
    { fps: 24, num: 24, den: 1, labelFps: 24, divisor: 1, supportsDF: false },
    { fps: 25, num: 25, den: 1, labelFps: 25, divisor: 1, supportsDF: false },
    { fps: 29.97, num: 30000, den: 1001, labelFps: 30, divisor: 1, supportsDF: true },
    { fps: 30, num: 30, den: 1, labelFps: 30, divisor: 1, supportsDF: false },
    { fps: 48, num: 48, den: 1, labelFps: 24, divisor: 2, supportsDF: false },
    { fps: 50, num: 50, den: 1, labelFps: 25, divisor: 2, supportsDF: false },
  ]);

  const $ = (id) => document.getElementById(id);

  const dom = {
    flash: $("flash"),
    app: $("app"),
    clockChip: $("clock-chip"),
    bleDot: $("ble-dot"),
    boxCount: $("box-count"),
    btnOpenBle: $("btn-open-ble"),
    btnFullscreen: $("btn-fullscreen"),
    clapper: $("clapper"),
    clapScene: $("clap-scene"),
    clapTake: $("clap-take"),
    clapperMeta: $("clapper-meta"),
    holdFlag: $("hold-flag"),
    jamState: $("jam-state"),
    timecode: $("timecode"),
    tcProgress: $("tc-progress"),
    clockDetail: $("clock-detail"),
    frameRateLabel: $("frame-rate-label"),
    fpsOptions: $("fps-options"),
    dfSwitch: $("df-switch"),
    fieldRoll: $("field-roll"),
    fieldScene: $("field-scene"),
    sceneLetter: $("scene-letter"),
    sceneLetterValue: $("scene-letter-value"),
    fieldTake: $("field-take"),
    fieldDate: $("field-date"),
    fieldProd: $("field-prod"),
    fieldDirector: $("field-director"),
    fieldDop: $("field-dop"),
    netDot: $("net-dot"),
    netStatus: $("net-status"),
    wakeStatus: $("wake-status"),
    footerClock: $("footer-clock"),
    drawerBackdrop: $("drawer-backdrop"),
    bleDrawer: $("ble-drawer"),
    btnCloseBle: $("btn-close-ble"),
    bleAlert: $("ble-alert"),
    drawerClock: $("drawer-clock"),
    drawerClockDetail: $("drawer-clock-detail"),
    drawerClockChip: $("drawer-clock-chip"),
    btnSyncClock: $("btn-sync-clock"),
    drawerCount: $("drawer-count"),
    btnScan: $("btn-scan"),
    boxList: $("box-list"),
    boxEmpty: $("box-empty"),
    jamCount: $("jam-count"),
    jamDetail: $("jam-detail"),
    btnJam: $("btn-jam"),
    toast: $("toast"),
  };

  // -------------------------------------------------------------------------
  // Estado local persistente
  // -------------------------------------------------------------------------

  function todayInputValue() {
    const now = new Date();
    return [
      String(now.getFullYear()).padStart(4, "0"),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  }

  const state = {
    fps: 25,
    dropFrame: true,
    meta: {
      roll: "A001",
      scene: "12",
      sceneLetter: "A",
      take: "01",
      prod: "",
      director: "",
      dop: "",
      date: todayInputValue(),
    },
    labels: {},
    boxes: new Map(),
    hold: false,
    holdUntil: 0,
    frozenText: "",
    jam: {
      active: false,
      done: false,
      mark: 0,
      success: 0,
      failed: 0,
      lastTenth: -1,
    },
  };

  function cleanString(value, fallback, maxLength) {
    if (typeof value !== "string") return fallback;
    return value.slice(0, maxLength);
  }

  function loadPersistedState() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return;
    }
    if (!raw) return;

    try {
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;

      const savedFps = Number(saved.fps);
      if (FPS_OPTIONS.some((option) => Math.abs(option.fps - savedFps) < 0.01)) {
        state.fps = savedFps;
      }
      if (typeof saved.dropFrame === "boolean") {
        state.dropFrame = saved.dropFrame;
      }

      if (saved.meta && typeof saved.meta === "object") {
        const meta = saved.meta;
        state.meta.roll = cleanString(meta.roll, state.meta.roll, 12);
        state.meta.prod = cleanString(meta.prod, "", 40);
        state.meta.director = cleanString(meta.director, "", 32);
        state.meta.dop = cleanString(meta.dop, "", 32);
        if (/^\d{1,3}$/.test(String(meta.scene))) {
          state.meta.scene = String(meta.scene);
        }
        if (/^[A-Za-z]$/.test(String(meta.sceneLetter))) {
          state.meta.sceneLetter = String(meta.sceneLetter).toUpperCase();
        }
        if (/^\d{1,3}$/.test(String(meta.take))) {
          state.meta.take = String(meta.take).padStart(2, "0");
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(meta.date))) {
          state.meta.date = String(meta.date);
        }
      }

      if (saved.labels && typeof saved.labels === "object") {
        Object.keys(saved.labels).forEach((id) => {
          const label = saved.labels[id];
          if (typeof label === "string" && label.trim()) {
            state.labels[id] = label.trim().slice(0, MAX_BOX_LABEL);
          }
        });
      }
    } catch (error) {
      console.warn("[PWA] No se pudo leer el estado guardado:", error);
    }
  }

  let persistTimer = 0;

  function persistSoon() {
    if (persistTimer) {
      window.clearTimeout(persistTimer);
    }
    persistTimer = window.setTimeout(() => {
      persistTimer = 0;
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            fps: state.fps,
            dropFrame: state.dropFrame,
            meta: state.meta,
            labels: state.labels,
          }),
        );
      } catch (error) {
        console.warn("[PWA] No se pudo guardar el estado:", error);
      }
    }, 160);
  }

  // -------------------------------------------------------------------------
  // Utilidades generales
  // -------------------------------------------------------------------------

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function mod(value, base) {
    return ((value % base) + base) % base;
  }

  function getFpsOption(fps) {
    const value = Number(fps);
    return (
      FPS_OPTIONS.find((option) => Math.abs(option.fps - value) < 0.01) ||
      FPS_OPTIONS[2]
    );
  }

  function dropFrameActive() {
    const option = getFpsOption(state.fps);
    return option.supportsDF && state.dropFrame;
  }

  function formatFpsValue(option) {
    if (option.fps === 23.976) return "23.976";
    if (option.fps === 29.97) return "29.97";
    return option.fps.toFixed(2);
  }

  function formatUtcHms(epochMs) {
    const date = new Date(epochMs);
    return [
      pad2(date.getUTCHours()),
      pad2(date.getUTCMinutes()),
      pad2(date.getUTCSeconds()),
    ].join(":");
  }

  function formatUtcHmsSub(epochMs) {
    const date = new Date(epochMs);
    const ms = date.getUTCMilliseconds();
    return (
      formatUtcHms(epochMs) +
      "." +
      String(ms).padStart(3, "0")
    );
  }

  function relativeTime(timestamp) {
    if (!timestamp) return "nunca";
    const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
    if (seconds < 5) return "ahora";
    if (seconds < 60) return `hace ${seconds} s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `hace ${minutes} min`;
    return `hace ${Math.floor(minutes / 60)} h`;
  }

  function safeDeviceName(device) {
    if (device && typeof device.name === "string" && device.name.trim()) {
      return device.name.trim();
    }
    if (device && typeof device.id === "string") {
      return `CAJA ${device.id.slice(-4).toUpperCase()}`;
    }
    return "CAJA";
  }

  // -------------------------------------------------------------------------
  // Timecode SMPTE (misma lógica que el firmware)
  // -------------------------------------------------------------------------

  function rawFramePosition(epochMs, option) {
    // Los estampados usan UTC, igual que las cajas.
    const msOfDay = mod(epochMs, 86400000);
    return (
      (msOfDay * option.num) /
      (1000 * option.den * option.divisor)
    );
  }

  function frameCountFromEpoch(epochMs, option) {
    let frames = Math.floor(rawFramePosition(epochMs, option));

    if (option.supportsDF) {
      const framesPerHour = Math.round(option.fps * 3600);
      frames %= framesPerHour * 24;
    } else {
      frames %= option.labelFps * 86400;
    }

    return frames;
  }

  function framesToTimecode(frameCount, option, dropFrame) {
    let fn = frameCount;
    const drop = Boolean(dropFrame) && option.supportsDF;

    if (drop) {
      const framesPerHour = Math.round(option.fps * 3600);
      const framesPer10Minutes = Math.round(option.fps * 600);
      const framesPerMinute = option.labelFps * 60 - 2;

      fn %= framesPerHour * 24;

      const tenMinuteBlocks = Math.floor(fn / framesPer10Minutes);
      const rest = fn % framesPer10Minutes;

      fn += 2 * 9 * tenMinuteBlocks;
      if (rest > 2) {
        fn += 2 * Math.floor((rest - 2) / framesPerMinute);
      }
    } else {
      fn %= option.labelFps * 86400;
    }

    const rate = option.labelFps;
    const frames = fn % rate;
    const totalSeconds = Math.floor(fn / rate);

    return {
      hours: Math.floor(totalSeconds / 3600) % 24,
      minutes: Math.floor(totalSeconds / 60) % 60,
      seconds: totalSeconds % 60,
      frames: frames,
      drop: drop,
      text:
        pad2(Math.floor(totalSeconds / 3600) % 24) +
        ":" +
        pad2(Math.floor(totalSeconds / 60) % 60) +
        ":" +
        pad2(totalSeconds % 60) +
        (drop ? ";" : ":") +
        pad2(frames),
    };
  }

  function computeTimecode(epochMs) {
    const option = getFpsOption(state.fps);
    const raw = rawFramePosition(epochMs, option);
    const frames = frameCountFromEpoch(epochMs, option);
    const timecode = framesToTimecode(frames, option, dropFrameActive());
    timecode.progress = raw - Math.floor(raw);
    return timecode;
  }

  function collectTimeSamples(sources) {
    return new Promise((resolve) => {
      const samples = [];
      const errors = [];
      let remaining = sources.length;
      let graceTimer = 0;
      let capTimer = 0;
      let finished = false;

      function finish() {
        if (finished) return;
        finished = true;
        if (graceTimer) window.clearTimeout(graceTimer);
        if (capTimer) window.clearTimeout(capTimer);
        resolve({ samples: samples, errors: errors });
      }

      // Nunca esperar indefinidamente a una fuente lenta.
      capTimer = window.setTimeout(finish, 2200);

      sources.forEach((source) => {
        fetchTimeSample(source)
          .then((sample) => {
            samples.push(sample);
            remaining -= 1;

            if (!graceTimer) {
              // Dar una ventana corta a las demás fuentes antes de decidir.
              graceTimer = window.setTimeout(finish, 700);
            }
            if (remaining === 0) {
              finish();
            }
          })
          .catch((error) => {
            errors.push(error);
            remaining -= 1;
            if (remaining === 0) {
              finish();
            }
          });
      });
    });
  }

  async function fetchTimeSample(source) {
    const controller =
      typeof AbortController === "function" ? new AbortController() : null;
    const timeout = controller
      ? window.setTimeout(() => controller.abort(), 4000)
      : 0;
    const startedAt = performance.now();

    try {
      const response = await fetch(source.url, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined,
      });
      const headersAt = performance.now();

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const data = await response.json();
      const serverMs = source.parse(data);

      if (
        !Number.isFinite(serverMs) ||
        serverMs < 946684800000 ||
        serverMs > 4102444800000
      ) {
        throw new Error("Respuesta de hora no válida");
      }

      return {
        source: source.name,
        serverMs: serverMs,
        roundTripMs: headersAt - startedAt,
        finishedAt: headersAt,
      };
    } finally {
      if (timeout) {
        window.clearTimeout(timeout);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Reloj maestro
  // -------------------------------------------------------------------------

  const clock = (function createClock() {
    let anchorEpoch = Date.now();
    let anchorPerf = performance.now();
    let mode = "system";
    let uncertaintyMs = null;
    let lastSource = null;
    let lastSyncAt = 0;
    let lastAnchorAt = 0;
    let lastError = null;
    let syncing = false;
    let pending = null;
    const listeners = new Set();

    function emit() {
      listeners.forEach((listener) => {
        try {
          listener();
        } catch (error) {
          console.error("[CLOCK] Error en listener:", error);
        }
      });
    }

    function now() {
      const perf = performance.now();
      if (pending && perf >= pending.at) {
        anchorEpoch = pending.epoch;
        anchorPerf = pending.at;
        pending = null;
      }
      return anchorEpoch + (perf - anchorPerf);
    }

    function set(epochMs, perfAt) {
      anchorEpoch = epochMs;
      anchorPerf = perfAt;
    }

    function alignAt(epochMs, delayMs) {
      pending = {
        epoch: Math.round(epochMs),
        at: performance.now() + Math.max(0, delayMs),
      };
    }

    async function sync() {
      if (syncing) {
        return { ok: false, busy: true };
      }

      syncing = true;
      emit();

      try {
        const collected = await collectTimeSamples(TIME_SOURCES);
        const samples = collected.samples;
        const errors = collected.errors;

        if (samples.length === 0) {
          throw errors[0] || new Error("Sin fuentes horarias disponibles");
        }

        // La muestra con menor RTT es la que menos incertidumbre aporta.
        samples.sort((a, b) => a.roundTripMs - b.roundTripMs);
        const best = samples[0];
        const estimateAtFinish = best.serverMs + best.roundTripMs / 2;
        const offsetMs = estimateAtFinish - now();
        const newUncertainty = Math.max(1, best.roundTripMs / 2);
        const ageMs = Date.now() - lastAnchorAt;

        // No degradar una medida buena con otra de más latencia. Si el desfase
        // es grande o la medida anterior es muy antigua, sí se re-ancla.
        const keepExisting =
          mode === "ntp" &&
          uncertaintyMs !== null &&
          newUncertainty > uncertaintyMs + 10 &&
          Math.abs(offsetMs) < 500 &&
          ageMs < 2 * 60 * 60 * 1000;

        if (!keepExisting) {
          set(estimateAtFinish, best.finishedAt);
          mode = "ntp";
          uncertaintyMs = newUncertainty;
          lastSource = best.source;
          lastAnchorAt = Date.now();
        }

        lastSyncAt = Date.now();
        lastError = null;

        return {
          ok: true,
          offsetMs: offsetMs,
          roundTripMs: best.roundTripMs,
          uncertaintyMs: uncertaintyMs,
          source: lastSource,
          sampleCount: samples.length,
          keptPrevious: keepExisting,
        };
      } catch (error) {
        lastError = error;
        return { ok: false, error: error };
      } finally {
        syncing = false;
        emit();
      }
    }

    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    return {
      now: now,
      sync: sync,
      alignAt: alignAt,
      subscribe: subscribe,
      getState: function () {
        return {
          mode: mode,
          uncertaintyMs: uncertaintyMs,
          lastSyncAt: lastSyncAt,
          lastError: lastError,
          syncing: syncing,
          source: lastSource,
        };
      },
    };
  })();

  // -------------------------------------------------------------------------
  // Render del timecode y del reloj
  // -------------------------------------------------------------------------

  let lastRenderedTimecode = "";
  let lastClockSecond = -1;
  let lastJamText = "";

  function renderClockStatus() {
    const info = clock.getState();
    let chipText = "SISTEMA";
    let chipState = "warn";
    let detail = "Reloj del sistema (sin red)";

    if (info.syncing) {
      chipText = "NTP · SYNC";
      chipState = "pending";
      detail =
        info.mode === "ntp"
          ? "Resincronizando hora de red…"
          : "Consultando fuentes horarias…";
    } else if (info.mode === "ntp") {
      const margin =
        info.uncertaintyMs === null
          ? "--"
          : String(Math.round(info.uncertaintyMs));
      chipText = "NTP ±" + margin + " ms";
      chipState = info.uncertaintyMs !== null && info.uncertaintyMs <= 90
        ? "ok"
        : "warn";
      detail =
        "Hora de red (" +
        (info.source || "HTTP") +
        ") · " +
        relativeTime(info.lastSyncAt) +
        " · ±" +
        margin +
        " ms";
    } else if (info.lastError) {
      chipText = "SIN RED";
      chipState = "warn";
      detail = "Sin red horaria · usando reloj del sistema";
    }

    [dom.clockChip, dom.drawerClockChip].forEach((chip) => {
      if (!chip) return;
      chip.textContent = chipText;
      chip.dataset.state = chipState;
    });

    if (dom.clockDetail) {
      dom.clockDetail.textContent = detail;
    }
    if (dom.drawerClockDetail) {
      dom.drawerClockDetail.textContent =
        info.mode === "ntp"
          ? "Última sync " +
            relativeTime(info.lastSyncAt) +
            " · ±" +
            String(
              info.uncertaintyMs === null
                ? "--"
                : Math.round(info.uncertaintyMs),
            ) +
            " ms"
          : "Sin referencia de red";
    }
  }

  function updateClockTexts(epochMs) {
    const hms = formatUtcHms(epochMs);
    if (dom.footerClock && dom.footerClock.textContent !== hms) {
      dom.footerClock.textContent = hms;
    }
    if (dom.drawerClock && dom.drawerClock.textContent !== hms) {
      dom.drawerClock.textContent = hms;
    }
  }

  function applyTimecodeRendering(epochMs) {
    const timecode = computeTimecode(epochMs);

    if (timecode.text !== lastRenderedTimecode) {
      lastRenderedTimecode = timecode.text;
      dom.timecode.textContent = timecode.text;
    }

    if (dom.tcProgress) {
      dom.tcProgress.style.width =
        (timecode.progress * 100).toFixed(2) + "%";
    }
  }

  // -------------------------------------------------------------------------
  // Claqueta: animación, destello, pitido y freeze
  // -------------------------------------------------------------------------

  let clapperTimer = 0;
  let flashRaf = 0;
  let audioContext = null;

  function animateClapper() {
    dom.clapper.classList.remove("is-clapping");
    // Fuerza un reflow para reiniciar la animación si se clapa dos veces.
    void dom.clapper.offsetWidth;
    dom.clapper.classList.add("is-clapping");

    if (clapperTimer) {
      window.clearTimeout(clapperTimer);
    }
    clapperTimer = window.setTimeout(() => {
      clapperTimer = 0;
      dom.clapper.classList.remove("is-clapping");
    }, 380);
  }

  function flashFrame() {
    if (!dom.flash) return;

    if (flashRaf) {
      cancelAnimationFrame(flashRaf);
    }
    dom.flash.classList.add("is-on");
    flashRaf = requestAnimationFrame(() => {
      flashRaf = requestAnimationFrame(() => {
        dom.flash.classList.remove("is-on");
        flashRaf = 0;
      });
    });
  }

  function playBeep() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;

    if (!audioContext || audioContext.state === "closed") {
      audioContext = new AudioCtor();
    }
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => {});
    }

    const start = audioContext.currentTime + 0.001;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(1000, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.08);
  }

  function clap() {
    if (state.hold) return;

    const timecode = computeTimecode(clock.now());

    state.hold = true;
    state.holdUntil = performance.now() + HOLD_DURATION_MS;
    state.frozenText = timecode.text;

    dom.timecode.textContent = timecode.text;
    lastRenderedTimecode = timecode.text;
    dom.timecode.classList.add("is-hold");
    dom.holdFlag.hidden = false;
    dom.tcProgress.style.width = "0%";

    playBeep();
    flashFrame();
    animateClapper();

    if (navigator.vibrate) {
      try {
        navigator.vibrate(20);
      } catch (error) {
        // Vibración no disponible: no es crítico.
      }
    }
  }

  function finishHold() {
    state.hold = false;
    state.frozenText = "";
    dom.timecode.classList.remove("is-hold");
    dom.holdFlag.hidden = true;

    const nextTake = clamp((parseInt(state.meta.take, 10) || 0) + 1, 1, 999);
    setTakeValue(String(nextTake));
  }

  // -------------------------------------------------------------------------
  // Metadatos y controles
  // -------------------------------------------------------------------------

  function sceneText() {
    return state.meta.scene + state.meta.sceneLetter;
  }

  function renderClapperText() {
    dom.clapScene.textContent = sceneText();
    dom.clapTake.textContent = state.meta.take;
    dom.clapperMeta.textContent =
      "ROLL " +
      (state.meta.roll || "—") +
      " · " +
      formatFpsValue(getFpsOption(state.fps)) +
      " FPS" +
      (dropFrameActive() ? " · DF" : "");
  }

  function setInputValue(input, value) {
    if (!input) return;
    if (document.activeElement !== input) {
      input.value = value;
    }
  }

  function renderMetaInputs() {
    setInputValue(dom.fieldRoll, state.meta.roll);
    setInputValue(dom.fieldScene, state.meta.scene);
    setInputValue(dom.fieldTake, state.meta.take);
    setInputValue(dom.fieldDate, state.meta.date);
    setInputValue(dom.fieldProd, state.meta.prod);
    setInputValue(dom.fieldDirector, state.meta.director);
    setInputValue(dom.fieldDop, state.meta.dop);
    dom.sceneLetterValue.textContent = state.meta.sceneLetter;
    renderClapperText();
  }

  function renderFpsControls() {
    const option = getFpsOption(state.fps);
    const buttons = dom.fpsOptions.querySelectorAll("[data-fps]");

    buttons.forEach((button) => {
      const active =
        Math.abs(Number(button.dataset.fps) - state.fps) < 0.01;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (option.supportsDF) {
      dom.dfSwitch.hidden = false;
      dom.dfSwitch.setAttribute("aria-pressed", state.dropFrame ? "true" : "false");
      dom.dfSwitch.textContent = state.dropFrame ? "DF" : "NDF";
      dom.dfSwitch.title = state.dropFrame
        ? "Drop-Frame activo. Pulsa para usar Non-Drop."
        : "Non-Drop activo. Pulsa para usar Drop-Frame.";
    } else {
      dom.dfSwitch.hidden = true;
      dom.dfSwitch.setAttribute("aria-pressed", "false");
    }

    let label =
      formatFpsValue(option) +
      " fps · " +
      (dropFrameActive() ? "DF" : "NDF");

    if (option.divisor === 2) {
      label += " · " + option.labelFps + " TC/s";
    }

    dom.frameRateLabel.textContent = label;
  }

  function normalizeSceneValue(raw) {
    const parsed = parseInt(String(raw).replace(/\D/g, ""), 10);
    return String(clamp(Number.isFinite(parsed) ? parsed : 1, 1, 999));
  }

  function commitScene(raw) {
    state.meta.scene = normalizeSceneValue(raw);
    if (dom.fieldScene) {
      dom.fieldScene.value = state.meta.scene;
    }
    renderClapperText();
    persistSoon();
  }

  function stepScene(delta) {
    const current = parseInt(state.meta.scene, 10) || 1;
    commitScene(String(current + delta));
  }

  function cycleSceneLetter() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const index = letters.indexOf(state.meta.sceneLetter);
    state.meta.sceneLetter = letters[(index + 1) % letters.length];
    dom.sceneLetterValue.textContent = state.meta.sceneLetter;
    renderClapperText();
    persistSoon();
  }

  function normalizeTakeValue(raw) {
    const parsed = parseInt(String(raw).replace(/\D/g, ""), 10);
    return String(clamp(Number.isFinite(parsed) ? parsed : 1, 1, 999)).padStart(2, "0");
  }

  function setTakeValue(raw) {
    state.meta.take = normalizeTakeValue(raw);
    if (dom.fieldTake) {
      dom.fieldTake.value = state.meta.take;
    }
    dom.clapTake.textContent = state.meta.take;
    persistSoon();
  }

  function stepTake(delta) {
    const current = parseInt(state.meta.take, 10) || 1;
    setTakeValue(String(current + delta));
  }

  function setFps(nextFps) {
    const option = getFpsOption(nextFps);
    if (Math.abs(option.fps - state.fps) < 0.01) return;

    state.fps = option.fps;

    state.jam.done = false;
    renderFpsControls();
    renderClapperText();
    lastRenderedTimecode = "";
    persistSoon();
  }

  function bindMetadata() {
    dom.fieldRoll.addEventListener("input", () => {
      state.meta.roll = dom.fieldRoll.value.slice(0, 12);
      renderClapperText();
      persistSoon();
    });
    dom.fieldRoll.addEventListener("blur", () => {
      state.meta.roll = dom.fieldRoll.value.trim().toUpperCase();
      dom.fieldRoll.value = state.meta.roll;
      renderClapperText();
      persistSoon();
    });

    dom.fieldScene.addEventListener("input", () => {
      const digits = dom.fieldScene.value.replace(/\D/g, "").slice(0, 3);
      if (dom.fieldScene.value !== digits) {
        dom.fieldScene.value = digits;
      }
      state.meta.scene = digits;
      renderClapperText();
      persistSoon();
    });
    dom.fieldScene.addEventListener("blur", () => {
      commitScene(dom.fieldScene.value);
    });
    dom.fieldScene.addEventListener("keydown", (event) => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        stepScene(1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        stepScene(-1);
      }
    });

    document.querySelectorAll("[data-scene-step]").forEach((button) => {
      button.addEventListener("click", () => {
        stepScene(Number(button.dataset.sceneStep) || 0);
      });
    });
    dom.sceneLetter.addEventListener("click", cycleSceneLetter);

    dom.fieldTake.addEventListener("input", () => {
      const digits = dom.fieldTake.value.replace(/\D/g, "").slice(0, 3);
      if (dom.fieldTake.value !== digits) {
        dom.fieldTake.value = digits;
      }
      state.meta.take = digits;
      dom.clapTake.textContent = digits.padStart(2, "0");
      persistSoon();
    });
    dom.fieldTake.addEventListener("blur", () => {
      setTakeValue(dom.fieldTake.value);
    });
    dom.fieldTake.addEventListener("keydown", (event) => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        stepTake(1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        stepTake(-1);
      }
    });

    document.querySelectorAll("[data-take-step]").forEach((button) => {
      button.addEventListener("click", () => {
        stepTake(Number(button.dataset.takeStep) || 0);
      });
    });

    const textFields = [
      [dom.fieldProd, "prod", 40],
      [dom.fieldDirector, "director", 32],
      [dom.fieldDop, "dop", 32],
    ];
    textFields.forEach(([input, key, maxLength]) => {
      input.addEventListener("input", () => {
        state.meta[key] = input.value.slice(0, maxLength);
        persistSoon();
      });
    });

    dom.fieldDate.addEventListener("input", () => {
      state.meta.date = dom.fieldDate.value;
      persistSoon();
    });

    dom.fpsOptions.addEventListener("click", (event) => {
      const button = event.target.closest("[data-fps]");
      if (!button) return;
      setFps(Number(button.dataset.fps));
    });

    dom.dfSwitch.addEventListener("click", () => {
      state.dropFrame = !state.dropFrame;
      state.jam.done = false;
      renderFpsControls();
      renderClapperText();
      lastRenderedTimecode = "";
      persistSoon();
    });

    dom.clapper.addEventListener("click", clap);
  }

  // -------------------------------------------------------------------------
  // Drawer, pantalla completa y wake lock
  // -------------------------------------------------------------------------

  let drawerHideTimer = 0;

  function openDrawer() {
    if (!dom.bleDrawer) return;

    if (drawerHideTimer) {
      window.clearTimeout(drawerHideTimer);
      drawerHideTimer = 0;
    }

    dom.drawerBackdrop.hidden = false;
    dom.bleDrawer.classList.add("is-open");
    dom.bleDrawer.setAttribute("aria-hidden", "false");
    dom.btnOpenBle.setAttribute("aria-expanded", "true");

    requestAnimationFrame(() => {
      dom.drawerBackdrop.classList.add("is-open");
    });

    window.setTimeout(() => {
      if (dom.btnCloseBle) {
        dom.btnCloseBle.focus();
      }
    }, 230);
  }

  function closeDrawer(restoreFocus) {
    if (!dom.bleDrawer || !dom.bleDrawer.classList.contains("is-open")) {
      return;
    }

    dom.bleDrawer.classList.remove("is-open");
    dom.bleDrawer.setAttribute("aria-hidden", "true");
    dom.btnOpenBle.setAttribute("aria-expanded", "false");
    dom.drawerBackdrop.classList.remove("is-open");

    if (drawerHideTimer) {
      window.clearTimeout(drawerHideTimer);
    }
    drawerHideTimer = window.setTimeout(() => {
      drawerHideTimer = 0;
      dom.drawerBackdrop.hidden = true;
    }, 230);

    if (restoreFocus !== false) {
      dom.btnOpenBle.focus();
    }
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          try {
            await screen.orientation.lock("landscape");
          } catch (error) {
            // El bloqueo de orientación no está disponible en todos los equipos.
          }
        }
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      toast("No se pudo activar la pantalla completa", "error");
    }
  }

  let wakeLock = null;

  function setWakeStatus(text) {
    if (dom.wakeStatus) {
      dom.wakeStatus.textContent = text;
    }
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator)) {
      setWakeStatus("PANTALLA · NO SOPORTADO");
      return;
    }
    if (wakeLock || document.visibilityState !== "visible") {
      return;
    }

    try {
      wakeLock = await navigator.wakeLock.request("screen");
      setWakeStatus("PANTALLA · ACTIVA");
      wakeLock.addEventListener("release", () => {
        wakeLock = null;
        setWakeStatus("PANTALLA · LIBRE");
      });
    } catch (error) {
      wakeLock = null;
      setWakeStatus("PANTALLA · BLOQUEADA");
    }
  }

  // -------------------------------------------------------------------------
  // Red y avisos
  // -------------------------------------------------------------------------

  let toastTimer = 0;

  function toast(message, kind, durationMs) {
    if (!dom.toast) return;

    dom.toast.textContent = message;
    dom.toast.dataset.kind = kind || "info";
    dom.toast.classList.add("is-visible");

    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      toastTimer = 0;
      dom.toast.classList.remove("is-visible");
    }, durationMs || 2800);
  }

  function renderNetworkStatus() {
    const online = navigator.onLine;
    dom.netStatus.textContent = online ? "ONLINE" : "OFFLINE";
    dom.netDot.classList.toggle("is-online", online);
  }

  // -------------------------------------------------------------------------
  // Jam Sync y estado visual
  // -------------------------------------------------------------------------

  function setJamState(text, kind) {
    if (!dom.jamState) return;
    if (text === lastJamText && dom.jamState.dataset.state === kind) {
      return;
    }
    lastJamText = text;
    dom.jamState.textContent = text;
    dom.jamState.dataset.state = kind;
  }

  function updateCounts() {
    const boxes = Array.from(state.boxes.values());
    const connected = boxes.filter((box) => box.connected).length;

    dom.boxCount.textContent = String(boxes.length);
    dom.drawerCount.textContent = String(boxes.length);
    dom.boxEmpty.hidden = boxes.length > 0;
    dom.bleDot.classList.toggle("is-connected", connected > 0);

    if (dom.jamCount) {
      dom.jamCount.textContent =
        connected > 0
          ? connected + " de " + boxes.length + " conectada(s)"
          : "Sin cajas conectadas";
    }

    dom.btnJam.disabled = connected === 0 || state.jam.active;

    if (!state.jam.active) {
      if (connected === 0) {
        setJamState("SIN CAJAS", "idle");
        if (dom.jamDetail) {
          dom.jamDetail.textContent = "Conecta una caja para sincronizar";
        }
      } else if (state.jam.done) {
        setJamState("JAM OK · " + state.jam.success, "ok");
        if (dom.jamDetail) {
          dom.jamDetail.textContent =
            "Inicio " +
            formatUtcHms(state.jam.mark) +
            " UTC · " +
            state.jam.success +
            " caja(s)";
        }
      } else {
        setJamState("LISTO · " + connected, "ready");
        if (dom.jamDetail) {
          dom.jamDetail.textContent = "Se enviará epoch = ahora + 2 s";
        }
      }
    }
  }

  function finalizeJamIfDue() {
    if (!state.jam.active || !state.jam.resultsReady) return;
    if (clock.now() < state.jam.mark) return;

    state.jam.active = false;
    state.jam.done = true;
    state.jam.lastTenth = -1;

    if (state.jam.success > 0) {
      setJamState("JAM OK · " + state.jam.success, "ok");
      if (dom.jamDetail) {
        dom.jamDetail.textContent =
          "Inicio " +
          formatUtcHms(state.jam.mark) +
          " UTC · " +
          state.jam.success +
          " caja(s)";
      }
      toast(
        "Jam Sync completado · " +
          state.jam.success +
          " caja(s) · inicio " +
          formatUtcHms(state.jam.mark) +
          " UTC",
        "ok",
        3200,
      );
    } else {
      setJamState("JAM FALLIDO", "error");
      if (dom.jamDetail) {
        dom.jamDetail.textContent = "No se pudo escribir en ninguna caja";
      }
      toast("Jam Sync fallido · revisa las conexiones BLE", "error", 3600);
    }

    dom.btnJam.disabled = state.boxes.size === 0;
    updateCounts();
  }

  function updateJamCountdown(nowEpoch) {
    if (!state.jam.active) return;

    const remaining = state.jam.mark - nowEpoch;

    if (remaining > 0) {
      const tenth = Math.ceil(remaining / 100);
      if (tenth !== state.jam.lastTenth) {
        state.jam.lastTenth = tenth;
        setJamState(
          "JAM EN " + (remaining / 1000).toFixed(1) + " s",
          "countdown",
        );
        if (dom.jamDetail) {
          dom.jamDetail.textContent =
            "Arranque " +
            formatUtcHms(state.jam.mark) +
            " UTC · en " +
            (remaining / 1000).toFixed(1) +
            " s";
        }
      }
      return;
    }

    if (!state.jam.resultsReady) {
      setJamState("JAM · VERIFICANDO", "countdown");
      return;
    }

    finalizeJamIfDue();
  }

  // -------------------------------------------------------------------------
  // Gestión de cajas BLE
  // -------------------------------------------------------------------------

  function showBleAlert(message) {
    if (!dom.bleAlert) return;
    dom.bleAlert.textContent = message;
    dom.bleAlert.hidden = false;
  }

  function defaultBoxLabel() {
    const used = new Set(
      Array.from(state.boxes.values()).map((box) => box.label.toUpperCase()),
    );
    for (let i = 0; i < 26; i++) {
      const candidate = "CAM " + String.fromCharCode(65 + i);
      if (!used.has(candidate.toUpperCase())) {
        return candidate;
      }
    }
    return "CAM " + (state.boxes.size + 1);
  }

  function createBoxCard(box) {
    const card = document.createElement("article");
    card.className = "box-card";
    card.dataset.id = box.id;
    card.dataset.state = "connecting";

    const head = document.createElement("div");
    head.className = "box-head";

    const labelInput = document.createElement("input");
    labelInput.className = "box-label";
    labelInput.type = "text";
    labelInput.maxLength = MAX_BOX_LABEL;
    labelInput.value = box.label;
    labelInput.autocomplete = "off";
    labelInput.spellcheck = false;
    labelInput.setAttribute("aria-label", "Etiqueta de la caja");

    labelInput.addEventListener("input", () => {
      box.label = labelInput.value.slice(0, MAX_BOX_LABEL);
      state.labels[box.id] = box.label;
      persistSoon();
    });
    labelInput.addEventListener("blur", () => {
      const trimmed = labelInput.value.trim().slice(0, MAX_BOX_LABEL);
      box.label = trimmed || safeDeviceName(box.device);
      labelInput.value = box.label;
      state.labels[box.id] = box.label;
      persistSoon();
    });

    const stateBadge = document.createElement("span");
    stateBadge.className = "box-state";
    stateBadge.dataset.state = "connecting";
    stateBadge.textContent = "ENLAZANDO…";

    const removeButton = document.createElement("button");
    removeButton.className = "box-remove";
    removeButton.type = "button";
    removeButton.title = "Quitar caja";
    removeButton.setAttribute("aria-label", "Quitar caja");
    removeButton.textContent = "✕";
    removeButton.addEventListener("click", () => removeBox(box));

    head.append(labelInput, stateBadge, removeButton);

    const statusRow = document.createElement("div");
    statusRow.className = "box-status";

    const tc = document.createElement("span");
    tc.className = "box-tc";
    tc.textContent = "--:--:--:--";

    const meta = document.createElement("span");
    meta.className = "box-meta";
    meta.textContent = "Leyendo estado…";

    statusRow.append(tc, meta);

    const foot = document.createElement("div");
    foot.className = "box-foot";

    const name = document.createElement("span");
    name.textContent = safeDeviceName(box.device);

    const reconnect = document.createElement("button");
    reconnect.className = "box-reconnect";
    reconnect.type = "button";
    reconnect.textContent = "RECONECTAR";
    reconnect.hidden = true;
    reconnect.addEventListener("click", () => {
      attachBox(box.device);
    });

    foot.append(name, reconnect);
    card.append(head, statusRow, foot);
    dom.boxList.appendChild(card);

    box.el = {
      card: card,
      label: labelInput,
      stateBadge: stateBadge,
      tc: tc,
      meta: meta,
      name: name,
      reconnect: reconnect,
    };
  }

  function updateBoxCard(box) {
    if (!box.el) return;

    const status = box.connected
      ? "connected"
      : box.connecting
        ? "connecting"
        : box.error
          ? "error"
          : "offline";

    box.el.card.dataset.state = status;
    box.el.stateBadge.dataset.state = status;
    box.el.stateBadge.textContent =
      status === "connected"
        ? "CONECTADA"
        : status === "connecting"
          ? "ENLAZANDO…"
          : status === "error"
            ? "ERROR"
            : "OFFLINE";

    box.el.reconnect.hidden = box.connected || box.connecting;
    box.el.name.textContent = safeDeviceName(box.device);
  }

  function renderBoxStatus(box) {
    if (!box.el || !box.status) return;

    const status = box.status;
    const tc =
      typeof status.tc === "string" &&
      /^\d{2}:\d{2}:\d{2}[:;]\d{2}$/.test(status.tc)
        ? status.tc
        : "--:--:--:--";

    const parts = [];
    const fps = Number(status.fps);
    parts.push((Number.isFinite(fps) ? fps.toFixed(2) : "--") + " FPS");

    if (typeof status.df === "boolean") {
      parts.push(status.df ? "DF" : "NDF");
    }
    if (typeof status.ltc === "boolean") {
      parts.push(status.ltc ? "LTC ON" : "LTC --");
    }
    if (status.rtc && Number.isFinite(Number(status.temp))) {
      parts.push(Number(status.temp).toFixed(1) + "°C");
    }
    parts.push(status.rtc ? "RTC OK" : "RTC --");

    box.el.tc.textContent = tc;
    box.el.meta.textContent = parts.join(" · ");
  }

  function updateBoxFromStatusValue(box, value) {
    let text;
    try {
      text = new TextDecoder().decode(value);
    } catch (error) {
      return;
    }

    if (!text || text.length > STATUS_JSON_MAX) {
      return;
    }

    try {
      const status = JSON.parse(text);
      if (!status || typeof status !== "object") return;
      box.status = status;
      renderBoxStatus(box);
    } catch (error) {
      console.warn("[BLE] Estado JSON no válido:", text, error);
    }
  }

  function bindBoxStatus(box, characteristic) {
    const handler = (event) => {
      updateBoxFromStatusValue(box, event.target.value);
    };

    characteristic.addEventListener("characteristicvaluechanged", handler);
    box.statusHandler = handler;

    try {
      const pending = characteristic.startNotifications();
      if (pending && typeof pending.catch === "function") {
        pending.catch((error) => {
          console.warn("[BLE] No se pudieron activar las notificaciones:", error);
        });
      }
    } catch (error) {
      console.warn("[BLE] startNotifications:", error);
    }
  }

  function onBoxDisconnected(box) {
    box.connected = false;
    box.connecting = false;
    box.syncChar = null;
    box.statusChar = null;
    box.status = null;

    if (box.removed) return;

    if (box.el) {
      box.el.tc.textContent = "--:--:--:--";
      box.el.meta.textContent = "Sin conexión";
    }

    updateBoxCard(box);
    updateCounts();
    toast(box.label + " se ha desconectado", "error", 3200);
  }

  function getOrCreateBox(device) {
    let box = state.boxes.get(device.id);
    if (box) return box;

    const savedLabel = state.labels[device.id];
    box = {
      id: device.id,
      device: device,
      label: (savedLabel || defaultBoxLabel()).slice(0, MAX_BOX_LABEL),
      connected: false,
      connecting: false,
      error: null,
      server: null,
      syncChar: null,
      statusChar: null,
      status: null,
      statusHandler: null,
      el: null,
      removed: false,
      disconnectHandlerBound: false,
    };

    state.boxes.set(device.id, box);
    state.labels[device.id] = box.label;
    createBoxCard(box);
    updateBoxCard(box);
    updateCounts();
    return box;
  }

  async function attachBox(device) {
    const box = getOrCreateBox(device);

    if (box.connecting) return;
    if (box.connected && device.gatt && device.gatt.connected) {
      toast(box.label + " ya está conectada", "info");
      return;
    }

    box.connecting = true;
    box.error = null;
    updateBoxCard(box);
    updateCounts();

    try {
      if (!device.gatt) {
        throw new Error("GATT no disponible");
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(SERVICE_UUID);
      const syncChar = await service.getCharacteristic(SYNC_UUID);
      const statusChar = await service.getCharacteristic(STATUS_UUID);

      box.server = server;
      box.syncChar = syncChar;
      box.statusChar = statusChar;
      box.connected = true;
      box.connecting = false;
      box.error = null;

      if (!box.disconnectHandlerBound) {
        device.addEventListener("gattserverdisconnected", () => {
          onBoxDisconnected(box);
        });
        box.disconnectHandlerBound = true;
      }

      updateBoxCard(box);
      updateCounts();
      bindBoxStatus(box, statusChar);

      try {
        const initial = await statusChar.readValue();
        updateBoxFromStatusValue(box, initial);
      } catch (error) {
        // Las notificaciones seguirán actualizando el estado.
      }

      state.jam.done = false;
      updateCounts();
      toast(box.label + " conectada", "ok");
    } catch (error) {
      box.connected = false;
      box.connecting = false;
      box.error = error;
      updateBoxCard(box);
      updateCounts();

      const detail =
        error && error.name === "NotFoundError"
          ? "servicio GATT no encontrado"
          : (error && error.message) || "error de conexión";
      toast("No se pudo conectar " + box.label + ": " + detail, "error", 3800);
    }
  }

  function removeBox(box) {
    box.removed = true;
    state.boxes.delete(box.id);

    if (box.el) {
      box.el.card.remove();
      box.el = null;
    }

    try {
      if (box.device.gatt && box.device.gatt.connected) {
        box.device.gatt.disconnect();
      }
    } catch (error) {
      // La caja ya estaba desconectada.
    }

    updateCounts();
    toast(box.label + " desenlazada", "info");
  }

  async function scanBoxes() {
    if (!navigator.bluetooth) {
      showBleAlert(
        "Este navegador no soporta Web Bluetooth. Usa Chrome en Android con HTTPS.",
      );
      toast("Web Bluetooth no disponible", "error");
      return;
    }

    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [SERVICE_UUID] }],
        optionalServices: [SERVICE_UUID],
      });
      await attachBox(device);
    } catch (error) {
      if (error && error.name === "NotFoundError") {
        return;
      }
      if (
        error &&
        (error.name === "SecurityError" || error.name === "NotSupportedError")
      ) {
        showBleAlert(
          "Chrome ha bloqueado Web Bluetooth. Comprueba que la página se sirve por HTTPS y que el adaptador está activo.",
        );
      }
      toast(
        "No se pudo abrir el selector BLE" +
          (error && error.message ? ": " + error.message : ""),
        "error",
        3800,
      );
    }
  }

  async function sendJamPacket(box, mark) {
    if (!box.syncChar) {
      throw new Error("Sin característica de sincronización");
    }

    const packet = {
      epoch: mark,
      fps: state.fps,
      delay: JAM_DELAY_MS,
      name: (box.label || "BOX").slice(0, MAX_BOX_LABEL),
      df: dropFrameActive(),
    };

    const bytes = new TextEncoder().encode(JSON.stringify(packet));

    try {
      if (box.syncChar.properties && box.syncChar.properties.write) {
        await box.syncChar.writeValue(bytes);
      } else if (
        box.syncChar.properties &&
        box.syncChar.properties.writeWithoutResponse
      ) {
        await box.syncChar.writeValueWithoutResponse(bytes);
      } else {
        throw new Error("La caja no admite escritura");
      }
    } catch (error) {
      if (
        box.syncChar.properties &&
        box.syncChar.properties.writeWithoutResponse
      ) {
        await box.syncChar.writeValueWithoutResponse(bytes);
      } else {
        throw error;
      }
    }
  }

  async function jamSyncAll() {
    if (state.jam.active) return;

    const targets = Array.from(state.boxes.values()).filter(
      (box) => box.connected && box.syncChar,
    );

    if (targets.length === 0) {
      toast("No hay cajas conectadas para sincronizar", "error");
      return;
    }

    const mark = Math.round(clock.now() + JAM_DELAY_MS);

    // El reloj maestro se ancla al mismo epoch que las cajas.
    clock.alignAt(mark, JAM_DELAY_MS);

    state.jam.active = true;
    state.jam.done = false;
    state.jam.mark = mark;
    state.jam.success = 0;
    state.jam.failed = 0;
    state.jam.lastTenth = -1;
    state.jam.resultsReady = false;

    updateCounts();
    setJamState("JAM EN 2.0 s", "countdown");
    if (dom.jamDetail) {
      dom.jamDetail.textContent =
        "Arranque " + formatUtcHms(mark) + " UTC · enviando…";
    }

    const results = await Promise.allSettled(
      targets.map((box) => sendJamPacket(box, mark)),
    );

    state.jam.success = results.filter(
      (result) => result.status === "fulfilled",
    ).length;
    state.jam.failed = results.length - state.jam.success;
    state.jam.resultsReady = true;

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        const box = targets[index];
        box.error = result.reason;
        updateBoxCard(box);
      }
    });

    if (state.jam.success === 0) {
      toast("Ninguna caja confirmó la escritura del Jam Sync", "error", 3600);
    } else if (state.jam.failed > 0) {
      toast(
        "Jam enviado a " +
          state.jam.success +
          " de " +
          targets.length +
          " cajas",
        "error",
        3400,
      );
    }

    updateCounts();
    finalizeJamIfDue();
  }

  function initBluetooth() {
    if (!("bluetooth" in navigator)) {
      showBleAlert(
        "Web Bluetooth no está disponible en este navegador. La claqueta y el timecode funcionan igualmente; para controlar las cajas usa Chrome en Android sobre HTTPS.",
      );
      dom.btnScan.disabled = true;
      return;
    }

    if (!window.isSecureContext) {
      showBleAlert(
        "Web Bluetooth necesita un origen seguro. Abre la PWA por HTTPS, no por HTTP en una IP de la red local.",
      );
      dom.btnScan.disabled = true;
      return;
    }

    if (typeof navigator.bluetooth.getAvailability === "function") {
      navigator.bluetooth
        .getAvailability()
        .then((available) => {
          if (!available) {
            showBleAlert(
              "El adaptador Bluetooth no está disponible. Actívalo y vuelve a abrir el panel.",
            );
          }
        })
        .catch(() => {});
    }
  }

  // -------------------------------------------------------------------------
  // Bucle principal y eventos globales
  // -------------------------------------------------------------------------

  function frameLoop() {
    const nowEpoch = clock.now();

    if (!state.hold) {
      applyTimecodeRendering(nowEpoch);
    } else if (performance.now() >= state.holdUntil) {
      finishHold();
      applyTimecodeRendering(clock.now());
    }

    updateJamCountdown(nowEpoch);

    const second = Math.floor(nowEpoch / 1000);
    if (second !== lastClockSecond) {
      lastClockSecond = second;
      updateClockTexts(nowEpoch);
      renderClockStatus();
    }

    requestAnimationFrame(frameLoop);
  }

  async function manualClockSync() {
    if (dom.btnSyncClock.disabled) return;

    dom.btnSyncClock.disabled = true;
    dom.btnSyncClock.textContent = "SINCRONIZANDO…";

    const result = await clock.sync();
    if (result.ok) {
      toast(
        "Reloj de red sincronizado · " +
          (result.source || "HTTP") +
          " ±" +
          Math.round(result.uncertaintyMs) +
          " ms",
        "ok",
      );
    } else if (result.busy) {
      toast("Sincronización de hora en curso", "info");
    } else {
      toast("No se pudo consultar la hora de red", "error");
    }

    dom.btnSyncClock.disabled = false;
    dom.btnSyncClock.textContent = "SINCRONIZAR";
    renderClockStatus();
  }

  function bindGlobalEvents() {
    dom.btnOpenBle.addEventListener("click", openDrawer);
    dom.btnCloseBle.addEventListener("click", () => closeDrawer());
    dom.drawerBackdrop.addEventListener("click", () => closeDrawer());
    dom.btnFullscreen.addEventListener("click", toggleFullscreen);
    dom.btnScan.addEventListener("click", scanBoxes);
    dom.btnJam.addEventListener("click", jamSyncAll);
    dom.btnSyncClock.addEventListener("click", manualClockSync);

    window.addEventListener("online", () => {
      renderNetworkStatus();
      const info = clock.getState();
      if (Date.now() - info.lastSyncAt > 60 * 1000) {
        clock.sync();
      }
    });
    window.addEventListener("offline", renderNetworkStatus);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;

      requestWakeLock();
      const info = clock.getState();
      if (!info.syncing && Date.now() - info.lastSyncAt > 5 * 60 * 1000) {
        clock.sync();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (dom.bleDrawer.classList.contains("is-open")) {
          closeDrawer();
        }
        return;
      }

      const target = event.target;
      const tag = target && target.tagName;
      const typing =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (target && target.isContentEditable);

      if (typing) return;

      const key = event.key.toLowerCase();
      if (key === "b") {
        event.preventDefault();
        if (dom.bleDrawer.classList.contains("is-open")) {
          closeDrawer();
        } else {
          openDrawer();
        }
        return;
      }

      if (key === "f") {
        event.preventDefault();
        toggleFullscreen();
        return;
      }

      if (key === "j" && !dom.btnJam.disabled) {
        event.preventDefault();
        jamSyncAll();
        return;
      }

      if (event.code === "Space" && tag !== "BUTTON") {
        if (dom.bleDrawer.classList.contains("is-open")) return;
        event.preventDefault();
        clap();
      }
    });

    document.addEventListener("fullscreenchange", () => {
      const active = Boolean(document.fullscreenElement);
      dom.btnFullscreen.setAttribute(
        "aria-label",
        active ? "Salir de pantalla completa" : "Entrar en pantalla completa",
      );
      dom.btnFullscreen.title = active
        ? "Salir de pantalla completa"
        : "Pantalla completa";
    });

    window.addEventListener("focus", () => {
      const info = clock.getState();
      if (!info.syncing && Date.now() - info.lastSyncAt > 15 * 60 * 1000) {
        clock.sync();
      }
    });

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch((error) => {
          console.error("[PWA] No se pudo registrar el service worker:", error);
        });
      });
    }
  }

  // -------------------------------------------------------------------------
  // Arranque
  // -------------------------------------------------------------------------

  function init() {
    loadPersistedState();

    if (!state.meta.date) {
      state.meta.date = todayInputValue();
    }

    bindMetadata();
    renderMetaInputs();
    renderFpsControls();
    renderNetworkStatus();
    renderClockStatus();
    clock.subscribe(renderClockStatus);
    updateCounts();
    initBluetooth();
    bindGlobalEvents();

    requestWakeLock();
    requestAnimationFrame(frameLoop);

    clock.sync().then((result) => {
      if (result.ok) {
        console.info(
          "[CLOCK] " +
            result.source +
            " ±" +
            Math.round(result.uncertaintyMs) +
            " ms (" +
            result.sampleCount +
            " fuentes)",
        );
        if (result.uncertaintyMs > 50) {
          // Segunda muestra con la conexión ya caliente.
          window.setTimeout(() => clock.sync(), 2500);
        }
      } else {
        console.warn(
          "[CLOCK] Sin hora de red, usando reloj del sistema:",
          result.error,
        );
      }
    });

    window.setInterval(() => {
      if (document.visibilityState === "visible") {
        clock.sync();
      }
    }, 15 * 60 * 1000);
  }

  init();
})();
