"use client";

import { cn } from "@workspace/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithoutRef, Ref } from "react";

import type { MetalOptions } from "./defs";
import { createUniforms, DEFAULT_OPTIONS } from "./defs";
import { LiquidMetalRenderer } from "./runtime";
import { FRAGMENT_SHADER } from "./shaders";

export interface LiquidMetalBackgroundProps extends ComponentPropsWithoutRef<"div"> {
  /**
   * Angle of the chrome stripes, in degrees.
   * @default 70
   */
  angle?: number;
  /** Backdrop color underneath the metal, as a hex string with alpha. @default "#ffffffff" */
  colorBack?: string;
  /** Tint color blended over the metal, as a hex string with alpha. @default "#ffffffff" */
  colorTint?: string;
  /**
   * Edge hardness and stripe warping, from 0 to 1.
   * @default 0.6
   */
  contour?: number;
  /**
   * Distortion strength applied to the shape edges.
   * @default 0.09
   */
  distortion?: number;
  /**
   * Number of chrome stripes across the surface.
   * @default 2.2
   */
  repetition?: number;
  /**
   * Zoom of the metal pattern.
   * @default 1
   */
  scale?: number;
  /**
   * Blue-channel color dispersion.
   * @default 0.35
   */
  shiftBlue?: number;
  /**
   * Red-channel color dispersion.
   * @default 0.35
   */
  shiftRed?: number;
  /**
   * Softness of the stripe transitions.
   * @default 0.14
   */
  softness?: number;
  /**
   * Animation speed multiplier. Reduced-motion users always get a static frame.
   * @default 1
   */
  speed?: number;
  /** Ref forwarded to the container element that holds the canvas. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * LiquidMetalBackground renders the full-bleed liquid chrome surface as a
 * WebGL2 canvas behind its children. It needs no data attributes: every
 * shader parameter is a typed prop.
 */
export const LiquidMetalBackground = ({
  angle = DEFAULT_OPTIONS.angle,
  colorBack = DEFAULT_OPTIONS.colorBack,
  colorTint = DEFAULT_OPTIONS.colorTint,
  contour = DEFAULT_OPTIONS.contour,
  distortion = DEFAULT_OPTIONS.distortion,
  repetition = DEFAULT_OPTIONS.repetition,
  scale = DEFAULT_OPTIONS.scale,
  shiftBlue = DEFAULT_OPTIONS.shiftBlue,
  shiftRed = DEFAULT_OPTIONS.shiftRed,
  softness = DEFAULT_OPTIONS.softness,
  speed = 1,
  className,
  style,
  ref,
  ...props
}: LiquidMetalBackgroundProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<LiquidMetalRenderer | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const reduceMotion = Boolean(useReducedMotion());

  const options = useMemo<MetalOptions>(
    () => ({
      angle,
      colorBack,
      colorTint,
      contour,
      distortion,
      repetition,
      scale,
      shiftBlue,
      shiftRed,
      softness,
    }),
    [
      angle,
      colorBack,
      colorTint,
      contour,
      distortion,
      repetition,
      scale,
      shiftBlue,
      shiftRed,
      softness,
    ]
  );
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    let renderer: LiquidMetalRenderer | null = null;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setUnsupported(true);
    };
    try {
      renderer = new LiquidMetalRenderer(
        container,
        FRAGMENT_SHADER,
        createUniforms(optionsRef.current),
        reduceMotion ? 0 : speedRef.current
      );
      renderer
        .getCanvas()
        .addEventListener("webglcontextlost", handleContextLost);
      rendererRef.current = renderer;
    } catch {
      container.querySelector("canvas")?.remove();
      setUnsupported(true);
    }
    return () => {
      renderer
        ?.getCanvas()
        .removeEventListener("webglcontextlost", handleContextLost);
      renderer?.dispose();
      rendererRef.current = null;
    };
    // The renderer is created once; later prop changes update uniforms in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rendererRef.current?.setUniforms(createUniforms(options));
  }, [options]);

  useEffect(() => {
    rendererRef.current?.setSpeed(reduceMotion ? 0 : speed);
  }, [reduceMotion, speed]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative isolate h-full w-full overflow-hidden [&>canvas]:inset-0 [&>canvas]:size-full",
        className
      )}
      ref={(node) => {
        containerRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          (ref as { current: HTMLDivElement | null }).current = node;
        }
      }}
      style={
        unsupported
          ? {
              background:
                "radial-gradient(120% 120% at 50% 0%, #ffffff 0%, #9aa0aa 55%, #f2f3f6 100%)",
              ...style,
            }
          : style
      }
      {...props}
    />
  );
};
