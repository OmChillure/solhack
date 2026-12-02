import { useEffect } from "react";
import { installGlobals } from "../lib/umbra/globals";
import { initSite } from "../lib/umbra/site";
import { initDemos } from "../lib/umbra/demos";

let started = false;

/**
 * Boots the imperative motion/interaction runtime once, after the landing page
 * markup is in the DOM. Guarded so React StrictMode's double effect run in
 * development doesn't bind everything twice.
 */
export function useUmbraRuntime(): void {
  useEffect(() => {
    if (started) return;
    started = true;
    installGlobals();
    initSite();
    initDemos();
  }, []);
}
