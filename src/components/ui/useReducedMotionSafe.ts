"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * Hydration-safe "prefers reduced motion". Framer's useReducedMotion() is null on the server
 * and true on the client for reduced-motion visitors, so markup that branches on it differs
 * between server and client (hydration error). This returns false for the server render and
 * the hydration pass, then the real preference. Movement is also limited globally by
 * <MotionConfig reducedMotion="user"> in src/app/(site)/template.tsx.
 */
export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
