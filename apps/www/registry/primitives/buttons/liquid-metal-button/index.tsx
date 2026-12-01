"use client";

import { cn } from "@workspace/ui/lib/utils";
import type { HTMLMotionProps } from "motion/react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";

import type { MetalOptions } from "@/registry/primitives/shaders/liquid-metal-background/defs";

import { createButtonUniforms, DEFAULT_BUTTON_OPTIONS } from "./defs";
import { MetalButtonEffect } from "./metal-runtime";

export interface LiquidMetalButtonProps extends Omit<
  HTMLMotionProps<"button">,
  "children"
> {
  /** Content rendered above the chrome surface. */
  children?: ReactNode;
  /**
   * Angle of the chrome stripes, in degrees.
   * @default 80
   */
  angle?: number;
  /**
   * Backdrop color underneath the chrome, as a hex string with alpha.
   * @default "#00000000"
   */
  colorBack?: string;
  /**
   * Tint color blended over the chrome, as a hex string with alpha.
   * @default "#ffffffff"
   */
  colorTint?: string;
  /**
   * Edge hardness and stripe warping, from 0 to 1.
   * @default 0.5
   */
  contour?: number;
  /**
   * Distortion strength applied to the shape edges.
   * @default 0.1
   */
  distortion?: number;
  /**
   * How far the button follows the pointer. Set to 0 to disable.
   * @default 0.15
   */
  magnetic?: number;
  /**
   * Number of chrome stripes across the surface.
   * @default 1.7
   */
  repetition?: number;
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
   * @default 0.1
   */
  softness?: number;
  /** Ref forwarded to the underlying button element. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * LiquidMetalButton renders a chrome surface clipped to the button's rounded
 * shape, with an optional magnetic pointer response. Parameters are typed
 * props — no configuration data attributes are used.
 */
export const LiquidMetalButton = ({
  angle = DEFAULT_BUTTON_OPTIONS.angle,
  children,
  className,
  colorBack = DEFAULT_BUTTON_OPTIONS.colorBack,
  colorTint = DEFAULT_BUTTON_OPTIONS.colorTint,
  contour = DEFAULT_BUTTON_OPTIONS.contour,
  distortion = DEFAULT_BUTTON_OPTIONS.distortion,
  magnetic = 0.15,
  onPointerLeave,
  onPointerMove,
  ref,
  repetition = DEFAULT_BUTTON_OPTIONS.repetition,
  shiftBlue = DEFAULT_BUTTON_OPTIONS.shiftBlue,
  shiftRed = DEFAULT_BUTTON_OPTIONS.shiftRed,
  softness = DEFAULT_BUTTON_OPTIONS.softness,
  style,
  ...props
}: LiquidMetalButtonProps) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const effectRef = useRef<MetalButtonEffect | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const reduceMotion = Boolean(useReducedMotion());
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { damping: 25, stiffness: 300 });
  const springY = useSpring(y, { damping: 25, stiffness: 300 });

  const options = useMemo<MetalOptions>(
    () => ({
      angle,
      colorBack,
      colorTint,
      contour,
      distortion,
      repetition,
      scale: 1,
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
      shiftBlue,
      shiftRed,
      softness,
    ]
  );
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const speedRef = useRef(reduceMotion ? 0 : 1);
  speedRef.current = reduceMotion ? 0 : 1;

  useEffect(() => {
    const button = buttonRef.current;
    if (!button) {
      return;
    }
    let effect: MetalButtonEffect | null = null;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setUnsupported(true);
    };
    try {
      effect = new MetalButtonEffect(
        createButtonUniforms(optionsRef.current),
        speedRef.current
      );
      effect
        .getCanvas()
        .addEventListener("webglcontextlost", handleContextLost);
      effect.register(button);
      effectRef.current = effect;
    } catch {
      setUnsupported(true);
    }
    return () => {
      effect
        ?.getCanvas()
        .removeEventListener("webglcontextlost", handleContextLost);
      effect?.dispose();
      effectRef.current = null;
    };
    // The effect is created once; prop changes update uniforms in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    effectRef.current?.setOptions(options);
  }, [options]);

  useEffect(() => {
    effectRef.current?.setSpeed(reduceMotion ? 0 : 1);
  }, [reduceMotion]);

  return (
    <motion.button
      className={cn(
        "group relative isolate inline-flex items-center justify-center bg-transparent",
        unsupported && "bg-neutral-200 text-neutral-700",
        className
      )}
      onPointerLeave={(event) => {
        x.set(0);
        y.set(0);
        onPointerLeave?.(event);
      }}
      onPointerMove={(event) => {
        if (!reduceMotion && magnetic !== 0) {
          const rect = event.currentTarget.getBoundingClientRect();
          x.set((event.clientX - rect.left - rect.width / 2) * magnetic);
          y.set((event.clientY - rect.top - rect.height / 2) * magnetic);
        }
        onPointerMove?.(event);
      }}
      ref={(node) => {
        buttonRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          (ref as { current: HTMLButtonElement | null }).current = node;
        }
      }}
      style={{ x: springX, y: springY, ...style }}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2.5px] rounded-[calc(var(--radius-button,0.625rem)-2.5px)] bg-[#ffffff6b] shadow-[inset_0_1px_#ffffffcc,inset_0_-1px_#1616150f] backdrop-blur-[9px] backdrop-saturate-[1.5] transition-[background-color,backdrop-filter] duration-[450ms] group-hover:bg-[#ffffff38] group-focus-visible:bg-[#ffffff38]"
      />
      <span className="relative z-10 inline-flex items-center">{children}</span>
    </motion.button>
  );
};
