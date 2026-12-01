"use client";

import {
  ScrollArea,
  ScrollViewport,
} from "@workspace/ui/components/ui/scroll-area";
import { cn } from "@workspace/ui/lib/utils";
import { LayoutGroup } from "motion/react";
import type * as React from "react";
import { useEffect, useRef } from "react";

import {
  DocsShellEffectsProvider,
  DocsShellHoverHighlight,
  DocsShellHoverProvider,
  useDocsShellHover,
} from "./context";
import { DOCS_SIDEBAR_SCROLL_VIEWPORT_ATTR } from "./scroll-active-nearest";

export function DocsShellContent({
  children,
  className,
  viewportClassName,
}: {
  children: React.ReactNode;
  className?: string;
  viewportClassName?: string;
}) {
  const { containerRef } = useDocsShellHover();
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const updateFades = () => {
      viewport.dataset.fadeTop = String(viewport.scrollTop > 0);
      viewport.dataset.fadeBottom = String(
        viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 1
      );
    };

    updateFades();
    viewport.addEventListener("scroll", updateFades, { passive: true });
    const observer = new ResizeObserver(updateFades);
    observer.observe(viewport);
    if (viewport.firstElementChild) {
      observer.observe(viewport.firstElementChild);
    }

    return () => {
      viewport.removeEventListener("scroll", updateFades);
      observer.disconnect();
    };
  }, []);

  return (
    <ScrollArea className={cn("min-h-0 flex-1", className)} type="scroll">
      <ScrollViewport
        {...{ [DOCS_SIDEBAR_SCROLL_VIEWPORT_ATTR]: "" }}
        className={cn(
          "docs-sidebar-fade overscroll-y-contain p-4 pt-0",
          viewportClassName
        )}
        ref={viewportRef}
      >
        <div className="relative px-1" ref={containerRef}>
          <DocsShellHoverHighlight />
          <LayoutGroup id="docs-shell-nav">{children}</LayoutGroup>
        </div>
      </ScrollViewport>
    </ScrollArea>
  );
}

export interface DocsShellProps {
  children: React.ReactNode;
  className?: string;
  defaultEffectsEnabled?: boolean;
}

export function DocsShell({
  children,
  className,
  defaultEffectsEnabled = true,
}: DocsShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <DocsShellEffectsProvider defaultEnabled={defaultEffectsEnabled}>
      <DocsShellHoverProvider containerRef={containerRef}>
        <aside
          className={cn(
            "bg-background relative flex min-h-0 w-full flex-1 flex-col overflow-hidden",
            className
          )}
        >
          {children}
        </aside>
      </DocsShellHoverProvider>
    </DocsShellEffectsProvider>
  );
}

export function DocsShellHeader({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("shrink-0 px-3 pt-4 pb-2", className)}>{children}</div>
  );
}

export function DocsShellFooter({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("shrink-0 px-3 pt-2 pb-4", className)}>{children}</div>
  );
}
