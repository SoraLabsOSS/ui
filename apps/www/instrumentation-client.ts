// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { captureRouterTransitionStart, init } from "@sentry/nextjs";
import { initBotId } from "botid/client/core";

import { env } from "@/env";
import { SENTRY_ENABLED, SENTRY_TRACES_SAMPLE_RATE } from "@/lib/sentry-rate";

initBotId({
  protect: [
    { path: "/api/auth/sign-in/social", method: "POST" },
    { path: "/api/auth/one-tap/callback", method: "POST" },
    { path: "/api/chat", method: "POST" },
  ],
});

init({
  dsn: env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: SENTRY_ENABLED,

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: SENTRY_TRACES_SAMPLE_RATE,

  // Enable sending user PII (Personally Identifiable Information)
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,

  // Ignore errors originating from browser extensions, adware, and third-party userscripts
  denyUrls: [
    /extensions\//i,
    /^chrome-extension:\/\//i,
    /^safari-extension:\/\//i,
    /^moz-extension:\/\//i,
    /^edge-extension:\/\//i,
    /^app:\/\/\/executors/i,
  ],
});

export const onRouterTransitionStart = captureRouterTransitionStart;
