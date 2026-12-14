(() => {
  "use strict";

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const BACKGROUND_COLOR = "#111827";
  const MAX_DELTA_SECONDS = 0.1;
  const BEST_SCORE_STORAGE_KEY = "canvas-wilds-best-score";
  const GAMEPLAY_CONFIG = Object.freeze({
    durationSeconds: 180,
    player: Object.freeze({
      startX: 150,
      startY: 408,
      speed: 230,
      normalSpeedMultiplier: 1,
      maxHealth: 4,
      collisionDamage: 1,
      damageCooldownSeconds: 1,
      invulnerabilitySeconds: 1.25,
      hitFlashSeconds: 0.22,
    }),
    enemyDamagePerHit: 1,
    enemies: Object.freeze({
      difficulty: Object.freeze({
        rampStartSeconds: 30,
        rampDurationSeconds: 120,
        maxSpeedMultiplier: 1.45,
      }),
      spawns: Object.freeze([
        Object.freeze({ x: 500, y: 362, type: "slime" }),
        Object.freeze({ x: 825, y: 421, type: "wisp" }),
        Object.freeze({ x: 1078, y: 328, type: "beetle" }),
      ]),
      types: Object.freeze({
        slime: Object.freeze({
          speed: 45,
          health: 2,
          scoreValue: 50,
          detectionDistance: 380,
        }),
        wisp: Object.freeze({
          speed: 58,
          health: 1,
          scoreValue: 100,
          detectionDistance: 300,
        }),
        beetle: Object.freeze({
          speed: 38,
          health: 3,
          scoreValue: 75,
          detectionDistance: 270,
        }),
      }),
    }),
    collectibles: Object.freeze({
      respawnDelaySeconds: 24,
      scoreValues: Object.freeze({
        coin: 25,
        crystal: 50,
        potion: 75,
      }),
      spawns: Object.freeze([
        Object.freeze({ x: 110, y: 435, type: "coin" }),
        Object.freeze({ x: 674, y: 540, type: "crystal" }),
        Object.freeze({ x: 858, y: 434, type: "potion" }),
        Object.freeze({ x: 1092, y: 326, type: "coin" }),
      ]),
    }),
    powerUps: Object.freeze({
      spawns: Object.freeze([
        Object.freeze({ x: 910, y: 520, type: "health" }),
        Object.freeze({ x: 608, y: 535, type: "speed" }),
        Object.freeze({ x: 1134, y: 319, type: "invulnerability" }),
      ]),
      types: Object.freeze({
        health: Object.freeze({
          label: "HEALTH",
          durationSeconds: 0,
          restoreAmount: 1,
          color: "#7fe0a0",
        }),
        speed: Object.freeze({
          label: "SPEED",
          durationSeconds: 7.5,
          speedMultiplier: 1.35,
          color: "#f5ca68",
        }),
        invulnerability: Object.freeze({
          label: "INVULN",
          durationSeconds: 3.5,
          color: "#a99aff",
        }),
      }),
    }),
  });
  const POWER_UP_CONFIG = GAMEPLAY_CONFIG.powerUps.types;
  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });
  const GAME_END_REASONS = Object.freeze({
    TIME_UP: "TIME_UP",
    PLAYER_DEFEATED: "PLAYER_DEFEATED",
  });
  const OVERLAY_COPY = Object.freeze({
    [GAME_STATES.MENU]: Object.freeze({
      eyebrow: "READY WHEN YOU ARE",
      title: "Into the Wilds",
      message: "Move with WASD or the arrow keys. Stay alert out there.",
    }),
    [GAME_STATES.PAUSED]: Object.freeze({
      eyebrow: "TAKE A BREATHER",
      title: "Game paused",
      message: "Your expedition is standing by.",
    }),
    TIME_UP: Object.freeze({
      eyebrow: "TIME EXPIRED",
      title: "Game over",
      message: "Time ran out. Ready to start another expedition?",
    }),
    PLAYER_DEFEATED: Object.freeze({
      eyebrow: "EXPEDITION COMPLETE",
      title: "Game over",
      message: "Your expedition has ended. Ready to head back out?",
    }),
  });
  const SCROLL_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
  ]);
  const SOUND_EFFECTS = Object.freeze({
    movement: {
      startFrequency: 150,
      endFrequency: 95,
      durationSeconds: 0.07,
      volume: 0.1,
      type: "sine",
    },
    collision: {
      startFrequency: 190,
      endFrequency: 70,
      durationSeconds: 0.18,
      volume: 0.24,
      type: "sawtooth",
    },
    collectible: {
      startFrequency: 560,
      endFrequency: 920,
      durationSeconds: 0.14,
      volume: 0.16,
      type: "sine",
    },
    powerUp: {
      startFrequency: 350,
      endFrequency: 880,
      durationSeconds: 0.28,
      volume: 0.18,
      type: "triangle",
    },
    enemyDefeat: {
      startFrequency: 620,
      endFrequency: 170,
      durationSeconds: 0.24,
      volume: 0.14,
      type: "square",
    },
    gameOver: {
      startFrequency: 330,
      endFrequency: 95,
      durationSeconds: 0.55,
      volume: 0.2,
      type: "triangle",
    },
  });
  const PARTICLE_SYSTEM_CONFIG = Object.freeze({
    maxParticles: 360,
    effects: Object.freeze({
      collision: Object.freeze({
        count: 10,
        minSpeed: 55,
        maxSpeed: 145,
        minLifetime: 0.22,
        maxLifetime: 0.46,
        minSize: 1.8,
        maxSize: 3.8,
        gravity: 90,
        color: "#ff9d78",
      }),
      collectible: Object.freeze({
        count: 12,
        minSpeed: 50,
        maxSpeed: 155,
        minLifetime: 0.32,
        maxLifetime: 0.62,
        minSize: 1.5,
        maxSize: 3.4,
        gravity: 24,
        color: "#ffe08a",
      }),
      enemyDefeat: Object.freeze({
        count: 22,
        minSpeed: 85,
        maxSpeed: 220,
        minLifetime: 0.45,
        maxLifetime: 0.88,
        minSize: 2,
        maxSize: 4.8,
        gravity: 100,
        color: "#a9eb87",
      }),
      powerUp: Object.freeze({
        count: 18,
        minSpeed: 70,
        maxSpeed: 185,
        minLifetime: 0.42,
        maxLifetime: 0.8,
        minSize: 1.8,
        maxSize: 4.2,
        gravity: -18,
        color: "#a99aff",
      }),
    }),
  });
  const SCREEN_EFFECTS_CONFIG = Object.freeze({
    shakeIntensity: 5.5,
    shakeDurationSeconds: 0.24,
    maxShakeOffset: 6,
    damageFlashDurationSeconds: 0.28,
    damageFlashOpacity: 0.2,
    transitionDurationSeconds: 0.34,
    transitionOpacity: 0.3,
    zoomEnabled: true,
    zoomIntensity: 0.025,
    zoomDurationSeconds: 0.3,
    maxCameraZoom: 1.04,
  });
  const ENEMY_PARTICLE_COLORS = Object.freeze({
    slime: "#a9eb87",
    wisp: "#83e5eb",
    beetle: "#f0bf74",
  });

  class SoundManager {
    constructor() {
      this.context = null;
      this.masterGain = null;
      this.musicVoices = [];
      this.volume = 0.35;
      this.muted = false;
      this.currentGameState = GAME_STATES.MENU;
      this.movementInterval = 0.38;
      this.movementRemaining = 0;
      this.audioUnavailable = false;
    }

    unlock() {
      if (!this.ensureAudioContext()) {
        return;
      }

      if (this.context.state === "suspended") {
        try {
          const resumeTask = this.context.resume();
          if (resumeTask && typeof resumeTask.catch === "function") {
            resumeTask.catch((error) => {
              console.warn("Unable to resume the audio context.", error);
            });
          }
        } catch (error) {
          console.warn("Unable to resume the audio context.", error);
        }
      }

      if (
        this.currentGameState === GAME_STATES.MENU ||
        this.currentGameState === GAME_STATES.PLAYING
      ) {
        this.startMusic();
      }
    }

    ensureAudioContext() {
      if (this.context) {
        return true;
      }
      if (this.audioUnavailable) {
        return false;
      }

      const AudioContextConstructor =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextConstructor) {
        this.audioUnavailable = true;
        console.warn("Web Audio is not supported; game audio is disabled.");
        return false;
      }

      try {
        this.context = new AudioContextConstructor();
        this.masterGain = this.context.createGain();
        this.masterGain.connect(this.context.destination);
        this.applyVolume();
        return true;
      } catch (error) {
        this.audioUnavailable = true;
        console.warn("Web Audio is unavailable; game audio is disabled.", error);
        return false;
      }
    }

    setGameState(state) {
      this.currentGameState = state;
      this.stopMovement();

      if (state === GAME_STATES.GAME_OVER) {
        this.stopMusic();
        this.play("gameOver");
      } else if (state === GAME_STATES.PAUSED) {
        this.stopMusic();
      } else if (
        state === GAME_STATES.MENU ||
        state === GAME_STATES.PLAYING
      ) {
        this.startMusic();
      }
    }

    setVolume(volume) {
      if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
        throw new RangeError("Volume must be between 0 and 1.");
      }

      this.volume = volume;
      this.applyVolume();
    }

    toggleMute() {
      this.muted = !this.muted;
      this.applyVolume();
      return this.muted;
    }

    applyVolume() {
      if (!this.masterGain || !this.context) {
        return;
      }

      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.context.currentTime,
        0.025,
      );
    }

    updateMovement(isMoving, deltaSeconds) {
      if (
        !isMoving ||
        this.muted ||
        !this.context ||
        this.context.state !== "running"
      ) {
        this.stopMovement();
        return;
      }

      this.movementRemaining -= deltaSeconds;
      if (this.movementRemaining <= 0) {
        this.play("movement");
        this.movementRemaining = this.movementInterval;
      }
    }

    stopMovement() {
      this.movementRemaining = 0;
    }

    play(name) {
      const sound = SOUND_EFFECTS[name];
      if (!sound) {
        throw new Error(`Unknown sound effect: "${name}".`);
      }
      if (
        this.muted ||
        !this.context ||
        this.context.state !== "running"
      ) {
        return;
      }

      try {
        const now = this.context.currentTime;
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        const endTime = now + sound.durationSeconds;

        oscillator.type = sound.type;
        oscillator.frequency.setValueAtTime(sound.startFrequency, now);
        oscillator.frequency.exponentialRampToValueAtTime(
          sound.endFrequency,
          endTime,
        );
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(sound.volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, endTime);
        oscillator.connect(gain);
        gain.connect(this.masterGain);
        oscillator.addEventListener(
          "ended",
          () => {
            oscillator.disconnect();
            gain.disconnect();
          },
          { once: true },
        );
        oscillator.start(now);
        oscillator.stop(endTime + 0.01);
      } catch (error) {
        console.warn(`Unable to play the "${name}" sound effect.`, error);
      }
    }

    startMusic() {
      if (
        !this.context ||
        this.context.state === "closed" ||
        this.musicVoices.length > 0
      ) {
        return;
      }

      const notes = [
        { frequency: 110, volume: 0.075, type: "sine" },
        { frequency: 164.81, volume: 0.045, type: "sine" },
        { frequency: 220, volume: 0.02, type: "triangle" },
      ];

      try {
        for (const note of notes) {
          const oscillator = this.context.createOscillator();
          const gain = this.context.createGain();
          oscillator.type = note.type;
          oscillator.frequency.value = note.frequency;
          gain.gain.value = note.volume;
          oscillator.connect(gain);
          gain.connect(this.masterGain);
          oscillator.start();
          this.musicVoices.push({ oscillator, gain });
        }
      } catch (error) {
        this.stopMusic();
        console.warn("Unable to start background music.", error);
      }
    }

    stopMusic() {
      for (const voice of this.musicVoices) {
        try {
          voice.oscillator.stop();
          voice.oscillator.disconnect();
          voice.gain.disconnect();
        } catch (error) {
          console.warn("Unable to stop a background music voice.", error);
        }
      }
      this.musicVoices = [];
    }
  }

  class ScreenEffectsManager {
    constructor(config = {}) {
      this.config = { ...SCREEN_EFFECTS_CONFIG, ...config };
      this.gameState = null;
      this.shakeRemainingSeconds = 0;
      this.shakeElapsedSeconds = 0;
      this.zoomRemainingSeconds = 0;
      this.damageFlashRemainingSeconds = 0;
      this.transitionElapsedSeconds = 0;
      this.transitionActive = false;
      this.cameraTransform = { offsetX: 0, offsetY: 0, zoom: 1 };
    }

    setGameState(state) {
      if (this.gameState === state) {
        return;
      }

      if (this.gameState !== null) {
        this.transitionElapsedSeconds = 0;
        this.transitionActive = this.config.transitionDurationSeconds > 0;
      }
      this.gameState = state;
    }

    triggerDamage() {
      this.shakeRemainingSeconds = this.config.shakeDurationSeconds;
      this.shakeElapsedSeconds = 0;
      this.damageFlashRemainingSeconds =
        this.config.damageFlashDurationSeconds;
      if (this.config.zoomEnabled) {
        this.zoomRemainingSeconds = this.config.zoomDurationSeconds;
      }
    }

    clearImpactEffects() {
      this.shakeRemainingSeconds = 0;
      this.shakeElapsedSeconds = 0;
      this.zoomRemainingSeconds = 0;
      this.damageFlashRemainingSeconds = 0;
    }

    update(deltaSeconds) {
      if (this.shakeRemainingSeconds > 0) {
        this.shakeRemainingSeconds = Math.max(
          0,
          this.shakeRemainingSeconds - deltaSeconds,
        );
        this.shakeElapsedSeconds += deltaSeconds;
      }
      this.zoomRemainingSeconds = Math.max(
        0,
        this.zoomRemainingSeconds - deltaSeconds,
      );
      this.damageFlashRemainingSeconds = Math.max(
        0,
        this.damageFlashRemainingSeconds - deltaSeconds,
      );

      if (this.transitionActive) {
        this.transitionElapsedSeconds += deltaSeconds;
        if (
          this.transitionElapsedSeconds >=
          this.config.transitionDurationSeconds
        ) {
          this.transitionElapsedSeconds =
            this.config.transitionDurationSeconds;
          this.transitionActive = false;
        }
      }
    }

    getCameraTransform() {
      const shakeProgress = Math.min(
        1,
        Math.max(
          0,
          this.config.shakeDurationSeconds > 0
            ? this.shakeElapsedSeconds / this.config.shakeDurationSeconds
            : 1,
        ),
      );
      const shakeStrength =
        this.config.shakeIntensity * Math.sin(Math.PI * shakeProgress);
      const offsetX = Math.max(
        -this.config.maxShakeOffset,
        Math.min(
          Math.sin(this.shakeElapsedSeconds * 46) * shakeStrength,
          this.config.maxShakeOffset,
        ),
      );
      const offsetY = Math.max(
        -this.config.maxShakeOffset,
        Math.min(
          Math.cos(this.shakeElapsedSeconds * 39) *
            shakeStrength *
            0.7,
          this.config.maxShakeOffset,
        ),
      );
      const zoomProgress =
        this.config.zoomDurationSeconds > 0
          ? 1 -
            this.zoomRemainingSeconds / this.config.zoomDurationSeconds
          : 0;
      const zoom =
        1 +
        (this.config.zoomEnabled
          ? this.config.zoomIntensity * Math.sin(Math.PI * zoomProgress)
          : 0);

      this.cameraTransform.offsetX = offsetX;
      this.cameraTransform.offsetY = offsetY;
      this.cameraTransform.zoom = Math.min(this.config.maxCameraZoom, zoom);
      return this.cameraTransform;
    }

    render(context) {
      if (this.damageFlashRemainingSeconds > 0) {
        const progress =
          this.damageFlashRemainingSeconds /
          this.config.damageFlashDurationSeconds;
        context.save();
        context.globalAlpha = this.config.damageFlashOpacity * progress;
        context.fillStyle = "#ef5364";
        context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        context.restore();
      }

      if (this.transitionActive) {
        const progress =
          this.transitionElapsedSeconds /
          this.config.transitionDurationSeconds;
        context.save();
        context.globalAlpha =
          this.config.transitionOpacity * Math.sin(Math.PI * progress);
        context.fillStyle = "#080d17";
        context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        context.restore();
      }
    }
  }

  class InputHandler {
    constructor(onEscape = () => {}) {
      this.keys = new Set();
      this.initialized = false;
      this.onEscape = onEscape;
      this.onKeyDown = this.handleKeyDown.bind(this);
      this.onKeyUp = this.handleKeyUp.bind(this);
      this.onBlur = this.clear.bind(this);
    }

    /** Start tracking keyboard input for future game controls. */
    initialize() {
      if (this.initialized) {
        return;
      }

      this.initialized = true;
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("keyup", this.onKeyUp);
      window.addEventListener("blur", this.onBlur);
    }

    handleKeyDown(event) {
      if (event.code === "Escape") {
        event.preventDefault();
        if (!event.repeat) {
          this.onEscape();
        }
        return;
      }

      if (SCROLL_KEYS.has(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
    }

    handleKeyUp(event) {
      if (SCROLL_KEYS.has(event.code)) {
        event.preventDefault();
      }
      this.keys.delete(event.code);
    }

    clear() {
      this.keys.clear();
    }
  }

  class GameStateManager {
    constructor(durationSeconds = GAMEPLAY_CONFIG.durationSeconds) {
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
        throw new RangeError("Game duration must be a positive finite number.");
      }

      this.state = GAME_STATES.MENU;
      this.durationSeconds = durationSeconds;
      this.elapsedSeconds = 0;
      this.remainingSeconds = durationSeconds;
      this.endReason = null;
      this.listeners = new Set();
    }

    subscribe(listener) {
      this.listeners.add(listener);
      listener(this);
      return () => this.listeners.delete(listener);
    }

    setState(nextState) {
      if (!Object.values(GAME_STATES).includes(nextState)) {
        throw new Error(`Unknown game state: "${nextState}".`);
      }
      if (this.state === nextState) {
        return;
      }

      this.state = nextState;
      this.notify();
    }

    start() {
      if (this.state === GAME_STATES.MENU) {
        this.setState(GAME_STATES.PLAYING);
      }
    }

    pause() {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      }
    }

    resume() {
      if (this.state === GAME_STATES.PAUSED) {
        this.setState(GAME_STATES.PLAYING);
      }
    }

    showMenu() {
      if (this.state !== GAME_STATES.GAME_OVER) {
        this.setState(GAME_STATES.MENU);
      }
    }

    reset() {
      this.elapsedSeconds = 0;
      this.remainingSeconds = this.durationSeconds;
      this.endReason = null;
      this.state = GAME_STATES.PLAYING;
      this.notify();
    }

    update(deltaSeconds, player) {
      if (this.state !== GAME_STATES.PLAYING) {
        return;
      }

      this.elapsedSeconds = Math.min(
        this.durationSeconds,
        this.elapsedSeconds + deltaSeconds,
      );
      this.remainingSeconds = Math.max(
        0,
        this.durationSeconds - this.elapsedSeconds,
      );
      if (this.remainingSeconds === 0) {
        this.endReason = GAME_END_REASONS.TIME_UP;
        this.setState(GAME_STATES.GAME_OVER);
      } else if (player.healthSystem.currentHealth === 0) {
        this.endReason = GAME_END_REASONS.PLAYER_DEFEATED;
        this.setState(GAME_STATES.GAME_OVER);
      }
    }

    notify() {
      for (const listener of this.listeners) {
        listener(this);
      }
    }
  }

  class ScoreSystem {
    constructor() {
      this.currentScore = 0;
      this.sessionHighScore = 0;
      this.bestScore = this.loadBestScore();
      this.awardedEnemies = new Set();
      this.awardedCollectibles = new Set();
      this.listeners = new Set();
    }

    subscribe(listener) {
      this.listeners.add(listener);
      listener(this);
      return () => this.listeners.delete(listener);
    }

    awardEnemyDefeat(enemy) {
      if (enemy.health > 0) {
        return 0;
      }
      return this.award(enemy, this.awardedEnemies);
    }

    awardCollectible(collectible) {
      if (!collectible.collected) {
        return 0;
      }
      return this.award(collectible, this.awardedCollectibles);
    }

    award(source, awardedSources) {
      if (awardedSources.has(source)) {
        return 0;
      }
      if (!Number.isSafeInteger(source.scoreValue) || source.scoreValue <= 0) {
        throw new RangeError("Score rewards must be positive integers.");
      }

      awardedSources.add(source);
      this.currentScore += source.scoreValue;
      this.sessionHighScore = Math.max(
        this.sessionHighScore,
        this.currentScore,
      );
      if (this.currentScore > this.bestScore) {
        this.bestScore = this.currentScore;
        this.saveBestScore();
      }
      this.notify();
      return source.scoreValue;
    }

    resetCurrentScore() {
      this.currentScore = 0;
      this.awardedEnemies.clear();
      this.awardedCollectibles.clear();
      this.notify();
    }

    loadBestScore() {
      try {
        const storedScore = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
        if (storedScore === null) {
          return 0;
        }

        const score = Number(storedScore);
        if (!Number.isSafeInteger(score) || score < 0) {
          console.error("Stored best score is invalid and was ignored.");
          return 0;
        }
        return score;
      } catch (error) {
        console.error("Unable to load the saved best score.", error);
        return 0;
      }
    }

    saveBestScore() {
      try {
        window.localStorage.setItem(
          BEST_SCORE_STORAGE_KEY,
          String(this.bestScore),
        );
      } catch (error) {
        console.error("Unable to save the best score.", error);
      }
    }

    notify() {
      for (const listener of this.listeners) {
        listener(this);
      }
    }
  }

  class HudRenderer {
    constructor({
      onPause,
      onMenu,
      onStart,
      onResume,
      onRestart,
      onMute,
      onVolume,
    }) {
      this.health = this.getElement("hud-health");
      this.healthFill = this.getElement("hud-health-fill");
      this.score = this.getElement("hud-score");
      this.sessionHighScore = this.getElement("hud-session-high");
      this.bestScore = this.getElement("hud-best-score");
      this.finalScore = this.getElement("overlay-final-score");
      this.overlaySessionHighScore = this.getElement(
        "overlay-session-high-score",
      );
      this.overlayScoreSummary = this.getElement("overlay-score-summary");
      this.time = this.getElement("hud-time");
      this.enemies = this.getElement("hud-enemies");
      this.playerStatus = this.getElement("hud-player-status");
      this.powerUpStatus = this.getElement("hud-power-up-status");
      this.stateLabel = this.getElement("hud-game-state");
      this.menuButton = this.getElement("hud-menu-button");
      this.pauseButton = this.getElement("hud-pause-button");
      this.overlay = this.getElement("game-state-overlay");
      this.overlayEyebrow = this.getElement("overlay-eyebrow");
      this.overlayTitle = this.getElement("overlay-title");
      this.overlayMessage = this.getElement("overlay-message");
      this.overlayStart = this.getElement("overlay-start-game");
      this.overlayResume = this.getElement("overlay-resume");
      this.overlayRestart = this.getElement("overlay-restart");
      this.soundMuteButton = this.getElement("sound-mute-button");
      this.soundVolume = this.getElement("sound-volume");

      this.menuButton.addEventListener("click", onMenu);
      this.pauseButton.addEventListener("click", onPause);
      this.overlayStart.addEventListener("click", onStart);
      this.overlayResume.addEventListener("click", onResume);
      this.overlayRestart.addEventListener("click", onRestart);
      this.soundMuteButton.addEventListener("click", onMute);
      this.soundVolume.addEventListener("input", () =>
        onVolume(Number(this.soundVolume.value) / 100),
      );
    }

    getElement(id) {
      const element = document.getElementById(id);
      if (!element) {
        throw new Error(`Required HUD element "#${id}" was not found.`);
      }
      return element;
    }

    /** Synchronize all HUD displays from the current game and entity data. */
    update(gameState, player, enemies, scoreSystem, powerUpSystem) {
      const healthSystem = player.healthSystem;
      this.setText(
        this.health,
        `${healthSystem.currentHealth}/${healthSystem.maxHealth}`,
      );
      const healthRatio =
        healthSystem.maxHealth > 0
          ? healthSystem.currentHealth / healthSystem.maxHealth
          : 0;
      const healthWidth = `${Math.min(1, Math.max(0, healthRatio)) * 100}%`;
      if (this.healthFill.style.width !== healthWidth) {
        this.healthFill.style.width = healthWidth;
      }
      this.setText(this.score, scoreSystem.currentScore.toLocaleString());
      this.setText(
        this.sessionHighScore,
        scoreSystem.sessionHighScore.toLocaleString(),
      );
      this.setText(this.bestScore, scoreSystem.bestScore.toLocaleString());
      this.setText(this.finalScore, scoreSystem.currentScore.toLocaleString());
      this.setText(
        this.overlaySessionHighScore,
        scoreSystem.sessionHighScore.toLocaleString(),
      );
      this.setText(this.time, this.formatTime(gameState.remainingSeconds));
      this.setText(this.enemies, String(enemies.length));
      this.setText(
        this.playerStatus,
        this.getPlayerStatus(gameState, player),
      );
      this.setText(
        this.powerUpStatus,
        this.getPowerUpStatus(powerUpSystem),
      );
      this.setText(this.stateLabel, gameState.state.replace("_", " "));

      const isPlaying = gameState.state === GAME_STATES.PLAYING;
      this.pauseButton.hidden =
        gameState.state === GAME_STATES.MENU ||
        gameState.state === GAME_STATES.GAME_OVER;
      this.pauseButton.textContent = isPlaying ? "Pause" : "Resume";
      this.menuButton.hidden =
        gameState.state === GAME_STATES.MENU ||
        gameState.state === GAME_STATES.GAME_OVER;
      this.overlay.hidden = isPlaying;
      this.updateOverlay(gameState.state, gameState.endReason);
    }

    setText(element, value) {
      if (element.textContent !== value) {
        element.textContent = value;
      }
    }

    updateSoundControls(soundManager) {
      this.setText(
        this.soundMuteButton,
        soundManager.muted ? "Sound Off" : "Sound On",
      );
      this.soundMuteButton.setAttribute(
        "aria-pressed",
        String(soundManager.muted),
      );
      this.soundMuteButton.setAttribute(
        "aria-label",
        soundManager.muted ? "Unmute sound" : "Mute sound",
      );
      const volumePercent = String(Math.round(soundManager.volume * 100));
      if (this.soundVolume.value !== volumePercent) {
        this.soundVolume.value = volumePercent;
      }
    }

    getPlayerStatus(gameState, player) {
      if (player.healthSystem.currentHealth === 0) {
        return "DEFEATED";
      }
      if (gameState.state === GAME_STATES.PAUSED) {
        return "PAUSED";
      }
      if (gameState.state === GAME_STATES.MENU) {
        return "READY";
      }
      if (gameState.state === GAME_STATES.GAME_OVER) {
        return "COMPLETE";
      }
      if (player.healthSystem.isInvulnerable) {
        return "INVULNERABLE";
      }
      return player.movementDirection === "idle" ? "IDLE" : "MOVING";
    }

    getPowerUpStatus(powerUpSystem) {
      let status = "";
      for (const [type, effect] of powerUpSystem.activeEffects) {
        if (status) {
          status += " · ";
        }
        status += `${POWER_UP_CONFIG[type].label} ${Math.ceil(
          effect.remainingSeconds,
        )}s`;
      }
      return status || "No active effects";
    }

    formatTime(seconds) {
      const totalSeconds = Math.max(0, Math.ceil(seconds));
      const minutes = Math.floor(totalSeconds / 60);
      const remainder = totalSeconds % 60;
      return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    }

    updateOverlay(state, endReason) {
      const copy =
        state === GAME_STATES.GAME_OVER
          ? endReason === GAME_END_REASONS.TIME_UP
            ? OVERLAY_COPY.TIME_UP
            : OVERLAY_COPY.PLAYER_DEFEATED
          : OVERLAY_COPY[state];
      if (!copy) {
        return;
      }

      this.setText(this.overlayEyebrow, copy.eyebrow);
      this.setText(this.overlayTitle, copy.title);
      this.setText(this.overlayMessage, copy.message);
      this.overlayStart.hidden = state !== GAME_STATES.MENU;
      this.overlayResume.hidden = state !== GAME_STATES.PAUSED;
      this.overlayRestart.hidden =
        state !== GAME_STATES.PAUSED &&
        state !== GAME_STATES.GAME_OVER;
      this.overlayScoreSummary.hidden = state !== GAME_STATES.GAME_OVER;
    }
  }

  class ScorePopup {
    constructor(x, y, points) {
      this.x = x;
      this.y = y;
      this.points = points;
      this.duration = 1.15;
      this.elapsed = 0;
    }

    update(deltaSeconds) {
      this.elapsed += deltaSeconds;
    }

    render(context) {
      const progress = this.elapsed / this.duration;
      const opacity = Math.max(0, 1 - progress);
      if (opacity === 0) {
        return;
      }

      const label = `+${this.points}`;
      const popupY = this.y - this.elapsed * 30;
      context.save();
      context.globalAlpha = opacity;
      context.font = '700 17px "Segoe UI", sans-serif';
      context.textAlign = "center";
      context.textBaseline = "middle";
      const width = context.measureText(label).width + 20;
      context.fillStyle = "rgba(12, 24, 32, 0.88)";
      context.strokeStyle = "rgba(245, 214, 137, 0.8)";
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(this.x - width / 2, popupY - 13, width, 26, 8);
      context.fill();
      context.stroke();
      context.fillStyle = "#ffe6a3";
      context.fillText(label, this.x, popupY);
      context.restore();
    }
  }

  class ScorePopupManager {
    constructor() {
      this.popups = [];
    }

    spawn(x, y, points) {
      this.popups.push(new ScorePopup(x, y, points));
    }

    update(deltaSeconds) {
      let activeCount = 0;
      for (let index = 0; index < this.popups.length; index += 1) {
        const popup = this.popups[index];
        popup.update(deltaSeconds);
        if (popup.elapsed < popup.duration) {
          this.popups[activeCount] = popup;
          activeCount += 1;
        }
      }
      this.popups.length = activeCount;
    }

    render(context) {
      for (const popup of this.popups) {
        popup.render(context);
      }
    }

    clear() {
      this.popups = [];
    }
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.backgroundCanvas = document.createElement("canvas");
      this.backgroundContext = this.backgroundCanvas.getContext("2d");
      this.backgroundCached = false;
      this.width = LOGICAL_WIDTH;
      this.height = LOGICAL_HEIGHT;

      if (!this.context) {
        throw new Error("Unable to initialize the 2D canvas context.");
      }
      if (!this.backgroundContext) {
        throw new Error("Unable to initialize the background canvas context.");
      }

      this.initialized = false;
      this.resize = this.resize.bind(this);
    }

    /** Match the backing resolution to the displayed size without changing logical coordinates. */
    initialize() {
      if (this.initialized) {
        return;
      }

      this.initialized = true;
      window.addEventListener("resize", this.resize);
      this.resize();
    }

    resize() {
      const pixelRatio = window.devicePixelRatio || 1;
      const bounds = this.canvas.getBoundingClientRect();

      if (bounds.width === 0 || bounds.height === 0) {
        return;
      }

      const backingWidth = Math.round(bounds.width * pixelRatio);
      const backingHeight = Math.round(bounds.height * pixelRatio);
      if (
        this.canvas.width !== backingWidth ||
        this.canvas.height !== backingHeight
      ) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }
      this.context.setTransform(
        backingWidth / LOGICAL_WIDTH,
        0,
        0,
        backingHeight / LOGICAL_HEIGHT,
        0,
        0,
      );
      this.cacheBackground(pixelRatio);
    }

    cacheBackground(pixelRatio) {
      const cacheWidth = Math.round(LOGICAL_WIDTH * pixelRatio);
      const cacheHeight = Math.round(LOGICAL_HEIGHT * pixelRatio);
      if (
        this.backgroundCached &&
        this.backgroundCanvas.width === cacheWidth &&
        this.backgroundCanvas.height === cacheHeight
      ) {
        return;
      }

      this.backgroundCanvas.width = cacheWidth;
      this.backgroundCanvas.height = cacheHeight;
      this.backgroundContext.setTransform(
        cacheWidth / LOGICAL_WIDTH,
        0,
        0,
        cacheHeight / LOGICAL_HEIGHT,
        0,
        0,
      );
      this.renderBackground(this.backgroundContext);
      this.backgroundCached = true;
    }

    /** Render the complete static environment behind future game objects. */
    render(
      player,
      enemies,
      collectibles,
      powerUps,
      collisionSystem,
      debugMode,
      scorePopups,
      collectionEffects,
      powerUpFeedback,
      particles,
      screenEffects,
    ) {
      const camera = screenEffects.getCameraTransform();
      this.context.save();
      this.context.fillStyle = BACKGROUND_COLOR;
      this.context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.context.restore();
      this.context.save();
      this.context.translate(
        LOGICAL_WIDTH / 2 + camera.offsetX,
        LOGICAL_HEIGHT / 2 + camera.offsetY,
      );
      this.context.scale(camera.zoom, camera.zoom);
      this.context.translate(-LOGICAL_WIDTH / 2, -LOGICAL_HEIGHT / 2);

      this.context.drawImage(
        this.backgroundCanvas,
        0,
        0,
        LOGICAL_WIDTH,
        LOGICAL_HEIGHT,
      );
      for (const enemy of enemies) {
        enemy.render(this.context);
      }
      for (const collectible of collectibles) {
        collectible.render(this.context);
      }
      for (const powerUp of powerUps) {
        powerUp.render(this.context);
      }
      player.render(this.context);

      if (debugMode) {
        this.renderCollisionDebug(collisionSystem);
      }
      scorePopups.render(this.context);
      collectionEffects.render(this.context);
      powerUpFeedback.render(this.context);
      particles.render(this.context);
      this.context.restore();
      screenEffects.render(this.context);
    }

    renderCollisionDebug(collisionSystem) {
      const context = this.context;
      context.save();
      context.lineWidth = 2;
      context.setLineDash([6, 4]);
      context.strokeStyle = "#56f0a2";
      const playerBounds = collisionSystem.playerBounds;
      context.strokeRect(
        playerBounds.x,
        playerBounds.y,
        playerBounds.width,
        playerBounds.height,
      );

      for (const { enemy, bounds } of collisionSystem.enemyBounds) {
        context.strokeStyle = collisionSystem.collidingEnemies.has(enemy)
          ? "#ff5d70"
          : "#ffd166";
        context.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
      }
      context.restore();
    }

    /** Draw layered sky, distant scenery, platforms, and foreground details. */
    renderBackground(context) {
      const sky = context.createLinearGradient(0, 0, 0, this.height);
      sky.addColorStop(0, "#111a33");
      sky.addColorStop(0.52, "#293a5a");
      sky.addColorStop(1, "#71808a");
      context.fillStyle = sky;
      context.fillRect(0, 0, this.width, this.height);

      drawStars(context);
      drawAurora(context);
      drawSun(context);
      drawCloud(context, 180, 170, 0.9);
      drawCloud(context, 670, 125, 0.68);
      drawCloud(context, 1100, 215, 0.82);
      drawMountainRange(context);
      drawFarHills(context);
      drawPineTree(context, 38, 544, 1.08, "#20364a");
      drawPineTree(context, 163, 552, 0.8, "#20364a");
      drawPineTree(context, 1095, 550, 0.88, "#20364a");
      drawPineTree(context, 1235, 542, 1.12, "#20364a");
      drawGround(context);

      drawPlatform(context, 105, 474, 245, 34);
      drawPlatform(context, 424, 402, 210, 32);
      drawPlatform(context, 737, 475, 230, 34);
      drawPlatform(context, 1018, 366, 170, 32);

      drawPineTree(context, 55, 589, 0.68, "#172d32");
      drawPineTree(context, 1220, 579, 0.76, "#172d32");
      drawCrystal(context, 382, 573, 1);
      drawCrystal(context, 943, 580, 0.78);
      drawRock(context, 250, 592, 1.1);
      drawRock(context, 1060, 579, 0.85);
      drawGrass(context, 175, 588);
      drawGrass(context, 335, 589);
      drawGrass(context, 680, 590);
      drawGrass(context, 870, 585);
      drawGrass(context, 1134, 578);
      drawFireflies(context);
    }
  }

  function drawStars(context) {
    const stars = [
      [75, 74, 1.5], [170, 48, 1], [298, 104, 1.3], [390, 58, 1],
      [514, 90, 1.6], [605, 45, 1], [744, 67, 1.3], [844, 113, 1],
      [1160, 57, 1.5], [1210, 117, 1], [923, 42, 1], [48, 205, 1],
      [528, 181, 1], [803, 205, 1.4], [1240, 263, 1],
    ];

    context.save();
    context.fillStyle = "#d9ecf4";
    for (const [x, y, radius] of stars) {
      context.globalAlpha = 0.45 + ((x + y) % 4) * 0.12;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawAurora(context) {
    const glow = context.createLinearGradient(130, 120, 1100, 340);
    glow.addColorStop(0, "rgba(91, 220, 196, 0)");
    glow.addColorStop(0.48, "rgba(91, 220, 196, 0.16)");
    glow.addColorStop(1, "rgba(122, 173, 232, 0)");

    context.save();
    context.strokeStyle = glow;
    context.lineWidth = 34;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(70, 260);
    context.bezierCurveTo(340, 90, 590, 322, 870, 174);
    context.bezierCurveTo(1000, 110, 1115, 142, 1220, 104);
    context.stroke();
    context.restore();
  }

  function drawSun(context) {
    const halo = context.createRadialGradient(992, 215, 12, 992, 215, 158);
    halo.addColorStop(0, "rgba(255, 207, 142, 0.35)");
    halo.addColorStop(1, "rgba(255, 207, 142, 0)");
    context.fillStyle = halo;
    context.fillRect(820, 43, 344, 344);

    const sun = context.createLinearGradient(0, 143, 0, 287);
    sun.addColorStop(0, "#ffe8b6");
    sun.addColorStop(1, "#f2a879");
    context.fillStyle = sun;
    context.beginPath();
    context.arc(992, 215, 62, 0, Math.PI * 2);
    context.fill();
  }

  function drawCloud(context, x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "rgba(201, 220, 226, 0.12)";
    context.beginPath();
    context.moveTo(-78, 8);
    context.bezierCurveTo(-88, -10, -70, -26, -48, -22);
    context.bezierCurveTo(-38, -54, 6, -55, 19, -25);
    context.bezierCurveTo(48, -40, 73, -20, 72, 2);
    context.bezierCurveTo(91, 4, 97, 23, 80, 31);
    context.lineTo(-64, 31);
    context.bezierCurveTo(-81, 29, -87, 18, -78, 8);
    context.fill();
    context.restore();
  }

  function drawMountainRange(context) {
    context.fillStyle = "#30445e";
    context.beginPath();
    context.moveTo(0, 456);
    context.lineTo(116, 345);
    context.lineTo(204, 430);
    context.lineTo(329, 309);
    context.lineTo(454, 440);
    context.lineTo(575, 351);
    context.lineTo(706, 453);
    context.lineTo(834, 327);
    context.lineTo(967, 441);
    context.lineTo(1084, 316);
    context.lineTo(1200, 431);
    context.lineTo(1280, 370);
    context.lineTo(1280, 575);
    context.lineTo(0, 575);
    context.closePath();
    context.fill();

    context.fillStyle = "rgba(198, 215, 219, 0.44)";
    context.beginPath();
    context.moveTo(116, 345);
    context.lineTo(91, 369);
    context.lineTo(116, 360);
    context.lineTo(137, 374);
    context.closePath();
    context.moveTo(329, 309);
    context.lineTo(297, 340);
    context.lineTo(326, 328);
    context.lineTo(351, 342);
    context.closePath();
    context.moveTo(834, 327);
    context.lineTo(802, 359);
    context.lineTo(833, 345);
    context.lineTo(860, 364);
    context.closePath();
    context.moveTo(1084, 316);
    context.lineTo(1053, 349);
    context.lineTo(1081, 335);
    context.lineTo(1110, 354);
    context.closePath();
    context.fill();

    context.fillStyle = "#263d50";
    context.beginPath();
    context.moveTo(0, 487);
    context.bezierCurveTo(195, 412, 310, 485, 470, 455);
    context.bezierCurveTo(682, 416, 764, 477, 934, 442);
    context.bezierCurveTo(1088, 411, 1172, 464, 1280, 431);
    context.lineTo(1280, 594);
    context.lineTo(0, 594);
    context.closePath();
    context.fill();
  }

  function drawFarHills(context) {
    const hills = context.createLinearGradient(0, 438, 0, 620);
    hills.addColorStop(0, "#355b60");
    hills.addColorStop(1, "#24434d");
    context.fillStyle = hills;
    context.beginPath();
    context.moveTo(0, 524);
    context.bezierCurveTo(147, 465, 252, 486, 382, 527);
    context.bezierCurveTo(514, 569, 650, 491, 781, 507);
    context.bezierCurveTo(960, 529, 1068, 452, 1280, 500);
    context.lineTo(1280, 620);
    context.lineTo(0, 620);
    context.closePath();
    context.fill();
  }

  function drawPineTree(context, x, baseY, scale, color) {
    context.save();
    context.translate(x, baseY);
    context.scale(scale, scale);
    context.fillStyle = "#533e39";
    context.fillRect(-4, -26, 8, 28);
    context.fillStyle = color;

    for (let tier = 0; tier < 3; tier += 1) {
      const top = -94 + tier * 28;
      const halfWidth = 31 - tier * 5;
      context.beginPath();
      context.moveTo(0, top);
      context.lineTo(halfWidth, top + 44);
      context.lineTo(-halfWidth, top + 44);
      context.closePath();
      context.fill();
    }

    context.restore();
  }

  function drawGround(context) {
    const ground = context.createLinearGradient(0, 558, 0, 720);
    ground.addColorStop(0, "#284b46");
    ground.addColorStop(0.18, "#203d3c");
    ground.addColorStop(1, "#14272f");
    context.fillStyle = ground;
    context.beginPath();
    context.moveTo(0, 581);
    context.bezierCurveTo(172, 568, 256, 590, 412, 578);
    context.bezierCurveTo(571, 566, 715, 597, 860, 579);
    context.bezierCurveTo(1032, 557, 1158, 574, 1280, 556);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();

    context.strokeStyle = "#659078";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 581);
    context.bezierCurveTo(172, 568, 256, 590, 412, 578);
    context.bezierCurveTo(571, 566, 715, 597, 860, 579);
    context.bezierCurveTo(1032, 557, 1158, 574, 1280, 556);
    context.stroke();
  }

  function drawPlatform(context, x, y, width, height) {
    context.save();
    context.shadowColor = "rgba(8, 16, 25, 0.4)";
    context.shadowBlur = 12;
    context.shadowOffsetY = 8;
    context.fillStyle = "#1a3039";
    context.fillRect(x, y + 8, width, height);
    context.restore();

    const face = context.createLinearGradient(x, y + 8, x, y + height);
    face.addColorStop(0, "#426c69");
    face.addColorStop(1, "#25434a");
    context.fillStyle = face;
    context.fillRect(x, y + 9, width, height - 9);

    context.fillStyle = "#a5c6a0";
    context.fillRect(x, y, width, 9);
    context.fillStyle = "#d1d8a4";
    context.fillRect(x + 8, y + 2, width - 16, 2);

    context.fillStyle = "rgba(15, 30, 37, 0.42)";
    for (let detailX = x + 17; detailX < x + width - 8; detailX += 32) {
      context.fillRect(detailX, y + 16, 12, 3);
    }
    context.fillStyle = "#b5c58d";
    context.fillRect(x + 12, y + height - 5, 4, 2);
    context.fillRect(x + width - 16, y + height - 5, 4, 2);
  }

  function drawCrystal(context, x, baseY, scale) {
    context.save();
    context.translate(x, baseY);
    context.scale(scale, scale);
    const glow = context.createRadialGradient(0, -26, 2, 0, -26, 50);
    glow.addColorStop(0, "rgba(110, 231, 210, 0.24)");
    glow.addColorStop(1, "rgba(110, 231, 210, 0)");
    context.fillStyle = glow;
    context.fillRect(-52, -78, 104, 104);

    context.fillStyle = "#5dd7c1";
    context.beginPath();
    context.moveTo(0, -62);
    context.lineTo(16, -29);
    context.lineTo(8, 0);
    context.lineTo(-11, 0);
    context.lineTo(-17, -34);
    context.closePath();
    context.fill();
    context.fillStyle = "#b2ffe4";
    context.beginPath();
    context.moveTo(0, -62);
    context.lineTo(2, -28);
    context.lineTo(-11, 0);
    context.lineTo(-17, -34);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawRock(context, x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "#172d35";
    context.beginPath();
    context.moveTo(-29, 0);
    context.lineTo(-22, -19);
    context.lineTo(-7, -27);
    context.lineTo(12, -22);
    context.lineTo(27, -8);
    context.lineTo(31, 0);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(135, 174, 151, 0.48)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-17, -12);
    context.lineTo(-6, -20);
    context.lineTo(4, -18);
    context.stroke();
    context.restore();
  }

  function drawGrass(context, x, y) {
    context.save();
    context.strokeStyle = "#8aae79";
    context.lineWidth = 3;
    context.lineCap = "round";
    for (let blade = -1; blade <= 1; blade += 1) {
      context.beginPath();
      context.moveTo(x + blade * 6, y);
      context.quadraticCurveTo(
        x + blade * 10,
        y - 10 - Math.abs(blade) * 2,
        x + blade * 15,
        y - 18 + Math.abs(blade) * 5,
      );
      context.stroke();
    }
    context.restore();
  }

  function drawFireflies(context) {
    const fireflies = [
      [201, 535], [276, 441], [378, 500], [651, 346],
      [704, 525], [980, 420], [1145, 493], [1192, 332],
    ];
    context.save();
    context.fillStyle = "#ffe5a0";
    for (const [x, y] of fireflies) {
      context.shadowColor = "#f4d988";
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(x, y, 2.2, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function getAABB(entity, bounds = {}) {
    bounds.x = entity.x + entity.hitbox.offsetX;
    bounds.y = entity.y + entity.hitbox.offsetY;
    bounds.width = entity.hitbox.width;
    bounds.height = entity.hitbox.height;
    return bounds;
  }

  function boundsIntersect(first, second) {
    return (
      first.x < second.x + second.width &&
      first.x + first.width > second.x &&
      first.y < second.y + second.height &&
      first.y + first.height > second.y
    );
  }

  function hitboxesIntersect(first, second) {
    const firstX = first.x + first.hitbox.offsetX;
    const firstY = first.y + first.hitbox.offsetY;
    const secondX = second.x + second.hitbox.offsetX;
    const secondY = second.y + second.hitbox.offsetY;
    return (
      firstX < secondX + second.hitbox.width &&
      firstX + first.hitbox.width > secondX &&
      firstY < secondY + second.hitbox.height &&
      firstY + first.hitbox.height > secondY
    );
  }

  class CollisionSystem {
    constructor() {
      this.playerBounds = { x: 0, y: 0, width: 0, height: 0 };
      this.enemyBounds = [];
      this.collidingEnemies = new Set();
      this.contacts = [];
    }

    /** Calculate each hitbox once and cache all player/enemy collisions. */
    update(player, enemies) {
      getAABB(player, this.playerBounds);
      this.collidingEnemies.clear();
      this.contacts.length = 0;

      for (let index = 0; index < enemies.length; index += 1) {
        const enemy = enemies[index];
        let record = this.enemyBounds[index];
        if (!record) {
          record = {
            enemy,
            bounds: { x: 0, y: 0, width: 0, height: 0 },
            contact: { enemy, separationX: 0, separationY: 0 },
          };
          this.enemyBounds[index] = record;
        }
        record.enemy = enemy;
        const bounds = getAABB(enemy, record.bounds);
        const contact = record.contact;
        contact.enemy = enemy;
        if (!boundsIntersect(this.playerBounds, bounds)) {
          continue;
        }

        const spriteOverlapX =
          Math.min(player.x + player.width, enemy.x + enemy.width) -
          Math.max(player.x, enemy.x);
        const spriteOverlapY =
          Math.min(player.y + player.height, enemy.y + enemy.height) -
          Math.max(player.y, enemy.y);
        const resolveOnX = spriteOverlapX <= spriteOverlapY;
        const playerCenterX = player.x + player.width / 2;
        const playerCenterY = player.y + player.height / 2;
        const enemyCenterX = enemy.x + enemy.width / 2;
        const enemyCenterY = enemy.y + enemy.height / 2;
        const direction = resolveOnX
          ? playerCenterX < enemyCenterX
            ? -1
            : 1
          : playerCenterY < enemyCenterY
            ? -1
            : 1;

        this.collidingEnemies.add(enemy);
        contact.separationX = resolveOnX
          ? direction * (spriteOverlapX + 0.5)
          : 0;
        contact.separationY = resolveOnX
          ? 0
          : direction * (spriteOverlapY + 0.5);
        this.contacts.push(contact);
      }
      this.enemyBounds.length = enemies.length;
    }
  }

  class CollisionResponseSystem {
    constructor() {
      this.activeContacts = new Set();
      this.currentContacts = new Set();
      this.events = [];
      this.elapsedSeconds = 0;
    }

    /** Resolve cached contacts and delegate damage to the player's health system. */
    update(player, collisionSystem, deltaSeconds) {
      this.elapsedSeconds += deltaSeconds;

      const currentContacts = this.currentContacts;
      currentContacts.clear();
      let contactStarted = false;
      for (const contact of collisionSystem.contacts) {
        currentContacts.add(contact.enemy);
        if (!this.activeContacts.has(contact.enemy)) {
          this.recordEvent("contact", contact.enemy);
          contactStarted = true;
        }

        player.x = Math.max(
          0,
          Math.min(player.x + contact.separationX, LOGICAL_WIDTH - player.width),
        );
        player.y = Math.max(
          0,
          Math.min(player.y + contact.separationY, LOGICAL_HEIGHT - player.height),
        );
      }

      let damageApplied = false;
      if (
        collisionSystem.contacts.length > 0 &&
        player.healthSystem.applyDamage(
          GAMEPLAY_CONFIG.player.collisionDamage,
        )
      ) {
        const enemy = collisionSystem.contacts[0].enemy;
        this.recordEvent("player-hit", enemy);
        damageApplied = true;
      }

      this.currentContacts = this.activeContacts;
      this.currentContacts.clear();
      this.activeContacts = currentContacts;
      getAABB(player, collisionSystem.playerBounds);
      return contactStarted || damageApplied;
    }

    recordEvent(type, enemy) {
      this.events.push({ type, enemy, time: this.elapsedSeconds });
      if (this.events.length > 100) {
        this.events.shift();
      }
    }
  }

  class Collectible {
    constructor(x, y, type) {
      const designs = {
        coin: {
          width: 30,
          height: 30,
          hitbox: { offsetX: 4, offsetY: 4, width: 22, height: 22 },
          color: "#f5ca68",
        },
        crystal: {
          width: 30,
          height: 38,
          hitbox: { offsetX: 6, offsetY: 5, width: 18, height: 28 },
          color: "#73e3d0",
        },
        potion: {
          width: 30,
          height: 36,
          hitbox: { offsetX: 5, offsetY: 4, width: 20, height: 30 },
          color: "#ff899b",
        },
      };
      const design = designs[type];
      if (!design) {
        throw new Error(`Unknown collectible type: "${type}".`);
      }

      this.x = Math.max(0, Math.min(x, LOGICAL_WIDTH - design.width));
      this.y = Math.max(0, Math.min(y, LOGICAL_HEIGHT - design.height));
      this.type = type;
      this.width = design.width;
      this.height = design.height;
      this.scoreValue = GAMEPLAY_CONFIG.collectibles.scoreValues[type];
      this.hitbox = { ...design.hitbox };
      this.color = design.color;
      this.collected = false;
      this.elapsedSeconds = 0;
    }

    update(deltaSeconds) {
      this.elapsedSeconds += deltaSeconds;
    }

    render(context) {
      const bob = Math.sin(this.elapsedSeconds * 3.2) * 2.5;
      context.save();
      context.translate(this.x, this.y + bob);

      if (this.type === "coin") {
        this.drawCoin(context);
      } else if (this.type === "crystal") {
        this.drawCrystal(context);
      } else {
        this.drawPotion(context);
      }

      context.restore();
    }

    drawCoin(context) {
      const glow = context.createRadialGradient(15, 15, 2, 15, 15, 22);
      glow.addColorStop(0, "rgba(255, 216, 112, 0.3)");
      glow.addColorStop(1, "rgba(255, 216, 112, 0)");
      context.fillStyle = glow;
      context.fillRect(-7, -7, 44, 44);

      const coin = context.createLinearGradient(4, 4, 25, 26);
      coin.addColorStop(0, "#fff0a1");
      coin.addColorStop(0.5, "#f1b94f");
      coin.addColorStop(1, "#c77b3f");
      context.fillStyle = coin;
      context.strokeStyle = "#ffe5a0";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(15, 15, 11, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.strokeStyle = "#a9673e";
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(15, 15, 4, 7, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = "#fff4c2";
      context.beginPath();
      context.arc(11, 9, 2, 0, Math.PI * 2);
      context.fill();
    }

    drawCrystal(context) {
      const glow = context.createRadialGradient(15, 19, 2, 15, 19, 25);
      glow.addColorStop(0, "rgba(115, 227, 208, 0.3)");
      glow.addColorStop(1, "rgba(115, 227, 208, 0)");
      context.fillStyle = glow;
      context.fillRect(-8, -5, 46, 48);

      context.fillStyle = "#56c9bd";
      context.strokeStyle = "#b8ffdf";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(15, 2);
      context.lineTo(26, 13);
      context.lineTo(21, 33);
      context.lineTo(9, 36);
      context.lineTo(4, 16);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#d1ffe3";
      context.beginPath();
      context.moveTo(15, 2);
      context.lineTo(15, 17);
      context.lineTo(9, 36);
      context.lineTo(4, 16);
      context.closePath();
      context.fill();
    }

    drawPotion(context) {
      context.fillStyle = "#a75d55";
      context.beginPath();
      context.roundRect(11, 2, 8, 7, 2);
      context.fill();
      context.fillStyle = "#e7c68b";
      context.fillRect(10, 7, 10, 3);

      const glass = context.createLinearGradient(5, 10, 26, 33);
      glass.addColorStop(0, "#fff0d4");
      glass.addColorStop(0.25, "#ff9ba5");
      glass.addColorStop(1, "#bd5576");
      context.fillStyle = glass;
      context.strokeStyle = "#ffd1b2";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(11, 10);
      context.lineTo(19, 10);
      context.lineTo(19, 15);
      context.quadraticCurveTo(27, 21, 25, 29);
      context.quadraticCurveTo(24, 35, 15, 35);
      context.quadraticCurveTo(6, 35, 5, 29);
      context.quadraticCurveTo(3, 21, 11, 15);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "rgba(255, 232, 199, 0.75)";
      context.beginPath();
      context.ellipse(10, 23, 2, 5, -0.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  class CollectionEffect {
    constructor(x, y, color) {
      this.x = x;
      this.y = y;
      this.color = color;
      this.elapsedSeconds = 0;
      this.durationSeconds = 0.48;
    }

    update(deltaSeconds) {
      this.elapsedSeconds += deltaSeconds;
    }

    render(context) {
      const progress = this.elapsedSeconds / this.durationSeconds;
      if (progress >= 1) {
        return;
      }

      context.save();
      context.globalAlpha = 1 - progress;
      context.strokeStyle = this.color;
      context.fillStyle = "#fff0bd";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(this.x, this.y, 5 + progress * 24, 0, Math.PI * 2);
      context.stroke();

      for (let particle = 0; particle < 8; particle += 1) {
        const angle = (particle / 8) * Math.PI * 2;
        const distance = 7 + progress * 24;
        context.beginPath();
        context.arc(
          this.x + Math.cos(angle) * distance,
          this.y + Math.sin(angle) * distance,
          3 * (1 - progress),
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      context.restore();
    }
  }

  class CollectionEffectManager {
    constructor() {
      this.effects = [];
    }

    spawn(x, y, color) {
      this.effects.push(new CollectionEffect(x, y, color));
    }

    update(deltaSeconds) {
      let activeCount = 0;
      for (let index = 0; index < this.effects.length; index += 1) {
        const effect = this.effects[index];
        effect.update(deltaSeconds);
        if (effect.elapsedSeconds < effect.durationSeconds) {
          this.effects[activeCount] = effect;
          activeCount += 1;
        }
      }
      this.effects.length = activeCount;
    }

    render(context) {
      for (const effect of this.effects) {
        effect.render(context);
      }
    }

    clear() {
      this.effects = [];
    }
  }

  class Particle {
    constructor(
      x,
      y,
      velocityX,
      velocityY,
      gravity,
      lifetimeSeconds,
      size,
      opacity,
      color,
    ) {
      this.reset(
        x,
        y,
        velocityX,
        velocityY,
        gravity,
        lifetimeSeconds,
        size,
        opacity,
        color,
      );
    }

    reset(
      x,
      y,
      velocityX,
      velocityY,
      gravity,
      lifetimeSeconds,
      size,
      opacity,
      color,
    ) {
      this.x = x;
      this.y = y;
      this.velocityX = velocityX;
      this.velocityY = velocityY;
      this.gravity = gravity;
      this.lifetimeSeconds = lifetimeSeconds;
      this.elapsedSeconds = 0;
      this.size = size;
      this.opacity = opacity;
      this.color = color;
    }

    update(deltaSeconds) {
      this.x += this.velocityX * deltaSeconds;
      this.y += this.velocityY * deltaSeconds;
      this.velocityY += this.gravity * deltaSeconds;
      this.elapsedSeconds += deltaSeconds;
    }

    render(context) {
      const progress = Math.min(
        1,
        this.elapsedSeconds / this.lifetimeSeconds,
      );
      const opacity = this.opacity * (1 - progress);
      const size = this.size * (1 - progress * 0.7);
      if (opacity <= 0 || size <= 0) {
        return;
      }

      context.globalAlpha = opacity;
      context.fillStyle = this.color;
      context.beginPath();
      context.arc(this.x, this.y, size, 0, Math.PI * 2);
      context.fill();
    }
  }

  class ParticleSystem {
    constructor({ maxParticles = PARTICLE_SYSTEM_CONFIG.maxParticles } = {}) {
      if (!Number.isInteger(maxParticles) || maxParticles < 1) {
        throw new RangeError("Particle limit must be a positive integer.");
      }

      this.maxParticles = maxParticles;
      this.particles = [];
      this.pool = [];
    }

    spawn(type, x, y, options = {}) {
      const effect = PARTICLE_SYSTEM_CONFIG.effects[type];
      if (!effect) {
        throw new Error(`Unknown particle effect: "${type}".`);
      }
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new RangeError("Particle positions must be finite numbers.");
      }

      const count = options.count === undefined ? effect.count : options.count;
      if (!Number.isInteger(count) || count < 0) {
        throw new RangeError("Particle count must be a non-negative integer.");
      }
      const opacity = options.opacity === undefined ? 0.92 : options.opacity;
      if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
        throw new RangeError("Particle opacity must be between 0 and 1.");
      }

      const spawnCount = Math.min(count, this.maxParticles);
      const overflow = this.particles.length + spawnCount - this.maxParticles;
      if (overflow > 0) {
        for (let index = 0; index < overflow; index += 1) {
          this.pool.push(this.particles[index]);
        }
        this.particles.copyWithin(0, overflow);
        this.particles.length -= overflow;
      }

      for (let index = 0; index < spawnCount; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed =
          effect.minSpeed +
          Math.random() * (effect.maxSpeed - effect.minSpeed);
        const lifetimeSeconds =
          effect.minLifetime +
          Math.random() * (effect.maxLifetime - effect.minLifetime);
        const size =
          effect.minSize + Math.random() * (effect.maxSize - effect.minSize);
        const velocityX = Math.cos(angle) * speed;
        const velocityY = Math.sin(angle) * speed;
        const color = options.color || effect.color;
        let particle = this.pool.pop();
        if (particle) {
          particle.reset(
            x,
            y,
            velocityX,
            velocityY,
            effect.gravity,
            lifetimeSeconds,
            size,
            opacity,
            color,
          );
        } else {
          particle = new Particle(
            x,
            y,
            velocityX,
            velocityY,
            effect.gravity,
            lifetimeSeconds,
            size,
            opacity,
            color,
          );
        }
        this.particles.push(particle);
      }

      return spawnCount;
    }

    update(deltaSeconds) {
      let activeCount = 0;
      for (let index = 0; index < this.particles.length; index += 1) {
        const particle = this.particles[index];
        particle.update(deltaSeconds);
        if (particle.elapsedSeconds < particle.lifetimeSeconds) {
          this.particles[activeCount] = particle;
          activeCount += 1;
        } else if (this.pool.length < this.maxParticles) {
          this.pool.push(particle);
        }
      }
      this.particles.length = activeCount;
    }

    render(context) {
      if (this.particles.length === 0) {
        return;
      }

      context.save();
      for (const particle of this.particles) {
        particle.render(context);
      }
      context.restore();
    }

    clear() {
      for (const particle of this.particles) {
        if (this.pool.length < this.maxParticles) {
          this.pool.push(particle);
        }
      }
      this.particles.length = 0;
    }
  }

  class PowerUp {
    constructor(x, y, type) {
      const config = POWER_UP_CONFIG[type];
      if (!config) {
        throw new Error(`Unknown power-up type: "${type}".`);
      }

      this.x = Math.max(0, Math.min(x, LOGICAL_WIDTH - 34));
      this.y = Math.max(0, Math.min(y, LOGICAL_HEIGHT - 40));
      this.width = 34;
      this.height = 40;
      this.type = type;
      this.durationSeconds = config.durationSeconds;
      this.color = config.color;
      this.hitbox = { offsetX: 5, offsetY: 6, width: 24, height: 28 };
      this.elapsedSeconds = 0;
      this.collected = false;
    }

    update(deltaSeconds) {
      this.elapsedSeconds += deltaSeconds;
    }

    render(context) {
      const bob = Math.sin(this.elapsedSeconds * 3.4) * 2.5;
      context.save();
      context.translate(this.x, this.y + bob);

      const glow = context.createRadialGradient(17, 20, 2, 17, 20, 28);
      glow.addColorStop(0, `${this.color}66`);
      glow.addColorStop(1, `${this.color}00`);
      context.fillStyle = glow;
      context.fillRect(-10, -8, 54, 56);

      if (this.type === "health") {
        this.drawHealth(context);
      } else if (this.type === "speed") {
        this.drawSpeed(context);
      } else {
        this.drawInvulnerability(context);
      }
      context.restore();
    }

    drawHealth(context) {
      context.fillStyle = "#4d9c72";
      context.beginPath();
      context.roundRect(11, 3, 12, 8, 2);
      context.fill();
      context.fillStyle = "#b8efd0";
      context.beginPath();
      context.roundRect(6, 9, 22, 27, 8);
      context.fill();
      context.fillStyle = "#58bd7d";
      context.beginPath();
      context.roundRect(8, 19, 18, 15, 5);
      context.fill();
      context.fillStyle = "#f4fff0";
      context.fillRect(15, 20, 4, 12);
      context.fillRect(11, 24, 12, 4);
      context.strokeStyle = "#dcffe5";
      context.lineWidth = 1.5;
      context.strokeRect(6, 9, 22, 27);
    }

    drawSpeed(context) {
      context.fillStyle = "#ffd976";
      context.strokeStyle = "#fff0b0";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(20, 3);
      context.lineTo(13, 17);
      context.lineTo(20, 17);
      context.lineTo(11, 36);
      context.lineTo(27, 16);
      context.lineTo(20, 16);
      context.closePath();
      context.fill();
      context.stroke();
      context.strokeStyle = "rgba(255, 232, 157, 0.8)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(4, 27);
      context.lineTo(10, 27);
      context.moveTo(5, 33);
      context.lineTo(12, 33);
      context.stroke();
    }

    drawInvulnerability(context) {
      context.fillStyle = "#9385e8";
      context.strokeStyle = "#d8d0ff";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(17, 3);
      context.lineTo(29, 8);
      context.lineTo(27, 24);
      context.quadraticCurveTo(25, 33, 17, 38);
      context.quadraticCurveTo(9, 33, 7, 24);
      context.lineTo(5, 8);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#f5f0ff";
      context.beginPath();
      context.moveTo(17, 11);
      context.lineTo(19, 17);
      context.lineTo(25, 17);
      context.lineTo(20, 21);
      context.lineTo(22, 27);
      context.lineTo(17, 23);
      context.lineTo(12, 27);
      context.lineTo(14, 21);
      context.lineTo(9, 17);
      context.lineTo(15, 17);
      context.closePath();
      context.fill();
    }
  }

  class PowerUpNotice {
    constructor(x, y, message, color) {
      this.x = x;
      this.y = y;
      this.message = message;
      this.color = color;
      this.elapsedSeconds = 0;
      this.durationSeconds = 1.25;
    }

    update(deltaSeconds) {
      this.elapsedSeconds += deltaSeconds;
    }

    render(context) {
      const progress = this.elapsedSeconds / this.durationSeconds;
      const opacity = Math.max(0, 1 - progress);
      if (opacity === 0) {
        return;
      }

      context.save();
      context.globalAlpha = opacity;
      context.font = '700 13px "Segoe UI", sans-serif';
      context.textAlign = "center";
      context.textBaseline = "middle";
      const width = context.measureText(this.message).width + 20;
      const y = this.y - this.elapsedSeconds * 24;
      context.fillStyle = "rgba(12, 24, 32, 0.9)";
      context.strokeStyle = this.color;
      context.lineWidth = 1.5;
      context.beginPath();
      context.roundRect(this.x - width / 2, y - 12, width, 24, 8);
      context.fill();
      context.stroke();
      context.fillStyle = this.color;
      context.fillText(this.message, this.x, y);
      context.restore();
    }
  }

  class PowerUpFeedbackManager {
    constructor() {
      this.notices = [];
    }

    spawn(x, y, message, color) {
      this.notices.push(new PowerUpNotice(x, y, message, color));
    }

    update(deltaSeconds) {
      let activeCount = 0;
      for (let index = 0; index < this.notices.length; index += 1) {
        const notice = this.notices[index];
        notice.update(deltaSeconds);
        if (notice.elapsedSeconds < notice.durationSeconds) {
          this.notices[activeCount] = notice;
          activeCount += 1;
        }
      }
      this.notices.length = activeCount;
    }

    render(context) {
      for (const notice of this.notices) {
        notice.render(context);
      }
    }

    clear() {
      this.notices = [];
    }
  }

  class PowerUpSystem {
    constructor(powerUps) {
      this.activeItems = powerUps;
      this.updatedActivations = [];
      this.collectedItems = new Set();
      this.activeEffects = new Map();
      this.events = [];
      this.elapsedSeconds = 0;
    }

    /** Expire timed effects and activate any power-ups touched by the player. */
    update(player, deltaSeconds, collectionEffects, feedback) {
      this.elapsedSeconds += deltaSeconds;
      this.updateActiveEffects(player, deltaSeconds, collectionEffects, feedback);

      const activeItems = this.activeItems;
      const activatedItems = this.updatedActivations;
      activatedItems.length = 0;
      let activeCount = 0;
      for (let index = 0; index < activeItems.length; index += 1) {
        const powerUp = activeItems[index];
        powerUp.update(deltaSeconds);
        if (
          !hitboxesIntersect(player, powerUp) ||
          powerUp.collected ||
          this.collectedItems.has(powerUp)
        ) {
          if (!powerUp.collected) {
            activeItems[activeCount] = powerUp;
            activeCount += 1;
          }
          continue;
        }

        powerUp.collected = true;
        this.collectedItems.add(powerUp);
        if (this.activate(powerUp, player, collectionEffects, feedback)) {
          activatedItems.push(powerUp);
        }
      }
      activeItems.length = activeCount;
      return activatedItems;
    }

    activate(powerUp, player, collectionEffects, feedback) {
      const config = POWER_UP_CONFIG[powerUp.type];
      const x = powerUp.x + powerUp.width / 2;
      const y = powerUp.y + powerUp.height / 2;
      collectionEffects.spawn(x, y, powerUp.color);

      if (powerUp.type === "health") {
        const restored = player.healthSystem.restore(config.restoreAmount);
        const message = restored > 0 ? `+${restored} HEALTH` : "HEALTH FULL";
        feedback.spawn(x, y, message, config.color);
        this.recordEvent("activated", powerUp, { restored });
        return true;
      }

      this.activeEffects.set(powerUp.type, {
        remainingSeconds: config.durationSeconds,
      });
      if (powerUp.type === "speed") {
        player.speedMultiplier =
          GAMEPLAY_CONFIG.player.normalSpeedMultiplier *
          config.speedMultiplier;
      } else if (powerUp.type === "invulnerability") {
        player.healthSystem.powerUpInvulnerable = true;
      }
      feedback.spawn(x, y, `${config.label} ACTIVE`, config.color);
      this.recordEvent("activated", powerUp);
      return true;
    }

    updateActiveEffects(player, deltaSeconds, collectionEffects, feedback) {
      for (const [type, effect] of this.activeEffects) {
        effect.remainingSeconds -= deltaSeconds;
        if (effect.remainingSeconds > 0) {
          continue;
        }

        this.activeEffects.delete(type);
        if (type === "speed") {
          player.speedMultiplier =
            GAMEPLAY_CONFIG.player.normalSpeedMultiplier;
        } else if (type === "invulnerability") {
          player.healthSystem.powerUpInvulnerable = false;
        }
        const config = POWER_UP_CONFIG[type];
        const x = player.x + player.width / 2;
        const y = player.y + 8;
        collectionEffects.spawn(x, y, config.color);
        feedback.spawn(x, y, `${config.label} ENDED`, config.color);
        this.recordEvent("expired", { type });
      }
    }

    recordEvent(type, powerUp, details = {}) {
      this.events.push({
        type,
        powerUpType: powerUp.type,
        time: this.elapsedSeconds,
        ...details,
      });
      if (this.events.length > 100) {
        this.events.shift();
      }
    }
  }

  class CollectibleSystem {
    constructor(
      collectibles,
      respawnDelaySeconds = GAMEPLAY_CONFIG.collectibles.respawnDelaySeconds,
    ) {
      if (!Number.isFinite(respawnDelaySeconds) || respawnDelaySeconds < 0) {
        throw new RangeError("Collectible respawn delay must be non-negative.");
      }

      this.activeItems = collectibles;
      this.collectedThisFrame = [];
      this.respawnDelaySeconds = respawnDelaySeconds;
      this.pendingRespawns = [];
      this.collectedItems = new Set();
      this.events = [];
      this.elapsedSeconds = 0;
    }

    /** Collect overlapping items once, award points, and remove them from play. */
    update(player, deltaSeconds, scoreSystem, scorePopups, effects) {
      this.elapsedSeconds += deltaSeconds;
      this.updateRespawns(deltaSeconds);
      const activeItems = this.activeItems;
      const collectedItems = this.collectedThisFrame;
      collectedItems.length = 0;
      let activeCount = 0;

      for (let index = 0; index < activeItems.length; index += 1) {
        const collectible = activeItems[index];
        collectible.update(deltaSeconds);
        if (
          !hitboxesIntersect(player, collectible) ||
          collectible.collected ||
          this.collectedItems.has(collectible)
        ) {
          if (!collectible.collected) {
            activeItems[activeCount] = collectible;
            activeCount += 1;
          }
          continue;
        }

        collectible.collected = true;
        this.collectedItems.add(collectible);
        collectedItems.push(collectible);
        if (this.respawnDelaySeconds > 0) {
          this.pendingRespawns.push({
            x: collectible.x,
            y: collectible.y,
            type: collectible.type,
            remainingSeconds: this.respawnDelaySeconds,
          });
        }
        const points = scoreSystem.awardCollectible(collectible);
        if (points > 0) {
          scorePopups.spawn(
            collectible.x + collectible.width / 2,
            collectible.y,
            points,
          );
          effects.spawn(
            collectible.x + collectible.width / 2,
            collectible.y + collectible.height / 2,
            collectible.color,
          );
        }
        this.recordEvent(collectible, points);
      }

      activeItems.length = activeCount;
      return collectedItems;
    }

    updateRespawns(deltaSeconds) {
      let pendingCount = 0;
      for (let index = 0; index < this.pendingRespawns.length; index += 1) {
        const respawn = this.pendingRespawns[index];
        respawn.remainingSeconds = Math.max(
          0,
          respawn.remainingSeconds - deltaSeconds,
        );
        if (respawn.remainingSeconds === 0) {
          this.activeItems.push(
            new Collectible(respawn.x, respawn.y, respawn.type),
          );
        } else {
          this.pendingRespawns[pendingCount] = respawn;
          pendingCount += 1;
        }
      }
      this.pendingRespawns.length = pendingCount;
    }

    recordEvent(collectible, points) {
      this.events.push({
        collectible,
        points,
        time: this.elapsedSeconds,
      });
      if (this.events.length > 100) {
        this.events.shift();
      }
    }
  }

  class Enemy {
    constructor(x, y, type, options = {}) {
      const designs = {
        slime: {
          width: 48,
          height: 40,
          hitbox: { offsetX: 5, offsetY: 7, width: 38, height: 31 },
        },
        wisp: {
          width: 44,
          height: 54,
          hitbox: { offsetX: 8, offsetY: 5, width: 28, height: 44 },
        },
        beetle: {
          width: 50,
          height: 38,
          hitbox: { offsetX: 6, offsetY: 8, width: 38, height: 27 },
        },
      };
      const design = designs[type];
      const stats = GAMEPLAY_CONFIG.enemies.types[type];
      if (!design || !stats) {
        throw new Error(`Unknown enemy type: "${type}".`);
      }

      this.type = type;
      this.width = design.width;
      this.height = design.height;
      this.speed = options.speed === undefined ? stats.speed : options.speed;
      this.health = stats.health;
      this.scoreValue = stats.scoreValue;
      this.detectionDistance =
        options.detectionDistance === undefined
          ? stats.detectionDistance
          : options.detectionDistance;
      this.hitbox = { ...design.hitbox };
      this.state = "idle";
      this.x = Math.max(0, Math.min(x, LOGICAL_WIDTH - this.width));
      this.y = Math.max(0, Math.min(y, LOGICAL_HEIGHT - this.height));
    }

    /** Detect the player and chase while in range; otherwise remain idle. */
    update(player, deltaSeconds, speedMultiplier = 1) {
      const horizontal =
        player.x + player.width / 2 - (this.x + this.width / 2);
      const vertical =
        player.y + player.height / 2 - (this.y + this.height / 2);
      const distance = Math.hypot(horizontal, vertical);

      if (distance > this.detectionDistance) {
        this.state = "idle";
        return;
      }

      this.state = "chasing";
      const stoppingDistance = (this.width + player.width) / 2;
      if (distance > stoppingDistance && distance > 0) {
        this.move(
          horizontal / distance,
          vertical / distance,
          deltaSeconds,
          speedMultiplier,
        );
      }
    }

    /** Move by elapsed time while keeping the full sprite within the canvas. */
    move(horizontal, vertical, deltaSeconds, speedMultiplier = 1) {
      const distance = this.speed * speedMultiplier * deltaSeconds;
      this.x = Math.max(
        0,
        Math.min(
          this.x + horizontal * distance,
          LOGICAL_WIDTH - this.width,
        ),
      );
      this.y = Math.max(
        0,
        Math.min(
          this.y + vertical * distance,
          LOGICAL_HEIGHT - this.height,
        ),
      );
    }

    takeDamage(amount = GAMEPLAY_CONFIG.enemyDamagePerHit) {
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new RangeError("Enemy damage must be a positive integer.");
      }

      this.health = Math.max(0, this.health - amount);
      return this.health === 0;
    }

    /** Draw this enemy independently using its own procedural sprite. */
    render(context) {
      context.save();
      context.translate(this.x, this.y);
      if (this.type === "slime") {
        this.drawSlime(context);
      } else if (this.type === "wisp") {
        this.drawWisp(context);
      } else {
        this.drawBeetle(context);
      }
      context.restore();
    }

    drawSlime(context) {
      context.fillStyle = "rgba(10, 20, 27, 0.3)";
      context.beginPath();
      context.ellipse(24, 39, 20, 4, 0, 0, Math.PI * 2);
      context.fill();

      const body = context.createLinearGradient(0, 5, 0, 38);
      body.addColorStop(0, "#a9eb87");
      body.addColorStop(1, "#4eaa78");
      context.fillStyle = body;
      context.strokeStyle = "#2f715f";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(3, 35);
      context.quadraticCurveTo(1, 21, 8, 12);
      context.quadraticCurveTo(15, 2, 25, 7);
      context.quadraticCurveTo(39, 0, 45, 15);
      context.quadraticCurveTo(51, 26, 46, 36);
      context.quadraticCurveTo(24, 42, 3, 35);
      context.closePath();
      context.fill();
      context.stroke();

      context.fillStyle = "#f3f5cb";
      context.beginPath();
      context.ellipse(17, 24, 4, 5, 0, 0, Math.PI * 2);
      context.ellipse(31, 24, 4, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#263c43";
      context.beginPath();
      context.arc(18, 25, 1.8, 0, Math.PI * 2);
      context.arc(30, 25, 1.8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#d4f79c";
      context.beginPath();
      context.ellipse(15, 15, 5, 2, -0.5, 0, Math.PI * 2);
      context.fill();
    }

    drawWisp(context) {
      const glow = context.createRadialGradient(22, 27, 3, 22, 27, 34);
      glow.addColorStop(0, "rgba(115, 224, 222, 0.38)");
      glow.addColorStop(1, "rgba(115, 224, 222, 0)");
      context.fillStyle = glow;
      context.fillRect(-10, -6, 64, 68);

      context.fillStyle = "#71cbd0";
      context.strokeStyle = "#b4f1de";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(22, 3);
      context.bezierCurveTo(40, 4, 44, 21, 41, 34);
      context.lineTo(35, 47);
      context.lineTo(27, 42);
      context.lineTo(20, 50);
      context.lineTo(13, 43);
      context.lineTo(5, 47);
      context.lineTo(3, 32);
      context.bezierCurveTo(0, 17, 6, 4, 22, 3);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#213b4d";
      context.beginPath();
      context.ellipse(16, 25, 2, 4, 0, 0, Math.PI * 2);
      context.ellipse(29, 25, 2, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(222, 255, 221, 0.7)";
      context.beginPath();
      context.arc(12, 14, 3, 0, Math.PI * 2);
      context.fill();
    }

    drawBeetle(context) {
      context.fillStyle = "rgba(10, 20, 27, 0.3)";
      context.beginPath();
      context.ellipse(25, 37, 22, 4, 0, 0, Math.PI * 2);
      context.fill();

      context.strokeStyle = "#603e3a";
      context.lineWidth = 3;
      for (const legX of [10, 20, 31, 40]) {
        context.beginPath();
        context.moveTo(legX, 28);
        context.lineTo(legX - 4, 35);
        context.stroke();
      }

      context.fillStyle = "#7b5142";
      context.beginPath();
      context.ellipse(25, 24, 22, 13, 0, Math.PI, Math.PI * 2);
      context.fill();
      const shell = context.createLinearGradient(0, 10, 0, 35);
      shell.addColorStop(0, "#f0b768");
      shell.addColorStop(1, "#bc7048");
      context.fillStyle = shell;
      context.strokeStyle = "#744a3d";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(25, 23, 19, 13, 0, Math.PI, Math.PI * 2);
      context.lineTo(44, 25);
      context.quadraticCurveTo(42, 35, 25, 36);
      context.quadraticCurveTo(8, 35, 6, 25);
      context.closePath();
      context.fill();
      context.stroke();

      context.strokeStyle = "rgba(111, 63, 53, 0.72)";
      context.beginPath();
      context.moveTo(25, 11);
      context.lineTo(25, 35);
      context.moveTo(16, 15);
      context.lineTo(13, 29);
      context.moveTo(34, 15);
      context.lineTo(37, 29);
      context.stroke();
      context.fillStyle = "#493c3d";
      context.beginPath();
      context.arc(20, 22, 2, 0, Math.PI * 2);
      context.arc(30, 22, 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  class AnimationManager {
    constructor(animations) {
      this.animations = animations;
      this.currentAnimationName = null;
      this.frameIndex = 0;
      this.elapsedSeconds = 0;
    }

    /** Advance an animation by elapsed time and return its current pose. */
    update(animationName, deltaSeconds) {
      const animation = this.animations[animationName];
      if (!animation) {
        throw new Error(`Unknown player animation: "${animationName}".`);
      }

      if (this.currentAnimationName !== animationName) {
        this.currentAnimationName = animationName;
        this.frameIndex = 0;
        this.elapsedSeconds = 0;
      }

      this.elapsedSeconds += deltaSeconds;
      while (this.elapsedSeconds >= animation.frameDuration) {
        this.elapsedSeconds -= animation.frameDuration;
        this.frameIndex = (this.frameIndex + 1) % animation.frames.length;
      }

      return animation.frames[this.frameIndex];
    }
  }

  function createPlayerAnimations() {
    const animations = {};
    const directions = ["up", "down", "left", "right"];
    const idleFrames = [{ bob: 0 }, { bob: -1 }];
    const walkFrames = [
      { bob: 0, legSwing: -3, armSwing: 3 },
      { bob: -1, legSwing: -1, armSwing: 1 },
      { bob: 0, legSwing: 3, armSwing: -3 },
      { bob: -1, legSwing: 1, armSwing: -1 },
    ];

    for (const direction of directions) {
      animations[`idle_${direction}`] = {
        frames: idleFrames,
        frameDuration: 0.55,
      };
      animations[`walk_${direction}`] = {
        frames: walkFrames,
        frameDuration: 0.12,
      };
    }

    return animations;
  }

  class PlayerHealthSystem {
    constructor(maxHealth = GAMEPLAY_CONFIG.player.maxHealth) {
      if (!Number.isInteger(maxHealth) || maxHealth <= 0) {
        throw new RangeError("Maximum player health must be a positive integer.");
      }

      this.maxHealth = maxHealth;
      this.currentHealth = maxHealth;
      this.damageCooldownDuration =
        GAMEPLAY_CONFIG.player.damageCooldownSeconds;
      this.invulnerabilityDuration =
        GAMEPLAY_CONFIG.player.invulnerabilitySeconds;
      this.hitFlashDuration = GAMEPLAY_CONFIG.player.hitFlashSeconds;
      this.damageCooldownRemaining = 0;
      this.invulnerabilityRemaining = 0;
      this.hitFlashRemaining = 0;
      this.powerUpInvulnerable = false;
      this.visualElapsedSeconds = 0;
    }

    get isInvulnerable() {
      return this.invulnerabilityRemaining > 0 || this.powerUpInvulnerable;
    }

    /** Advance cooldown and visual-feedback timers using elapsed game time. */
    update(deltaSeconds) {
      this.visualElapsedSeconds += deltaSeconds;
      this.damageCooldownRemaining = Math.max(
        0,
        this.damageCooldownRemaining - deltaSeconds,
      );
      this.invulnerabilityRemaining = Math.max(
        0,
        this.invulnerabilityRemaining - deltaSeconds,
      );
      this.hitFlashRemaining = Math.max(
        0,
        this.hitFlashRemaining - deltaSeconds,
      );
    }

    restore(amount = POWER_UP_CONFIG.health.restoreAmount) {
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new RangeError("Health restoration must be a positive integer.");
      }

      const previousHealth = this.currentHealth;
      this.currentHealth = Math.min(this.maxHealth, this.currentHealth + amount);
      return this.currentHealth - previousHealth;
    }

    /** Apply damage only when cooldown and invulnerability allow a new hit. */
    applyDamage(amount = GAMEPLAY_CONFIG.player.collisionDamage) {
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new RangeError("Damage must be a positive integer.");
      }
      if (
        this.currentHealth === 0 ||
        this.damageCooldownRemaining > 0 ||
        this.isInvulnerable
      ) {
        return false;
      }

      this.currentHealth = Math.max(0, this.currentHealth - amount);
      this.damageCooldownRemaining = this.damageCooldownDuration;
      this.invulnerabilityRemaining = this.invulnerabilityDuration;
      this.hitFlashRemaining = this.hitFlashDuration;
      return true;
    }

    reset() {
      this.currentHealth = this.maxHealth;
      this.damageCooldownRemaining = 0;
      this.invulnerabilityRemaining = 0;
      this.hitFlashRemaining = 0;
      this.powerUpInvulnerable = false;
      this.visualElapsedSeconds = 0;
    }
  }

  class Player {
    constructor(x, y, options = {}) {
      this.width = 46;
      this.height = 66;
      this.speed = GAMEPLAY_CONFIG.player.speed;
      this.speedMultiplier = GAMEPLAY_CONFIG.player.normalSpeedMultiplier;
      this.direction = "down";
      this.movementDirection = "idle";
      this.hitbox = { offsetX: 8, offsetY: 4, width: 30, height: 60 };
      this.healthSystem = new PlayerHealthSystem(
        options.maxHealth === undefined
          ? GAMEPLAY_CONFIG.player.maxHealth
          : options.maxHealth,
      );
      this.x = Math.max(0, Math.min(x, LOGICAL_WIDTH - this.width));
      this.y = Math.max(0, Math.min(y, LOGICAL_HEIGHT - this.height));
      this.animationManager = new AnimationManager(createPlayerAnimations());
      this.animationFrame = this.animationManager.update("idle_down", 0);
    }

    /** Move at a consistent speed, track direction, and clamp to the canvas. */
    move(horizontal, vertical, deltaSeconds) {
      const inputLength = Math.hypot(horizontal, vertical);
      if (inputLength === 0) {
        this.movementDirection = "idle";
        this.updateAnimation(false, deltaSeconds);
        return;
      }

      const previousX = this.x;
      const previousY = this.y;
      const verticalDirection = vertical < 0 ? "up" : vertical > 0 ? "down" : "";
      const horizontalDirection =
        horizontal < 0 ? "left" : horizontal > 0 ? "right" : "";
      this.movementDirection =
        verticalDirection && horizontalDirection
          ? `${verticalDirection}-${horizontalDirection}`
          : verticalDirection || horizontalDirection;

      const distance =
        (this.speed * this.speedMultiplier * deltaSeconds) / inputLength;
      this.x = Math.max(
        0,
        Math.min(this.x + horizontal * distance, LOGICAL_WIDTH - this.width),
      );
      this.y = Math.max(
        0,
        Math.min(this.y + vertical * distance, LOGICAL_HEIGHT - this.height),
      );

      if (Math.abs(horizontal) > Math.abs(vertical)) {
        this.direction = horizontal < 0 ? "left" : "right";
      } else if (vertical !== 0) {
        this.direction = vertical < 0 ? "up" : "down";
      }

      this.updateAnimation(
        this.x !== previousX || this.y !== previousY,
        deltaSeconds,
      );
    }

    updateAnimation(isMoving, deltaSeconds) {
      const state = isMoving ? "walk" : "idle";
      this.animationFrame = this.animationManager.update(
        `${state}_${this.direction}`,
        deltaSeconds,
      );
    }

    /** Draw the explorer sprite using canvas shapes and the current facing. */
    render(context) {
      const pose = this.animationFrame;
      const renderY = Math.max(
        0,
        Math.min(this.y + pose.bob, LOGICAL_HEIGHT - this.height),
      );
      const legSwing = pose.legSwing || 0;
      const armSwing = pose.armSwing || 0;

      context.save();
      if (this.healthSystem.isInvulnerable) {
        const blinkOn =
          Math.floor(this.healthSystem.visualElapsedSeconds * 14) % 2 === 0;
        context.globalAlpha = blinkOn ? 0.4 : 1;
      }
      if (this.healthSystem.hitFlashRemaining > 0) {
        context.shadowColor = "#ff5364";
        context.shadowBlur = 16;
      }
      context.translate(this.x, renderY);
      if (this.direction === "left") {
        context.translate(this.width, 0);
        context.scale(-1, 1);
      }

      context.fillStyle = "rgba(10, 20, 27, 0.35)";
      context.beginPath();
      context.ellipse(this.width / 2, this.height - 1, 22, 5, 0, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = "#33494a";
      context.beginPath();
      context.roundRect(4, 27, 13, 23, 4);
      context.fill();
      context.fillStyle = "#d49a5d";
      context.fillRect(6, 32, 9, 3);

      context.fillStyle = "#493d3a";
      context.fillRect(13 + legSwing, 48, 8, 12);
      context.fillRect(26 - legSwing, 48, 8, 12);
      context.fillStyle = "#26333b";
      context.beginPath();
      context.roundRect(10 + legSwing, 57, 14, 8, 3);
      context.roundRect(24 - legSwing, 57, 14, 8, 3);
      context.fill();
      context.fillStyle = "#d9b479";
      context.fillRect(13 + legSwing, 58, 8, 2);
      context.fillRect(27 - legSwing, 58, 8, 2);

      context.fillStyle = "#c85e47";
      context.beginPath();
      context.moveTo(9, 30);
      context.quadraticCurveTo(10, 25, 16, 24);
      context.lineTo(32, 24);
      context.quadraticCurveTo(38, 27, 38, 33);
      context.lineTo(35, 51);
      context.lineTo(12, 51);
      context.closePath();
      context.fill();
      context.fillStyle = "#f08a60";
      context.fillRect(13, 29, 19, 3);
      context.fillStyle = "#713f3b";
      context.fillRect(12, 45, 24, 4);
      context.fillStyle = "#efc678";
      context.fillRect(21, 44, 6, 5);

      context.fillStyle = "#d67350";
      context.beginPath();
      context.roundRect(6 + armSwing, 28, 8, 17, 4);
      context.roundRect(33 - armSwing, 28, 8, 17, 4);
      context.fill();
      context.fillStyle = "#f0c08d";
      context.beginPath();
      context.arc(10 + armSwing, 45, 4, 0, Math.PI * 2);
      context.arc(37 - armSwing, 45, 4, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = "#e9b875";
      context.beginPath();
      context.roundRect(13, 4, 22, 24, 9);
      context.fill();
      context.fillStyle = "#dc724f";
      context.beginPath();
      context.arc(24, 16, 15, Math.PI, Math.PI * 2);
      context.lineTo(39, 15);
      context.quadraticCurveTo(37, 6, 28, 4);
      context.quadraticCurveTo(16, 3, 10, 14);
      context.closePath();
      context.fill();
      if (this.direction === "up") {
        context.fillStyle = "#a74f43";
        context.beginPath();
        context.ellipse(24, 17, 11, 10, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = "#f1c48f";
        context.beginPath();
        context.ellipse(26, 19, 10, 9, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#57423c";
        context.beginPath();
        context.arc(29, 18, 1.5, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = "#efc678";
      context.beginPath();
      context.moveTo(12, 24);
      context.lineTo(35, 24);
      context.lineTo(32, 29);
      context.lineTo(15, 29);
      context.closePath();
      context.fill();
      context.fillStyle = "#fff0be";
      context.fillRect(17, 25, 13, 2);

      if (this.healthSystem.hitFlashRemaining > 0) {
        context.shadowBlur = 0;
        context.strokeStyle = "#ff5364";
        context.lineWidth = 2;
        context.beginPath();
        context.roundRect(2, 2, this.width - 4, this.height - 4, 10);
        context.stroke();
      }

      context.restore();
    }
  }

  class Game {
    constructor(canvas) {
      this.input = new InputHandler(() => this.togglePause());
      this.soundManager = new SoundManager();
      this.renderer = new Renderer(canvas);
      this.player = new Player(
        GAMEPLAY_CONFIG.player.startX,
        GAMEPLAY_CONFIG.player.startY,
      );
      this.collisionSystem = new CollisionSystem();
      this.collisionResponse = new CollisionResponseSystem();
      this.scoreSystem = new ScoreSystem();
      this.scorePopups = new ScorePopupManager();
      this.collectionEffects = new CollectionEffectManager();
      this.particleSystem = new ParticleSystem();
      this.screenEffects = new ScreenEffectsManager();
      this.powerUpFeedback = new PowerUpFeedbackManager();
      this.debugMode =
        new URLSearchParams(window.location.search).get("debug") === "1";
      this.enemies = this.createEnemies();
      this.collectibleSystem = new CollectibleSystem(this.createCollectibles());
      this.powerUpSystem = new PowerUpSystem(this.createPowerUps());
      this.gameState = new GameStateManager(GAMEPLAY_CONFIG.durationSeconds);
      this.hud = new HudRenderer({
        onPause: () => this.togglePause(),
        onMenu: () => this.gameState.showMenu(),
        onStart: () => {
          this.soundManager.unlock();
          this.gameState.start();
        },
        onResume: () => {
          this.soundManager.unlock();
          this.gameState.resume();
        },
        onRestart: () => {
          this.soundManager.unlock();
          this.restart();
        },
        onMute: () => {
          this.soundManager.toggleMute();
          this.hud.updateSoundControls(this.soundManager);
        },
        onVolume: (volume) => this.soundManager.setVolume(volume),
      });
      this.hud.updateSoundControls(this.soundManager);
      this.gameState.subscribe(() => {
        this.soundManager.setGameState(this.gameState.state);
        this.screenEffects.setGameState(this.gameState.state);
        this.hud.update(
          this.gameState,
          this.player,
          this.enemies,
          this.scoreSystem,
          this.powerUpSystem,
        );
      });
      this.scoreSystem.subscribe(() =>
        this.hud.update(
          this.gameState,
          this.player,
          this.enemies,
          this.scoreSystem,
          this.powerUpSystem,
        ),
      );
      this.initialized = false;
      this.isRunning = false;
      this.previousFrameTime = null;
      this.animationFrameId = null;
      this.loop = this.loop.bind(this);
      this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    }

    createEnemies() {
      return GAMEPLAY_CONFIG.enemies.spawns.map(
        ({ x, y, type }) => new Enemy(x, y, type),
      );
    }

    createCollectibles() {
      return GAMEPLAY_CONFIG.collectibles.spawns.map(
        ({ x, y, type }) => new Collectible(x, y, type),
      );
    }

    createPowerUps() {
      return GAMEPLAY_CONFIG.powerUps.spawns.map(
        ({ x, y, type }) => new PowerUp(x, y, type),
      );
    }

    /** Set up input and rendering, then start the animation loop. */
    initialize() {
      if (this.initialized) {
        return;
      }

      this.initialized = true;
      this.isRunning = true;
      this.input.initialize();
      this.renderer.initialize();
      document.addEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
      this.handleVisibilityChange();
    }

    loop(timestamp) {
      this.animationFrameId = null;
      if (!this.isRunning || document.hidden) {
        return;
      }

      const elapsedMilliseconds =
        this.previousFrameTime === null
          ? 0
          : Math.max(0, timestamp - this.previousFrameTime);
      const deltaSeconds = Math.min(
        elapsedMilliseconds / 1000,
        MAX_DELTA_SECONDS,
      );
      this.previousFrameTime = timestamp;

      this.update(deltaSeconds);
      this.renderer.render(
        this.player,
        this.enemies,
        this.collectibleSystem.activeItems,
        this.powerUpSystem.activeItems,
        this.collisionSystem,
        this.debugMode,
        this.scorePopups,
        this.collectionEffects,
        this.powerUpFeedback,
        this.particleSystem,
        this.screenEffects,
      );
      this.hud.update(
        this.gameState,
        this.player,
        this.enemies,
        this.scoreSystem,
        this.powerUpSystem,
      );
      this.scheduleFrame();
    }

    scheduleFrame() {
      if (
        this.isRunning &&
        !document.hidden &&
        this.animationFrameId === null
      ) {
        this.animationFrameId = window.requestAnimationFrame(this.loop);
      }
    }

    stopLoop() {
      if (this.animationFrameId !== null) {
        window.cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
      this.previousFrameTime = null;
    }

    handleVisibilityChange() {
      if (document.hidden) {
        this.input.clear();
        this.soundManager.updateMovement(false, 0);
        this.gameState.pause();
        this.stopLoop();
        return;
      }

      this.previousFrameTime = null;
      this.scheduleFrame();
    }

    /** Advance particle visuals, then advance gameplay while the game is active. */
    update(deltaSeconds) {
      this.particleSystem.update(deltaSeconds);
      this.screenEffects.update(deltaSeconds);
      if (this.gameState.state !== GAME_STATES.PLAYING) {
        return;
      }

      this.player.healthSystem.update(deltaSeconds);
      this.scorePopups.update(deltaSeconds);
      this.collectionEffects.update(deltaSeconds);
      this.powerUpFeedback.update(deltaSeconds);
      this.removeDefeatedEnemies();
      const keys = this.input.keys;
      const horizontal =
        Number(keys.has("ArrowRight") || keys.has("KeyD")) -
        Number(keys.has("ArrowLeft") || keys.has("KeyA"));
      const vertical =
        Number(keys.has("ArrowDown") || keys.has("KeyS")) -
        Number(keys.has("ArrowUp") || keys.has("KeyW"));

      this.player.move(horizontal, vertical, deltaSeconds);
      this.soundManager.updateMovement(
        this.player.movementDirection !== "idle",
        deltaSeconds,
      );
      const activatedPowerUps = this.powerUpSystem.update(
        this.player,
        deltaSeconds,
        this.collectionEffects,
        this.powerUpFeedback,
      );
      if (activatedPowerUps.length > 0) {
        this.soundManager.play("powerUp");
      }
      for (const powerUp of activatedPowerUps) {
        this.particleSystem.spawn(
          "powerUp",
          powerUp.x + powerUp.width / 2,
          powerUp.y + powerUp.height / 2,
          { color: powerUp.color },
        );
      }
      const enemySpeedMultiplier = this.getDifficultyMultiplier();
      for (const enemy of this.enemies) {
        enemy.update(this.player, deltaSeconds, enemySpeedMultiplier);
      }
      const collectedItems = this.collectibleSystem.update(
        this.player,
        deltaSeconds,
        this.scoreSystem,
        this.scorePopups,
        this.collectionEffects,
      );
      if (collectedItems.length > 0) {
        this.soundManager.play("collectible");
      }
      for (const collectible of collectedItems) {
        this.particleSystem.spawn(
          "collectible",
          collectible.x + collectible.width / 2,
          collectible.y + collectible.height / 2,
          { color: collectible.color },
        );
      }
      this.collisionSystem.update(this.player, this.enemies);
      const healthBeforeCollision = this.player.healthSystem.currentHealth;
      const collisionOccurred = this.collisionResponse.update(
        this.player,
        this.collisionSystem,
        deltaSeconds,
      );
      if (collisionOccurred) {
        this.soundManager.play("collision");
        const contact = this.collisionSystem.contacts[0];
        if (contact) {
          this.particleSystem.spawn(
            "collision",
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            { color: ENEMY_PARTICLE_COLORS[contact.enemy.type] },
          );
        }
      }
      if (this.player.healthSystem.currentHealth < healthBeforeCollision) {
        this.screenEffects.triggerDamage();
      }
      this.gameState.update(deltaSeconds, this.player);
    }

    getDifficultyMultiplier() {
      const progression = GAMEPLAY_CONFIG.enemies.difficulty;
      const rampProgress = Math.min(
        1,
        Math.max(
          0,
          (this.gameState.elapsedSeconds - progression.rampStartSeconds) /
            progression.rampDurationSeconds,
        ),
      );
      return 1 + (progression.maxSpeedMultiplier - 1) * rampProgress;
    }

    damageEnemy(enemy, amount = GAMEPLAY_CONFIG.enemyDamagePerHit) {
      if (
        this.gameState.state !== GAME_STATES.PLAYING ||
        !this.enemies.includes(enemy)
      ) {
        return false;
      }

      enemy.takeDamage(amount);
      if (enemy.health === 0) {
        this.defeatEnemy(enemy);
      }
      return true;
    }

    defeatEnemy(enemy) {
      if (!this.enemies.includes(enemy) || enemy.health > 0) {
        return false;
      }

      const points = this.scoreSystem.awardEnemyDefeat(enemy);
      this.enemies.splice(this.enemies.indexOf(enemy), 1);
      if (points > 0) {
        this.soundManager.play("enemyDefeat");
        this.particleSystem.spawn(
          "enemyDefeat",
          enemy.x + enemy.width / 2,
          enemy.y + enemy.height / 2,
          { color: ENEMY_PARTICLE_COLORS[enemy.type] },
        );
        this.scorePopups.spawn(
          enemy.x + enemy.width / 2,
          enemy.y,
          points,
        );
      }
      this.hud.update(
        this.gameState,
        this.player,
        this.enemies,
        this.scoreSystem,
        this.powerUpSystem,
      );
      return true;
    }

    removeDefeatedEnemies() {
      for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
        const enemy = this.enemies[index];
        if (enemy.health === 0) {
          this.defeatEnemy(enemy);
        }
      }
    }

    togglePause() {
      if (this.gameState.state === GAME_STATES.PLAYING) {
        this.gameState.pause();
      } else if (this.gameState.state === GAME_STATES.PAUSED) {
        this.soundManager.unlock();
        this.gameState.resume();
      }
    }

    restart() {
      this.input.clear();
      this.player.x = GAMEPLAY_CONFIG.player.startX;
      this.player.y = GAMEPLAY_CONFIG.player.startY;
      this.player.speedMultiplier =
        GAMEPLAY_CONFIG.player.normalSpeedMultiplier;
      this.player.healthSystem.reset();
      this.player.direction = "down";
      this.player.movementDirection = "idle";
      this.player.animationManager = new AnimationManager(
        createPlayerAnimations(),
      );
      this.player.animationFrame = this.player.animationManager.update(
        "idle_down",
        0,
      );
      this.enemies = this.createEnemies();
      this.collectibleSystem = new CollectibleSystem(
        this.createCollectibles(),
      );
      this.powerUpSystem = new PowerUpSystem(this.createPowerUps());
      this.collisionSystem = new CollisionSystem();
      this.collisionResponse = new CollisionResponseSystem();
      this.scorePopups.clear();
      this.collectionEffects.clear();
      this.particleSystem.clear();
      this.powerUpFeedback.clear();
      this.screenEffects.clearImpactEffects();
      this.scoreSystem.resetCurrentScore();
      this.gameState.reset();
    }
  }

  let activeGame = null;

  function initializeGame() {
    if (activeGame) {
      return;
    }

    const canvas = document.querySelector("#game-canvas");

    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Required canvas element "#game-canvas" was not found.');
    }

    const game = new Game(canvas);
    game.initialize();
    activeGame = game;
  }

  window.addEventListener("DOMContentLoaded", initializeGame, { once: true });
})();
