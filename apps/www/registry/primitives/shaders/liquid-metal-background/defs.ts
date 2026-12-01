export type Rgba = [number, number, number, number];
export type UniformValue = number | boolean | Rgba;
export type Uniforms = Record<string, UniformValue>;

export interface MetalOptions {
  angle: number;
  colorBack: string;
  colorTint: string;
  contour: number;
  distortion: number;
  repetition: number;
  scale: number;
  shiftBlue: number;
  shiftRed: number;
  softness: number;
}

export const DEFAULT_OPTIONS: MetalOptions = {
  angle: 70,
  colorBack: "#ffffffff",
  colorTint: "#ffffffff",
  contour: 0.6,
  distortion: 0.09,
  repetition: 2.2,
  scale: 1,
  shiftBlue: 0.35,
  shiftRed: 0.35,
  softness: 0.14,
};

/** Parses a hex color (3, 4, 6 or 8 digits) into normalized RGBA components. */
export const parseColor = (value: string, fallback: Rgba): Rgba => {
  const hex = value.trim().replace(/^#/, "");
  const expanded =
    hex.length === 3 || hex.length === 4
      ? hex
          .split("")
          .map((digit) => digit + digit)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(expanded)) {
    return fallback;
  }
  return [
    Number.parseInt(expanded.slice(0, 2), 16) / 255,
    Number.parseInt(expanded.slice(2, 4), 16) / 255,
    Number.parseInt(expanded.slice(4, 6), 16) / 255,
    expanded.length === 8 ? Number.parseInt(expanded.slice(6, 8), 16) / 255 : 1,
  ];
};

/** Builds the uniform set for the full-fill (shape: none) liquid-metal shader. */
export const createUniforms = (options: MetalOptions): Uniforms => ({
  u_angle: options.angle,
  u_colorBack: parseColor(options.colorBack, [0, 0, 0, 0]),
  u_colorTint: parseColor(options.colorTint, [1, 1, 1, 1]),
  u_contour: options.contour,
  u_distortion: options.distortion,
  u_fit: 1,
  u_imageAspectRatio: 1,
  u_isImage: false,
  u_offsetX: 0,
  u_offsetY: 0,
  u_originX: 0.5,
  u_originY: 0.5,
  u_repetition: options.repetition,
  u_rotation: 0,
  u_scale: options.scale,
  u_shape: 0,
  u_shiftBlue: options.shiftBlue,
  u_shiftRed: options.shiftRed,
  u_softness: options.softness,
  u_worldHeight: 0,
  u_worldWidth: 0,
});
