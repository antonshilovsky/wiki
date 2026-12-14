(() => {
  "use strict";

  const CONFIG = {
    background: {
      density: 19000,
      minCount: 32,
      maxCount: 76,
      mobileCount: 29,
      minSize: 2,
      maxSize: 5,
      minSpeed: 6,
      maxSpeed: 15,
      minOpacity: 0.17,
      maxOpacity: 0.40
    },

    foreground: {
      density: 65000,
      minCount: 12,
      maxCount: 25,
      mobileCount: 9,
      minSize: 3,
      maxSize: 7,
      minSpeed: 15,
      maxSpeed: 28,
      minOpacity: 0.20,
      maxOpacity: 0.55
    },

    dissolveProbability: 0.42,
    maxDpr: 1.5,
    fps: 30,
    mobileBreakpoint: 600
  };

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  let activeInstance = null;

  const random = (min, max) =>
    min + Math.random() * (max - min);

  const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

  function smoothstep(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function createSnow(host) {
    let destroyed = false;
    let rafId = 0;
    let previousTime = 0;
    let lastPaint = 0;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let darkTheme = true;

    let sprites = [];

    const layers = [
      {
        name: "back",
        config: CONFIG.background
      },
      {
        name: "front",
        config: CONFIG.foreground
      }
    ].map((layer) => {
      const canvas = document.createElement("canvas");

      canvas.className =
        `snow-layer snow-layer--${layer.name}`;

      canvas.setAttribute("aria-hidden", "true");

      host.prepend(canvas);

      return {
        ...layer,
        canvas,
        ctx: canvas.getContext("2d", {
          alpha: true
        }),
        flakes: []
      };
    });

    if (layers.some((layer) => !layer.ctx)) {
      layers.forEach((layer) => {
        layer.canvas.remove();
      });

      return null;
    }

    host.classList.add("snow-active");

    function createSprite(radius, variant) {
      const canvas = document.createElement("canvas");

      const padding = 5;
      const size = Math.ceil((radius + padding) * 2);

      canvas.width = Math.ceil(size * dpr);
      canvas.height = Math.ceil(size * dpr);

      const ctx = canvas.getContext("2d");

      ctx.scale(dpr, dpr);
      ctx.translate(size / 2, size / 2);

      ctx.strokeStyle = darkTheme
        ? "#f4f8ff"
        : "#596579";

      ctx.lineWidth = radius >= 6 ? 0.9 : 0.65;

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (darkTheme && radius >= 6) {
        ctx.shadowColor = "rgba(210,230,255,0.55)";
        ctx.shadowBlur = 2;
      }

      ctx.beginPath();

      for (let arm = 0; arm < 6; arm++) {
        const angle = arm * Math.PI / 3;

        const x = Math.cos(angle);
        const y = Math.sin(angle);

        ctx.moveTo(0, 0);

        ctx.lineTo(
          x * radius,
          y * radius
        );

        const branches =
          variant === 0
            ? [0.58]
            : [0.42, 0.73];

        for (const position of branches) {
          for (const direction of [-1, 1]) {
            const branchAngle =
              angle + direction * Math.PI / 3;

            const branchLength =
              radius * (position > 0.6 ? 0.23 : 0.30);

            const startX =
              x * radius * position;

            const startY =
              y * radius * position;

            ctx.moveTo(startX, startY);

            ctx.lineTo(
              startX +
                Math.cos(branchAngle) * branchLength,

              startY +
                Math.sin(branchAngle) * branchLength
            );
          }
        }
      }

      ctx.stroke();

      return {
        canvas,
        size
      };
    }

    function readTheme() {
      const scheme =
        document.body.getAttribute(
          "data-md-color-scheme"
        ) ||
        document.documentElement.getAttribute(
          "data-md-color-scheme"
        );

      darkTheme = scheme !== "default";

      sprites = [];

      for (let radius = 2; radius <= 11; radius++) {
        sprites[radius] = [
          createSprite(radius, 0),
          createSprite(radius, 1)
        ];
      }
    }

    function createFlake(layer, initial = false) {
      const cfg = layer.config;

      const y = initial
        ? random(0, height)
        : random(-110, -18);

      const dissolves =
        Math.random() < CONFIG.dissolveProbability;

      const end = dissolves
        ? random(height * 0.32, height * 0.94)
        : height + 30;

      return {
        x: random(0, width),

        y,

        startY: initial
          ? y - 50
          : y,

        endY: initial
          ? Math.max(end, y + 40)
          : end,

        radius: Math.round(
          random(cfg.minSize, cfg.maxSize)
        ),

        opacity: random(
          cfg.minOpacity,
          cfg.maxOpacity
        ),

        speed: random(
          cfg.minSpeed,
          cfg.maxSpeed
        ),

        angle: random(0, Math.PI * 2),

        rotationSpeed:
          random(-0.22, 0.22),

        phase: random(0, Math.PI * 2),

        sway: layer.name === "front"
          ? random(5, 15)
          : random(3, 9),

        drift: random(-5, 7),

        dissolves,

        variant: Math.random() < 0.5 ? 0 : 1
      };
    }

    function getFlakeCount(layer) {
      const cfg = layer.config;

      if (width <= CONFIG.mobileBreakpoint) {
        return cfg.mobileCount;
      }

      return clamp(
        Math.round(
          width * height / cfg.density
        ),
        cfg.minCount,
        cfg.maxCount
      );
    }

    function resize() {
      if (destroyed) return;

      const nextWidth =
        Math.max(1, window.innerWidth);

      const nextHeight =
        Math.max(1, window.innerHeight);

      const nextDpr = Math.min(
        window.devicePixelRatio || 1,
        CONFIG.maxDpr
      );

      if (
        nextWidth === width &&
        nextHeight === height &&
        nextDpr === dpr
      ) {
        return;
      }

      const oldWidth = width;
      const oldHeight = height;

      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;

      readTheme();

      for (const layer of layers) {
        layer.canvas.width =
          Math.round(width * dpr);

        layer.canvas.height =
          Math.round(height * dpr);

        layer.ctx.setTransform(
          dpr, 0,
          0, dpr,
          0, 0
        );

        if (oldWidth && oldHeight) {
          for (const flake of layer.flakes) {
            flake.x *= width / oldWidth;
            flake.y *= height / oldHeight;
            flake.startY *= height / oldHeight;
            flake.endY *= height / oldHeight;
          }
        }

        const count = getFlakeCount(layer);

        layer.flakes.length = Math.min(
          count,
          layer.flakes.length
        );

        while (layer.flakes.length < count) {
          layer.flakes.push(
            createFlake(layer, true)
          );
        }
      }
    }

    function drawFlake(ctx, flake) {
      const fadeIn = smoothstep(
        (flake.y - flake.startY) / 42
      );

      const fadeOut = flake.dissolves
        ? smoothstep(
            (flake.endY - flake.y) /
            Math.max(65, height * 0.20)
          )
        : 1;

      const opacity =
        flake.opacity *
        fadeIn *
        fadeOut *
        (darkTheme ? 1 : 0.85);

      if (opacity <= 0.005) return;

      const sprite =
        sprites[flake.radius][flake.variant];

      ctx.save();

      ctx.globalAlpha = opacity;

      ctx.translate(
        flake.x,
        flake.y
      );

      ctx.rotate(flake.angle);

      ctx.drawImage(
        sprite.canvas,
        -sprite.size / 2,
        -sprite.size / 2,
        sprite.size,
        sprite.size
      );

      ctx.restore();
    }

    function animate(time) {
      rafId = 0;

      if (
        destroyed ||
        document.hidden ||
        reducedMotion.matches
      ) {
        return;
      }

      const frameInterval =
        1000 / CONFIG.fps;

      if (
        time - lastPaint <
        frameInterval - 1
      ) {
        rafId =
          requestAnimationFrame(animate);

        return;
      }

      const delta = previousTime
        ? Math.min(
            (time - previousTime) / 1000,
            0.065
          )
        : 0;

      previousTime = time;
      lastPaint = time;

      for (const layer of layers) {
        const { ctx, flakes } = layer;

        ctx.clearRect(
          0, 0,
          width, height
        );

        for (let i = 0; i < flakes.length; i++) {
          let flake = flakes[i];

          flake.y +=
            flake.speed * delta;

          flake.phase +=
            delta * 0.65;

          flake.x += (
            flake.drift +
            Math.sin(flake.phase) *
              flake.sway
          ) * delta;

          flake.angle +=
            flake.rotationSpeed * delta;

          if (flake.x < -30) {
            flake.x = width + 30;
          }

          if (flake.x > width + 30) {
            flake.x = -30;
          }

          if (flake.y >= flake.endY) {
            flake =
              flakes[i] =
                createFlake(layer);
          }

          drawFlake(ctx, flake);
        }
      }

      rafId =
        requestAnimationFrame(animate);
    }

    function syncAnimation() {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }

      rafId = 0;
      previousTime = 0;
      lastPaint = 0;

      if (
        !destroyed &&
        !document.hidden &&
        !reducedMotion.matches
      ) {
        rafId =
          requestAnimationFrame(animate);
      }
    }

    const themeObserver =
      new MutationObserver(readTheme);

    themeObserver.observe(
      document.body,
      {
        attributes: true,
        attributeFilter: [
          "data-md-color-scheme"
        ]
      }
    );

    themeObserver.observe(
      document.documentElement,
      {
        attributes: true,
        attributeFilter: [
          "data-md-color-scheme"
        ]
      }
    );

    window.addEventListener(
      "resize",
      resize,
      { passive: true }
    );

    document.addEventListener(
      "visibilitychange",
      syncAnimation
    );

    if (reducedMotion.addEventListener) {
      reducedMotion.addEventListener(
        "change",
        syncAnimation
      );
    } else {
      reducedMotion.addListener(
        syncAnimation
      );
    }

    resize();
    syncAnimation();

    return {
      host,

      connected() {
        return layers.every(
          (layer) =>
            layer.canvas.isConnected &&
            layer.canvas.parentElement === host
        );
      },

      destroy() {
        if (destroyed) return;

        destroyed = true;

        if (rafId) {
          cancelAnimationFrame(rafId);
        }

        themeObserver.disconnect();

        window.removeEventListener(
          "resize",
          resize
        );

        document.removeEventListener(
          "visibilitychange",
          syncAnimation
        );

        if (reducedMotion.removeEventListener) {
          reducedMotion.removeEventListener(
            "change",
            syncAnimation
          );
        } else {
          reducedMotion.removeListener(
            syncAnimation
          );
        }

        layers.forEach((layer) => {
          layer.canvas.remove();
        });

        host.classList.remove("snow-active");
      }
    };
  }

  function init() {
    const host =
      document.querySelector(".md-main");

    if (
      activeInstance &&
      activeInstance.host === host &&
      host.isConnected &&
      activeInstance.connected()
    ) {
      return;
    }

    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }

    if (host) {
      activeInstance = createSnow(host);
    }
  }

  if (typeof document$ !== "undefined") {
    document$.subscribe(init);
  } else if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      init,
      { once: true }
    );
  } else {
    init();
  }
})();