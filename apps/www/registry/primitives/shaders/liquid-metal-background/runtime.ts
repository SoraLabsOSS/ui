import type { UniformValue, Uniforms } from "./defs";
import { VERTEX_SHADER } from "./shaders";

const MAX_PIXEL_COUNT = 1_638_400;
const INITIAL_FRAME_MS = 2400;
const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

const compileShader = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("LiquidMetalBackground: could not create a WebGL shader.");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "unknown error";
    gl.deleteShader(shader);
    throw new Error(`LiquidMetalBackground: shader compile failed: ${log}`);
  }
  return shader;
};

/**
 * Mobile GPUs often expose low-precision mediump floats. The original shader
 * upgrades both sources to highp in that case; without it the final noise hash
 * overflows and the surface renders black.
 */
const upgradePrecision = (
  gl: WebGL2RenderingContext,
  source: string
): string => {
  const info = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT);
  if (!info || info.precision >= 23) {
    return source;
  }
  return source
    .replaceAll(
      /precision\s+(lowp|mediump)\s+float;/g,
      "precision highp float;"
    )
    .replaceAll(
      /\b(uniform|varying|attribute)\s+(lowp|mediump)\s+(\w+)/g,
      "$1 highp $3"
    );
};

const createProgram = (
  gl: WebGL2RenderingContext,
  fragmentShader: string
): WebGLProgram => {
  const vertex = compileShader(
    gl,
    gl.VERTEX_SHADER,
    upgradePrecision(gl, VERTEX_SHADER)
  );
  const fragment = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    upgradePrecision(gl, fragmentShader)
  );
  const program = gl.createProgram();
  if (!program) {
    throw new Error("LiquidMetalBackground: could not create a WebGL program.");
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "unknown error";
    gl.deleteProgram(program);
    throw new Error(`LiquidMetalBackground: shader link failed: ${log}`);
  }
  return program;
};

const isSame = (a: UniformValue | undefined, b: UniformValue): boolean =>
  a === b ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((value, index) => value === b[index]));

/**
 * Minimal WebGL2 runner for the liquid-metal fragment shader. Owns its canvas,
 * pauses when off-screen or when the tab is hidden, and disposes on cleanup.
 */
export class LiquidMetalRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly locations = new Map<string, WebGLUniformLocation | null>();
  private readonly cache = new Map<string, UniformValue>();
  private readonly document: Document;
  private uniforms: Uniforms;
  private speed: number;
  private frame = INITIAL_FRAME_MS;
  private lastTime = 0;
  private raf: number | null = null;
  private visible = true;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  constructor(
    container: HTMLElement,
    fragmentShader: string,
    uniforms: Uniforms,
    speed = 1
  ) {
    this.document = container.ownerDocument;
    this.canvas = this.document.createElement("canvas");
    this.canvas.setAttribute("aria-hidden", "true");
    Object.assign(this.canvas.style, {
      borderRadius: "inherit",
      contain: "strict",
      display: "block",
      inset: "0",
      pointerEvents: "none",
      position: "absolute",
      width: "100%",
      height: "100%",
      zIndex: "-1",
    });
    container.prepend(this.canvas);

    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
    });
    if (!gl) {
      this.canvas.remove();
      throw new Error(
        "LiquidMetalBackground: WebGL2 is not supported in this browser."
      );
    }
    this.gl = gl;
    this.program = createProgram(gl, fragmentShader);
    this.uniforms = uniforms;
    this.speed = speed;
    this.lastTime = performance.now();

    gl.useProgram(this.program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(this.program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    for (const name of [
      ...Object.keys(uniforms),
      "u_time",
      "u_resolution",
      "u_pixelRatio",
    ]) {
      this.locations.set(name, gl.getUniformLocation(this.program, name));
    }

    this.resizeObserver = new ResizeObserver(() => this.resize(container));
    this.resizeObserver.observe(container);
    if (typeof IntersectionObserver !== "undefined") {
      this.intersectionObserver = new IntersectionObserver(([entry]) => {
        this.visible = entry?.isIntersecting ?? true;
        this.updateSpeed();
      });
      this.intersectionObserver.observe(container);
    }
    this.document.addEventListener("visibilitychange", this.updateSpeed);
    this.resize(container);
    this.updateSpeed();
  }

  private resize = (container: HTMLElement): void => {
    const { gl } = this;
    const dpr = Math.max(this.document.defaultView?.devicePixelRatio ?? 1, 1);
    let width = Math.max(1, Math.round(container.clientWidth * dpr)) || 1;
    let height = Math.max(1, Math.round(container.clientHeight * dpr)) || 1;
    const fit = Math.sqrt(MAX_PIXEL_COUNT / (width * height));
    if (fit < 1) {
      width = Math.round(width * fit);
      height = Math.round(height * fit);
    }
    if (
      this.canvas.width === width &&
      this.canvas.height === height &&
      this.raf !== null
    ) {
      return;
    }
    this.canvas.width = width;
    this.canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(this.locations.get("u_resolution") ?? null, width, height);
    gl.uniform1f(
      this.locations.get("u_pixelRatio") ?? null,
      width / Math.max(1, container.clientWidth)
    );
    this.render(performance.now());
  };

  private applyUniforms = (): void => {
    const { gl } = this;
    for (const [name, value] of Object.entries(this.uniforms)) {
      if (isSame(this.cache.get(name), value)) {
        continue;
      }
      this.cache.set(name, value);
      const location = this.locations.get(name);
      if (!location) {
        continue;
      }
      if (typeof value === "number") {
        gl.uniform1f(location, value);
      } else if (typeof value === "boolean") {
        gl.uniform1i(location, Number(value));
      } else {
        gl.uniform4fv(location, value);
      }
    }
  };

  private render = (now: number): void => {
    if (this.disposed) {
      return;
    }
    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    const { gl } = this;
    this.frame += (now - this.lastTime) * this.speed;
    this.lastTime = now;
    this.applyUniforms();
    gl.uniform1f(this.locations.get("u_time") ?? null, this.frame * 0.001);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.raf = this.speed === 0 ? null : requestAnimationFrame(this.render);
  };

  private updateSpeed = (): void => {
    const effective =
      this.speed === 0 || this.document.hidden || !this.visible
        ? 0
        : this.speed;
    if (effective === 0) {
      if (this.raf !== null) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      this.lastTime = performance.now();
      this.render(this.lastTime);
      return;
    }
    if (this.raf === null) {
      this.lastTime = performance.now();
      this.raf = requestAnimationFrame(this.render);
    }
  };

  setUniforms = (uniforms: Uniforms): void => {
    this.uniforms = uniforms;
    this.render(performance.now());
  };

  setSpeed = (speed: number): void => {
    this.speed = speed;
    this.updateSpeed();
  };

  /** Canvas element, exposed so consumers can react to WebGL context loss. */
  getCanvas = (): HTMLCanvasElement => this.canvas;

  dispose = (): void => {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.document.removeEventListener("visibilitychange", this.updateSpeed);
    this.gl.deleteProgram(this.program);
    // Browsers cap live WebGL contexts; releasing eagerly keeps repeated
    // preview remounts from evicting the page-transition shader's context.
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.remove();
  };
}
