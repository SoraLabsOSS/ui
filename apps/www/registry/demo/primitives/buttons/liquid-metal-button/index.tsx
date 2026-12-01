"use client";

import { LiquidMetalButton } from "@/registry/primitives/buttons/liquid-metal-button";

export interface LiquidMetalButtonDemoProps {
  angle?: number;
  contour?: number;
  distortion?: number;
  magnetic?: number;
  repetition?: number;
  softness?: number;
}

export const LiquidMetalButtonDemo = ({
  angle = 80,
  contour = 0.5,
  distortion = 0.1,
  magnetic = 0.15,
  repetition = 1.7,
  softness = 0.1,
}: LiquidMetalButtonDemoProps) => (
  <div className="border-border/50 flex min-h-75 w-full items-center justify-center rounded-2xl border bg-white p-10">
    <LiquidMetalButton
      angle={angle}
      className="h-10 rounded-[0.625rem] px-6 text-[0.9375rem] text-black"
      contour={contour}
      distortion={distortion}
      magnetic={magnetic}
      repetition={repetition}
      softness={softness}
    >
      Send
    </LiquidMetalButton>
  </div>
);
