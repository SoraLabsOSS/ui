"use client";

/**
 * Text shift hover — per-character horizontal slide-and-swap.
 * Each letter exits to the right, jumps to the left edge, and slides back in
 * with a stagger. No underline or other decoration is included.
 */

import { cn } from "@workspace/ui/lib/utils";
import {
  animate,
  stagger as staggerDelay,
  useReducedMotion,
} from "motion/react";
import { forwardRef, useCallback, useRef } from "react";
import type { HTMLAttributes } from "react";

const NBSP = "\u00A0";

const SHIFT_EASING = [
  [0.33, 1, 0.68, 1],
  "linear",
  [0.33, 1, 0.68, 1],
] as const;

export type TextShiftHoverProps = Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children"
> & {
  /** Text to render. Each character becomes an independently animated glyph. */
  children: string;
  /** Slide duration in seconds.
   * @default 0.7
   */
  duration?: number;
  /** Delay between adjacent letters in seconds. Total spread is capped at 0.35s.
   * @default 0.03
   */
  stagger?: number;
};

export const TextShiftHover = forwardRef<HTMLSpanElement, TextShiftHoverProps>(
  ({ children, className, duration = 0.7, stagger = 0.03, ...props }, ref) => {
    const reduced = useReducedMotion();
    const rootRef = useRef<HTMLSpanElement | null>(null);

    const setRef = useCallback(
      (node: HTMLSpanElement | null) => {
        rootRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    const play = useCallback(() => {
      const root = rootRef.current;
      if (reduced || !root) {
        return;
      }

      const letters = root.querySelectorAll<HTMLElement>("[data-shift-letter]");
      if (letters.length === 0) {
        return;
      }

      const step =
        letters.length > 1 ? Math.min(stagger, 0.35 / (letters.length - 1)) : 0;

      animate(
        letters,
        { x: ["0%", "105%", "-105%", "0%"] },
        {
          duration,
          times: [0, 0.4, 0.4, 1],
          ease: [...SHIFT_EASING],
          delay: staggerDelay(step),
        }
      );
    }, [duration, reduced, stagger]);

    return (
      <span
        ref={setRef}
        className={cn(
          "relative inline-block overflow-hidden align-top whitespace-nowrap",
          className
        )}
        onFocus={play}
        onMouseEnter={play}
        {...props}
      >
        <span className="sr-only">{children}</span>
        <span aria-hidden="true">
          {Array.from(children, (char, index) => (
            <span
              key={index}
              className="inline-block overflow-hidden align-top"
            >
              <span className="inline-block" data-shift-letter="">
                {char === " " ? NBSP : char}
              </span>
            </span>
          ))}
        </span>
      </span>
    );
  }
);

TextShiftHover.displayName = "TextShiftHover";
