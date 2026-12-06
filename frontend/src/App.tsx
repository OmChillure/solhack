import { lazy, Suspense } from "react";
import SvgSprites from "./components/layout/SvgSprites";
import Masthead from "./components/layout/Masthead";
import Drawer from "./components/layout/Drawer";

import Hero from "./components/sections/Hero";
// Below the hero, with its drawings: its own chunk, so the hero paints first.
const Landing = lazy(() => import("./components/landing/Landing"));

import { useUmbraRuntime } from "./hooks/useUmbraRuntime";

export default function App() {
  useUmbraRuntime();

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SvgSprites />
      <Masthead />
      <Drawer />
      <main id="main">
        <Hero />
        <Suspense fallback={null}>
          <Landing />
        </Suspense>
      </main>
    </>
  );
}
