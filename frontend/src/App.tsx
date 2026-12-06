import SvgSprites from "./components/layout/SvgSprites";
import Masthead from "./components/layout/Masthead";
import Drawer from "./components/layout/Drawer";

import Hero from "./components/sections/Hero";
import AoutiveSections from "./components/aoutive/AoutiveSections";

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
        <AoutiveSections />
      </main>
    </>
  );
}
