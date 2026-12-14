(() => {
  "use strict";

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const BACKGROUND_COLOR = "#111827";
  const MAX_DELTA_SECONDS = 0.1;

  class InputHandler {
    constructor() {
      this.keys = new Set();
      this.onKeyDown = this.handleKeyDown.bind(this);
      this.onKeyUp = this.handleKeyUp.bind(this);
      this.onBlur = this.clear.bind(this);
    }

    /** Start tracking keyboard input for future game controls. */
    initialize() {
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("keyup", this.onKeyUp);
      window.addEventListener("blur", this.onBlur);
    }

    handleKeyDown(event) {
      this.keys.add(event.code);
    }

    handleKeyUp(event) {
      this.keys.delete(event.code);
    }

    clear() {
      this.keys.clear();
    }
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.width = LOGICAL_WIDTH;
      this.height = LOGICAL_HEIGHT;

      if (!this.context) {
        throw new Error("Unable to initialize the 2D canvas context.");
      }

      this.resize = this.resize.bind(this);
    }

    /** Match the backing resolution to the displayed size without changing logical coordinates. */
    initialize() {
      window.addEventListener("resize", this.resize);
      this.resize();
    }

    resize() {
      const pixelRatio = window.devicePixelRatio || 1;
      const bounds = this.canvas.getBoundingClientRect();

      if (bounds.width === 0 || bounds.height === 0) {
        return;
      }

      this.canvas.width = Math.round(bounds.width * pixelRatio);
      this.canvas.height = Math.round(bounds.height * pixelRatio);
      this.context.setTransform(
        this.canvas.width / LOGICAL_WIDTH,
        0,
        0,
        this.canvas.height / LOGICAL_HEIGHT,
        0,
        0,
      );
    }

    /** Clear and paint the screen; game objects can be drawn here later. */
    render() {
      this.context.fillStyle = BACKGROUND_COLOR;
      this.context.fillRect(0, 0, this.width, this.height);
    }
  }

  class Game {
    constructor(canvas) {
      this.input = new InputHandler();
      this.renderer = new Renderer(canvas);
      this.previousFrameTime = 0;
      this.animationFrameId = null;
      this.loop = this.loop.bind(this);
    }

    /** Set up input and rendering, then start the animation loop. */
    initialize() {
      this.input.initialize();
      this.renderer.initialize();
      this.animationFrameId = window.requestAnimationFrame(this.loop);
    }

    loop(timestamp) {
      const elapsedMilliseconds = timestamp - this.previousFrameTime;
      const deltaSeconds = Math.min(
        elapsedMilliseconds / 1000,
        MAX_DELTA_SECONDS,
      );
      this.previousFrameTime = timestamp;

      this.update(deltaSeconds);
      this.renderer.render();
      this.animationFrameId = window.requestAnimationFrame(this.loop);
    }

    /** Update game state; gameplay systems will be added here later. */
    update(_deltaSeconds) {}
  }

  function initializeGame() {
    const canvas = document.querySelector("#game-canvas");

    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Required canvas element "#game-canvas" was not found.');
    }

    const game = new Game(canvas);
    game.initialize();
  }

  window.addEventListener("DOMContentLoaded", initializeGame, { once: true });
})();
