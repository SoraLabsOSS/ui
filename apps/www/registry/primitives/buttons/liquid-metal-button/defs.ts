import type { MetalOptions } from "@/registry/primitives/shaders/liquid-metal-background/defs";
import { createUniforms as createSurfaceUniforms } from "@/registry/primitives/shaders/liquid-metal-background/defs";

/** Chrome settings that match the original Send button. */
export const DEFAULT_BUTTON_OPTIONS: MetalOptions = {
  angle: 80,
  colorBack: "#00000000",
  colorTint: "#ffffffff",
  contour: 0.5,
  distortion: 0.1,
  repetition: 1.7,
  scale: 1,
  shiftBlue: 0.35,
  shiftRed: 0.35,
  softness: 0.1,
};

export const createButtonUniforms = (options: MetalOptions) =>
  createSurfaceUniforms(options);

export const CANVAS_PADDING = 18;
export const HALO_BLUR = 7;
export const FRAME_INTERVAL = 1000 / 30;
