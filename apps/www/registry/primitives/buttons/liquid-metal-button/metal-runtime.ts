import type {
  MetalOptions,
  Uniforms,
} from "@/registry/primitives/shaders/liquid-metal-background/defs";
import { LiquidMetalRenderer } from "@/registry/primitives/shaders/liquid-metal-background/runtime";
import { FRAGMENT_SHADER } from "@/registry/primitives/shaders/liquid-metal-background/shaders";

import {
  CANVAS_PADDING,
  createButtonUniforms,
  FRAME_INTERVAL,
  HALO_BLUR,
} from "./defs";

interface Target {
  button: HTMLButtonElement;
  ring: HTMLCanvasElement;
  halo: HTMLCanvasElement | null;
}

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.max(0, radius));
  ctx.fill();
};

/**
 * Renders one shared chrome surface and copies it, clipped to each button's
 * rounded shape, into a ring and a soft halo canvas. No data attributes.
 */
export class MetalButtonEffect {
  private readonly host: HTMLDivElement;
  private readonly renderer: LiquidMetalRenderer;
  private readonly targets = new Map<HTMLButtonElement, Target>();
  private raf: number | null = null;
  private lastFrame = 0;

  constructor(uniforms: Uniforms, speed: number) {
    this.host = document.createElement("div");
    this.host.setAttribute("aria-hidden", "true");
    Object.assign(this.host.style, {
      height: "80px",
      left: "0",
      opacity: "0",
      pointerEvents: "none",
      position: "fixed",
      top: "0",
      width: "280px",
      zIndex: "-1",
    });
    document.body.append(this.host);
    this.renderer = new LiquidMetalRenderer(
      this.host,
      FRAGMENT_SHADER,
      uniforms,
      speed
    );
    this.raf = requestAnimationFrame(this.tick);
  }

  register = (button: HTMLButtonElement): void => {
    if (this.targets.has(button)) {
      return;
    }
    const ring = document.createElement("canvas");
    ring.className = "metal-ring";
    Object.assign(ring.style, {
      height: `calc(100% + ${CANVAS_PADDING * 2}px)`,
      left: `-${CANVAS_PADDING}px`,
      pointerEvents: "none",
      position: "absolute",
      top: `-${CANVAS_PADDING}px`,
      width: `calc(100% + ${CANVAS_PADDING * 2}px)`,
      zIndex: "-1",
    });
    ring.setAttribute("aria-hidden", "true");
    button.prepend(ring);

    let halo: HTMLCanvasElement | null = null;
    const probe = document.createElement("canvas").getContext("2d");
    if (probe?.filter === "none") {
      halo = document.createElement("canvas");
      halo.className =
        "metal-halo opacity-45 transition-opacity duration-[450ms] group-focus-visible:opacity-90 group-hover:opacity-90";
      Object.assign(halo.style, {
        height: `calc(100% + ${CANVAS_PADDING * 2}px)`,
        left: `-${CANVAS_PADDING}px`,
        pointerEvents: "none",
        position: "absolute",
        top: `-${CANVAS_PADDING}px`,
        width: `calc(100% + ${CANVAS_PADDING * 2}px)`,
        zIndex: "-2",
      });
      halo.setAttribute("aria-hidden", "true");
      button.prepend(halo);
    }
    this.targets.set(button, { button, halo, ring });
    this.paint(this.targets.get(button) as Target);
  };

  unregister = (button: HTMLButtonElement): void => {
    const target = this.targets.get(button);
    if (!target) {
      return;
    }
    target.ring.remove();
    target.halo?.remove();
    this.targets.delete(button);
  };

  setOptions = (options: MetalOptions): void => {
    this.renderer.setUniforms(createButtonUniforms(options));
  };

  setSpeed = (speed: number): void => {
    this.renderer.setSpeed(speed);
  };

  getCanvas = (): HTMLCanvasElement => this.renderer.getCanvas();

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    if (now - this.lastFrame < FRAME_INTERVAL || document.hidden) {
      return;
    }
    this.lastFrame = now;
    for (const target of this.targets.values()) {
      this.paint(target);
    }
  };

  private paint = ({ button, halo, ring }: Target): void => {
    const source = this.host.querySelector("canvas");
    if (!source || !button.isConnected) {
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = button.offsetWidth;
    const height = button.offsetHeight;
    if (width === 0 || height === 0) {
      return;
    }
    const padding = CANVAS_PADDING * dpr;
    const pixelWidth = Math.ceil((width + CANVAS_PADDING * 2) * dpr);
    const pixelHeight = Math.ceil((height + CANVAS_PADDING * 2) * dpr);
    const radius =
      Number.parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0;

    if (ring.width !== pixelWidth || ring.height !== pixelHeight) {
      ring.width = pixelWidth;
      ring.height = pixelHeight;
      if (halo) {
        halo.width = pixelWidth;
        halo.height = pixelHeight;
      }
    }
    const ctx = ring.getContext("2d");
    if (!ctx) {
      return;
    }
    const scale = Math.max(
      (width * dpr) / source.width,
      (height * dpr) / source.height
    );
    const sampleWidth = (width * dpr) / scale;
    const sampleHeight = (height * dpr) / scale;

    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(
      source,
      (source.width - sampleWidth) / 2,
      (source.height - sampleHeight) / 2,
      sampleWidth,
      sampleHeight,
      padding,
      padding,
      width * dpr,
      height * dpr
    );
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = "#fff";
    roundRect(ctx, padding, padding, width * dpr, height * dpr, radius * dpr);
    ctx.globalCompositeOperation = "source-over";

    if (!halo) {
      return;
    }
    const haloCtx = halo.getContext("2d");
    if (!haloCtx) {
      return;
    }
    haloCtx.globalCompositeOperation = "copy";
    haloCtx.filter = `blur(${HALO_BLUR * dpr}px)`;
    haloCtx.drawImage(ring, 0, 0);
    haloCtx.filter = "none";
    haloCtx.globalCompositeOperation = "destination-out";
    roundRect(
      haloCtx,
      padding + 1,
      padding + 1,
      width * dpr - 2,
      height * dpr - 2,
      radius * dpr
    );
    haloCtx.globalCompositeOperation = "source-over";
  };

  dispose = (): void => {
    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    for (const target of this.targets.values()) {
      target.ring.remove();
      target.halo?.remove();
    }
    this.targets.clear();
    this.renderer.dispose();
    this.host.remove();
  };
}
