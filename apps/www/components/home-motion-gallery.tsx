"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const DiaTextRevealDemo = dynamic(
  () => import("@/registry/demo/primitives/texts/dia-text-reveal")
);
const TextRollDemo = dynamic(
  () => import("@/registry/demo/primitives/texts/text-roll")
);
const TextFlip = dynamic(() =>
  import("@/registry/primitives/texts/text-flip").then(
    (module) => module.TextFlip
  )
);
const LiquidMetalButtonDemo = dynamic(() =>
  import("@/registry/demo/primitives/buttons/liquid-metal-button").then(
    (module) => module.LiquidMetalButtonDemo
  )
);
const HighlightDemo = dynamic(() =>
  import("@/registry/demo/primitives/effects/highlight").then(
    (module) => module.HighlightDemo
  )
);
const MagneticCardsDemo = dynamic(
  () => import("@/registry/demo/primitives/effects/magnetic-cards")
);
const NativeWipeRevealDemo = dynamic(() =>
  import("@/registry/demo/primitives/effects/skeleton-shimmer").then(
    (module) => module.SkeletonShimmerDemo
  )
);

function LazyPreview({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    if (!("IntersectionObserver" in window)) {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="home-motion-card__preview" ref={ref}>
      {isNearViewport ? children : null}
    </div>
  );
}

function PreviewCard({
  children,
  className,
  href,
  title,
}: {
  children: ReactNode;
  className: string;
  href: string;
  title: string;
}) {
  return (
    <article className={`home-motion-card ${className}`}>
      <LazyPreview>{children}</LazyPreview>
      <Link className="home-motion-card__label" href={href}>
        {title}
      </Link>
    </article>
  );
}

export function HomeMotionGallery() {
  return (
    <section
      aria-labelledby="home-motion-gallery-title"
      className="home-motion-gallery"
    >
      <div className="home-motion-gallery__heading">
        <h2 id="home-motion-gallery-title">A few pieces you can try.</h2>
      </div>

      <div className="home-motion-gallery__grid">
        <PreviewCard
          className="home-motion-card--wide home-motion-card--dia"
          href="/motion/dia-text-reveal"
          title="Dia Text Reveal"
        >
          <DiaTextRevealDemo />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--wide home-motion-card--roll"
          href="/motion/text-roll"
          title="Text Roll"
        >
          <TextRollDemo />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--half home-motion-card--flip"
          href="/motion/text-flip"
          title="Text Flip"
        >
          <TextFlip
            className="text-sm font-normal tracking-tight uppercase"
            text="HELLO@SORALABS.STUDIO"
          />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--half home-motion-card--liquid"
          href="/motion/liquid-metal-button"
          title="Liquid Metal Button"
        >
          <LiquidMetalButtonDemo />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--half home-motion-card--highlight"
          href="/motion/highlight"
          title="Highlight"
        >
          <HighlightDemo />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--tall home-motion-card--magnetic"
          href="/motion/magnetic-cards"
          title="Magnetic Cards"
        >
          <MagneticCardsDemo />
        </PreviewCard>

        <PreviewCard
          className="home-motion-card--full-demo"
          href="/motion/skeleton-shimmer"
          title="Native View Transitions Wipe Reveal"
        >
          <NativeWipeRevealDemo />
        </PreviewCard>
      </div>
    </section>
  );
}
