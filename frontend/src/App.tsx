import Intro from "./components/layout/Intro";
import SvgSprites from "./components/layout/SvgSprites";
import Masthead from "./components/layout/Masthead";
import Drawer from "./components/layout/Drawer";
import Footer from "./components/layout/Footer";

import Hero from "./components/sections/Hero";
import Problem from "./components/sections/Problem";
import Stack from "./components/sections/Stack";
import Faq from "./components/sections/Faq";
import Worth from "./components/sections/Worth";
import Proof from "./components/sections/Proof";
import Close from "./components/sections/Close";

import { useUmbraRuntime } from "./hooks/useUmbraRuntime";

export default function App() {
  useUmbraRuntime();

  return (
    <>
      <Intro />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SvgSprites />
      <Masthead />
      <Drawer />
      <main id="main">
        <Hero />
        <Stack />
        <Problem />
        <Faq />
        <Worth />
        <Proof />
        <Close />
      </main>
      <Footer />
    </>
  );
}
