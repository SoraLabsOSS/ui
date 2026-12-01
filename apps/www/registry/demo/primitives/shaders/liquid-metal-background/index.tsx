"use client";

import { LiquidMetalBackground } from "@/registry/primitives/shaders/liquid-metal-background";

export interface LiquidMetalBackgroundDemoProps {
  angle?: number;
  contour?: number;
  distortion?: number;
  repetition?: number;
  shiftBlue?: number;
  shiftRed?: number;
  softness?: number;
}

export const LiquidMetalBackgroundDemo = ({
  angle = 70,
  contour = 0.6,
  distortion = 0.09,
  repetition = 2.2,
  shiftBlue = 0.35,
  shiftRed = 0.35,
  softness = 0.14,
}: LiquidMetalBackgroundDemoProps) => (
  <div className="border-border/50 relative h-95 w-full overflow-hidden rounded-2xl border bg-white shadow-2xl">
    <LiquidMetalBackground
      angle={angle}
      className="absolute inset-0"
      contour={contour}
      distortion={distortion}
      repetition={repetition}
      shiftBlue={shiftBlue}
      shiftRed={shiftRed}
      softness={softness}
    />
  </div>
);
