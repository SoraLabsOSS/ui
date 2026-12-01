"use client";

import { UserButton } from "@workspace/auth-ui/components/auth/user/user-button";
import { useSession } from "@workspace/auth-ui/lib/auth-react";
import GithubIcon from "@workspace/ui/components/icons/github-icon";
import { SoraIcon } from "@workspace/ui/components/icons/sora-icon";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/ui/components/ui/navigation-menu";
import { cn } from "@workspace/ui/lib/utils";
import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { Navbar } from "fumadocs-ui/layouts/docs-client";
import { useSidebar } from "fumadocs-ui/provider";
import { ArrowUpRight, Bookmark, Menu, User2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { AskAiNavTrigger } from "@/components/ai/ask-ai-nav-trigger";
import {
  AUTH_MENU_LINKS,
  AuthNavMenuSkeleton,
} from "@/components/auth/auth-menu-skeletons";
import { CommandPaletteTrigger } from "@/components/command-palette/command-palette-trigger";
import {
  allowMobileSidebarOpen,
  isMobileSidebarCloseLocked,
  markMobileSidebarClosed,
  useSyncMobileSidebarPathname,
} from "@/components/docs-sidebar/sidebar-close-lock";
import { NavHeaderToc } from "@/components/docs/docs-header-toc";
import { usePageTransition } from "@/components/page-transition/page-transition-provider";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { isAuthEnabled } from "@/env";
import { useAuthNavPending } from "@/hooks/use-auth-nav-pending";
import { useBookmarkLoginDialog } from "@/hooks/use-bookmark-login-dialog";
import { authClient } from "@/lib/auth-client";
import { GITHUB_REPO_URL } from "@/lib/site";
import {
  Highlight,
  HighlightItem,
  useHighlight,
} from "@/registry/primitives/effects/highlight";
import { SkeletonTransition } from "@/registry/primitives/effects/skeleton";

const DOCS_GUIDE_URL = "/docs";
export interface NavProps {
  /** First primitive doc from Fumadocs root folders (meta.json root flag). */
  primitivesUrl: string;
  /** UI kit landing page (`/ui`). */
  uiUrl: string;
}

interface NavItem {
  title: string;
  url: string;
}

const BASE_NAV_ITEMS: NavItem[] = [{ title: "Docs", url: DOCS_GUIDE_URL }];

const RESOURCE_NAV_ITEMS: NavItem[] = [];

interface LibraryNavItem extends NavItem {
  /** Renders the item dimmed, non-interactive, with a "Soon" badge. */
  comingSoon?: boolean;
  description: string;
}

const LIBRARY_NAV_ITEMS = (
  primitivesUrl: string,
  uiUrl: string
): LibraryNavItem[] => [
  {
    title: "Motion",
    url: primitivesUrl,
    description: "Unstyled, animated building blocks powered by Motion.",
  },
  {
    title: "Icons",
    url: "/icons",
    description: "Animated icons with hover, tap, and view triggers.",
  },
  {
    title: "UI",
    url: uiUrl,
    description:
      "Styled app components built with Base UI, Radix UI and Motion.",
  },
  {
    title: "Blocks",
    url: "/blocks",
    description: "Fully-assembled layout showcases built from primitives.",
  },
];

const NAV_LINK_CLASS = cn(
  "h-8 justify-center rounded-md bg-transparent px-3 py-0 text-sm font-normal text-neutral-700 transition-colors duration-150 ease-out hover:bg-transparent hover:text-black focus:bg-transparent focus:text-black dark:text-neutral-200 dark:hover:text-white dark:focus:text-white",
  "data-[active=true]:bg-transparent data-[active=true]:text-black data-[active=true]:hover:bg-transparent data-[active=true]:focus:bg-transparent dark:data-[active=true]:text-white"
);

const HEADER_AUTH_NAV_ITEMS = AUTH_MENU_LINKS.filter(
  (item) => item.title !== "Settings"
);

function LibraryMenuContent({
  libraryItems,
}: {
  libraryItems: LibraryNavItem[];
}) {
  return (
    <Highlight
      className="bg-accent pointer-events-none rounded-sm"
      containerClassName="flex w-120 gap-2"
      mode="parent"
      trigger="hover"
    >
      <HighlightItem asChild value="sora-ui">
        <NavigationMenuLink
          asChild
          className="bg-muted/60 hover:bg-muted/60 focus:bg-muted data-[active=true]:bg-muted/60 data-[active=true]:hover:bg-muted/60 relative z-10 w-45 shrink-0 p-3"
        >
          <Link href={DOCS_GUIDE_URL}>
            <span className="bg-background flex size-9 items-center justify-center rounded-md border">
              <SoraIcon className="text-foreground" size="sm" />
            </span>
            <span className="mt-8 text-sm font-medium">Sora UI</span>
            <span className="text-muted-foreground mt-1 text-xs leading-relaxed">
              Fully animated, copy-paste component distribution.
            </span>
          </Link>
        </NavigationMenuLink>
      </HighlightItem>
      <div className="grid flex-1 grid-cols-2 content-start gap-1">
        {libraryItems.map((item) => {
          if (item.comingSoon) {
            return (
              <div
                aria-disabled="true"
                className="relative z-10 flex cursor-default flex-col gap-1 p-3 opacity-50"
                key={item.title}
              >
                <span className="flex items-center justify-between text-sm font-medium">
                  {item.title}
                  <span className="text-muted-foreground rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-normal">
                    Soon
                  </span>
                </span>
                <span className="text-muted-foreground text-xs leading-relaxed">
                  {item.description}
                </span>
              </div>
            );
          }
          return (
            <HighlightItem asChild key={item.title} value={item.title}>
              <NavigationMenuLink
                asChild
                className="relative z-10 gap-1 p-3 hover:bg-transparent data-[active=true]:bg-transparent data-[active=true]:hover:bg-transparent"
              >
                <Link href={item.url}>
                  <span className="flex items-center justify-between text-sm font-medium">
                    {item.title}
                    <ArrowUpRight className="text-muted-foreground size-3.5" />
                  </span>
                  <span className="text-muted-foreground text-xs leading-relaxed">
                    {item.description}
                  </span>
                </Link>
              </NavigationMenuLink>
            </HighlightItem>
          );
        })}
      </div>
    </Highlight>
  );
}

function NavMenuItems({
  hasSession,
  libraryItems,
  onRequireLogin,
  sessionPending,
}: {
  hasSession: boolean;
  libraryItems: LibraryNavItem[];
  onRequireLogin: (redirectUrl: string) => void;
  sessionPending: boolean;
}) {
  const pathname = usePathname();
  const { setActiveValue, clearBounds } = useHighlight();
  // Reset highlight bounds on route/auth change
  useEffect(() => {
    if (pathname !== undefined || sessionPending !== undefined) {
      setActiveValue(null);
      clearBounds();
    }
  }, [pathname, sessionPending, setActiveValue, clearBounds]);

  return (
    <>
      {BASE_NAV_ITEMS.map((item) => (
        <NavigationMenuItem key={item.title}>
          <HighlightItem asChild value={item.title}>
            <NavigationMenuLink asChild className={NAV_LINK_CLASS}>
              <Link href={item.url}>{item.title}</Link>
            </NavigationMenuLink>
          </HighlightItem>
        </NavigationMenuItem>
      ))}
      <NavigationMenuItem className="lg:hidden">
        <HighlightItem asChild value="Library">
          <NavigationMenuTrigger
            className={cn(
              NAV_LINK_CLASS,
              "data-[state=open]:bg-transparent data-[state=open]:text-black data-[state=open]:hover:bg-transparent data-[state=open]:focus:bg-transparent dark:data-[state=open]:text-white"
            )}
          >
            Library
          </NavigationMenuTrigger>
        </HighlightItem>
        <NavigationMenuContent>
          <LibraryMenuContent libraryItems={libraryItems} />
        </NavigationMenuContent>
      </NavigationMenuItem>
      {libraryItems.map((item) => (
        <NavigationMenuItem className="hidden lg:block" key={item.title}>
          <HighlightItem asChild value={item.title}>
            <NavigationMenuLink asChild className={NAV_LINK_CLASS}>
              <Link href={item.url}>{item.title}</Link>
            </NavigationMenuLink>
          </HighlightItem>
        </NavigationMenuItem>
      ))}
      {RESOURCE_NAV_ITEMS.map((item) => (
        <NavigationMenuItem key={item.title}>
          <HighlightItem asChild value={item.title}>
            <NavigationMenuLink asChild className={NAV_LINK_CLASS}>
              <Link href={item.url}>{item.title}</Link>
            </NavigationMenuLink>
          </HighlightItem>
        </NavigationMenuItem>
      ))}
      {isAuthEnabled() &&
        HEADER_AUTH_NAV_ITEMS.map((item) => (
          <NavigationMenuItem key={item.title}>
            <SkeletonTransition
              fadeDuration={0.25}
              loading={sessionPending}
              skeleton={<AuthNavMenuSkeleton width={item.skeletonWidth} />}
            >
              <HighlightItem
                asChild
                disabled={sessionPending}
                value={item.title}
              >
                <NavigationMenuLink asChild className={NAV_LINK_CLASS}>
                  <Link
                    href={item.url}
                    onClick={(event) => {
                      if (!hasSession) {
                        event.preventDefault();
                        onRequireLogin(item.url);
                      }
                    }}
                  >
                    {item.title}
                  </Link>
                </NavigationMenuLink>
              </HighlightItem>
            </SkeletonTransition>
          </NavigationMenuItem>
        ))}
    </>
  );
}

export const Nav = ({ primitivesUrl, uiUrl }: NavProps) => {
  useSyncMobileSidebarPathname();
  const { setOpen } = useSidebar();
  const { transitionTo } = usePageTransition();
  const { data: session } = useSession(authClient);
  const authNavPending = useAuthNavPending();
  const { loginDialog, openLoginDialog } = useBookmarkLoginDialog();
  const libraryItems = LIBRARY_NAV_ITEMS(primitivesUrl, uiUrl);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <Navbar
      className={cn(
        "bg-background/80 z-30 h-14 border-b px-(--fd-layout-offset) backdrop-blur-md transition-colors md:h-17",
        scrolled ? "border-border/40" : "border-transparent"
      )}
    >
      <div className="relative z-10 mx-auto flex h-full w-full max-w-(--fd-layout-width) items-center gap-3 px-3 md:px-5">
        <Link
          className={buttonVariants({
            color: "ghost",
            size: "icon-sm",
            className:
              "size-8! p-0! transition-colors duration-200 ease-in-out [&_svg]:size-7!",
          })}
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
              return;
            }
            e.preventDefault();
            transitionTo("/", "commercial");
          }}
        >
          <SoraIcon size="sm" />
        </Link>
        <div className="flex flex-1 items-center justify-end gap-2 md:justify-between">
          <div className="hidden items-center gap-1 md:flex">
            <NavigationMenu viewport={false}>
              <Highlight
                className="bg-accent pointer-events-none rounded-md"
                containerClassName="relative"
                mode="parent"
                trigger="hover"
              >
                <NavigationMenuList className="relative z-10 gap-0 bg-transparent">
                  <NavMenuItems
                    hasSession={Boolean(session)}
                    libraryItems={libraryItems}
                    onRequireLogin={openLoginDialog}
                    sessionPending={authNavPending}
                  />
                </NavigationMenuList>
              </Highlight>
            </NavigationMenu>
          </div>

          <div className="relative z-10 flex shrink-0 items-center">
            <CommandPaletteTrigger />

            <AskAiNavTrigger className="ms-2 hidden xl:inline-flex" />

            <a
              aria-label="GitHub repository"
              className="text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-accent-foreground ms-2 hidden size-6 shrink-0 items-center justify-center rounded-md transition-colors md:ms-3 md:inline-flex [&_svg]:size-6"
              href={GITHUB_REPO_URL}
              rel="noreferrer noopener"
              target="_blank"
            >
              <GithubIcon className="size-6" />
            </a>

            {isAuthEnabled() ? (
              <UserButton
                align="end"
                className="text-fd-muted-foreground ms-2 size-6! p-0! md:ms-3"
                links={[
                  {
                    label: "My Library",
                    href: "/library",
                    icon: <Bookmark />,
                    visibility: "authenticated",
                  },
                ]}
                size="icon"
                triggerSize="icon-sm"
              />
            ) : (
              <button
                aria-label="Sign-in temporarily disabled"
                className="text-fd-muted-foreground/40 ms-2 inline-flex size-6 shrink-0 cursor-not-allowed items-center justify-center rounded-md transition-colors md:ms-3 [&_svg]:size-6"
                title="Sign-in is temporarily disabled in production"
                type="button"
              >
                <User2 className="size-6 opacity-60" />
              </button>
            )}

            <NavHeaderToc />

            <ThemeSwitcher className="max-md:hidden md:ms-3" />

            <button
              aria-label="Open menu"
              className={cn(
                buttonVariants({
                  color: "ghost",
                  size: "icon-sm",
                  className:
                    "relative z-10 ms-2 size-6! shrink-0 p-0! text-fd-muted-foreground md:hidden [&_svg]:size-6!",
                })
              )}
              data-sidebar-menu-toggle="true"
              onClick={() => {
                setOpen((prev) => {
                  if (prev) {
                    markMobileSidebarClosed();
                    return false;
                  }
                  if (isMobileSidebarCloseLocked()) {
                    return false;
                  }
                  allowMobileSidebarOpen();
                  return true;
                });
              }}
              onPointerDown={(event) => {
                if (isMobileSidebarCloseLocked()) {
                  event.preventDefault();
                }
              }}
              type="button"
            >
              <Menu />
            </button>
          </div>
        </div>
      </div>
      {loginDialog}
    </Navbar>
  );
};
