// @ts-nocheck
/**
 * Umbra motion + interaction runtime.
 *
 * Ported from the template's original inline script. It drives the intro veil,
 * Lenis smooth scrolling, GSAP ScrollTrigger reveals, the masthead, mobile drawer,
 * calculators, component demos and the book reader. It works directly on the DOM
 * rendered by the React components, so element ids/classes in the sections must
 * stay in sync with the selectors used here.
 *
 * Removed vs. the original: the "From one book to nine pages" (#transform) pinned
 * sequence and its three.js renderer, plus the plate cloned from #pagePreviews.
 * Pricing (#binder) and FAQ (#fqDeck) handlers are null-guarded and are no-ops
 * because those sections are not rendered.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

export function initSite(): void {
  const e = document.documentElement;
  "scrollRestoration" in history && (history.scrollRestoration = "manual");
  const t = matchMedia("(prefers-reduced-motion: reduce)"),
    o = (e, t, o) => (e < t ? t : e > o ? o : e),
    a = (e, t) => {
      let o;
      return (...n) => {
        (clearTimeout(o), (o = setTimeout(() => e(...n), t)));
      };
    },
    s = (() => {
      const o = document.getElementById("intro"),
        n = { revealAt: 0, done: !0 };
      if (!o) return n;
      if (t.matches || !window.gsap || e.classList.contains("no-intro"))
        return (o.remove(), n);
      try {
        sessionStorage.setItem("umbra-intro", "1");
      } catch (e) {}
      ((n.done = !1),
        e.classList.add("is-intro"),
        (o.style.animation = "none"));
      const r = o.querySelector(".intro__lock"),
        a = o.querySelector(".intro__word"),
        s = 2.05;
      n.revealAt = performance.now() + 2050;
      const i = { r: 0 },
        l = () => d.timeScale(4),
        c = ["wheel", "touchstart", "keydown", "pointerdown"],
        d = gsap.timeline({
          onComplete: () => {
            n.done ||
              ((n.done = !0),
              c.forEach((e) => removeEventListener(e, l)),
              o.remove(),
              e.classList.remove("is-intro"),
              window.__lenis && window.__lenis.start());
          },
        });
      return (
        d
          .fromTo(
            a,
            { opacity: 0, letterSpacing: ".7em", paddingLeft: ".7em" },
            {
              opacity: 1,
              letterSpacing: ".48em",
              paddingLeft: ".48em",
              duration: 1.1,
              ease: "power3.out",
            },
            0.75,
          )
          .to(
            r,
            { scale: 1.12, opacity: 0, duration: 0.62, ease: "power2.in" },
            s - 0.3,
          )
          .to(
            i,
            {
              r: () => Math.hypot(innerWidth, innerHeight) / 2 + 60,
              duration: 1.05,
              ease: "power3.inOut",
              onUpdate: () =>
                o.style.setProperty("--hole", i.r.toFixed(1) + "px"),
            },
            s,
          )
          .from(
            "#masthead",
            {
              y: -22,
              opacity: 0,
              duration: 0.8,
              ease: "power3.out",
              clearProps: "transform,opacity",
            },
            2.5,
          ),
        c.forEach((e) => addEventListener(e, l, { passive: !0 })),
        n
      );
    })(),
    i = () =>
      s.done ? 0 : Math.max(0, (s.revealAt - performance.now()) / 1e3) + 0.2,
    l = () => {
      document.querySelectorAll(".pv").forEach((e) => {
        const t = e.clientWidth;
        t && e.style.setProperty("--pvs", (t / 400).toFixed(4));
      });
    };
  if (window.ResizeObserver) {
    const e = new ResizeObserver((e) => {
      for (const t of e) {
        const e = t.contentBoxSize
          ? (t.contentBoxSize[0] || t.contentBoxSize).inlineSize
          : t.contentRect.width;
        e && t.target.style.setProperty("--pvs", (e / 400).toFixed(4));
      }
    });
    window.__pvObserve = (t) =>
      t.querySelectorAll(".pv").forEach((t) => e.observe(t));
  }
  (document.querySelectorAll(".acc__btn").forEach((e) => {
    const t = document.getElementById(e.getAttribute("aria-controls")),
      o = () => {
        t && (t.inert = "true" !== e.getAttribute("aria-expanded"));
      };
    (o(),
      e.addEventListener("click", () => {
        (e.setAttribute(
          "aria-expanded",
          "true" === e.getAttribute("aria-expanded") ? "false" : "true",
        ),
          o());
      }));
  }),
    (() => {
      const e = document.getElementById("rate"),
        t = document.getElementById("calcOut"),
        n = document.getElementById("calcLine");
      if (!e) return;
      function r() {
        const r = o(Number(e.value) || 0, 0, 2e3),
          a = Math.round(70 * r);
        if (((t.textContent = "$" + a.toLocaleString("en-US")), r <= 0))
          return void (n.innerHTML =
            "70 hours of design and build. Umbra is \x3cb>$79\x3c/b>.");
        const s = 79 / r,
          i =
            s < 1.5
              ? Math.max(1, Math.round(60 * s)) + " minutes"
              : Math.round(10 * s) / 10 + " hours";
        n.innerHTML = `70 hours at $${r.toLocaleString("en-US")}. Umbra is \x3cb>$79\x3c/b>, or about ${i} of your time.`;
        const l = document.getElementById("ar");
        l &&
          l.style.setProperty(
            "--glow",
            (0.35 + 0.65 * o((r - 10) / 290, 0, 1)).toFixed(3),
          );
        const c = document.getElementById("calcUmbra"),
          d = document.getElementById("calcU");
        (c && c.style.setProperty("--u", o(s, 0.06, 1).toFixed(3)),
          d && (d.textContent = "Umbra, " + i));
      }
      (e.addEventListener("input", () => {
        ((window.__calcTouched = !0), r());
      }),
        document.querySelectorAll(".calc__step").forEach((t) =>
          t.addEventListener("click", () => {
            ((e.value = o(
              (Number(e.value) || 0) + Number(t.dataset.step),
              10,
              2e3,
            )),
              (window.__calcTouched = !0),
              r());
          }),
        ));
      const a = document.getElementById("ar");
      (a &&
        new IntersectionObserver(
          ([e]) => {
            (a.classList.toggle("is-live", e.isIntersecting),
              e.isIntersecting && a.classList.add("is-on"));
          },
          { threshold: 0.25 },
        ).observe(a),
        r());
    })());
  const c = document.getElementById("drawer"),
    d = document.getElementById("menuBtn");
  let u = !1;
  function p(e) {
    ((u = e),
      c.classList.toggle("is-open", e),
      c.setAttribute("aria-hidden", String(!e)),
      (c.inert = !e),
      d.setAttribute("aria-expanded", String(e)),
      (d.textContent = e ? "Close" : "Menu"),
      (document.body.style.overflow = e ? "hidden" : ""),
      window.__lenis && (e ? window.__lenis.stop() : window.__lenis.start()),
      e ? c.querySelector("a").focus() : d.focus());
  }
  ((c.inert = !0),
    d.addEventListener("click", () => p(!u)),
    c
      .querySelectorAll("a")
      .forEach((e) => e.addEventListener("click", () => p(!1))),
    addEventListener("keydown", (e) => {
      "Escape" === e.key && u && p(!1);
    }),
    document.querySelectorAll('a[href^="#"]:not(.skip)').forEach((e) => {
      e.addEventListener("click", (o) => {
        const n = document.querySelector(e.getAttribute("href"));
        if (!n) return;
        o.preventDefault();
        const r = n.getBoundingClientRect().top + scrollY - 104;
        window.__lenis
          ? window.__lenis.scrollTo(r, { duration: 1.1 })
          : scrollTo({ top: r, behavior: t.matches ? "auto" : "smooth" });
      });
    }),
    (() => {
      const e = document.getElementById("fanDeck");
      if (!e) return;
      const t = [...e.querySelectorAll(".chip")],
        o = (e) => document.getElementById(e),
        n = (e) => {
          const t = [1, 3, 5]
            .map((t) => parseInt(e.slice(t, t + 2), 16) / 255)
            .map((e) =>
              e <= 0.03928 ? e / 12.92 : Math.pow((e + 0.055) / 1.055, 2.4),
            );
          return 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2];
        },
        r = (e, t) => {
          const o = n(e),
            r = n(t);
          return (Math.max(o, r) + 0.05) / (Math.min(o, r) + 0.05);
        };
      let a = t[0];
      const s = (e) => {
        if (!e || e === a) return;
        ((a = e),
          t.forEach((t) => t.setAttribute("aria-pressed", String(t === e))));
        const n = e.dataset.hex;
        ((o("fanN").textContent = e.dataset.n),
          (o("fanHex").textContent = n),
          o("fanHex").setAttribute("aria-label", "Copy " + n),
          (o("fanUse").textContent = e.dataset.use),
          (o("fanCrInk").textContent = r(n, "#000000").toFixed(1) + " : 1"),
          (o("fanCrWhite").textContent = r(n, "#FFFFFF").toFixed(1) + " : 1"));
      };
      t.forEach((e) => {
        (e.addEventListener("pointerenter", () => s(e)),
          e.addEventListener("focus", () => s(e)),
          e.addEventListener("click", () => s(e)));
      });
      const i = o("fanHex");
      i.addEventListener("click", () => {
        const e = i.textContent;
        navigator.clipboard &&
          navigator.clipboard.writeText(e).then(
            () => {
              ((i.textContent = "Copied"),
                setTimeout(() => {
                  i.textContent = a.dataset.hex;
                }, 1100));
            },
            () => {},
          );
      });
    })(),
    (() => {
      const e = document.getElementById("specTry");
      if (!e) return;
      const t = [...document.querySelectorAll("#specRows .scale-row__s")];
      (t.forEach((e) => {
        e.dataset.orig = e.textContent;
      }),
        e.addEventListener("input", () => {
          const o = e.value.trim();
          t.forEach((e) => {
            e.textContent = o || e.dataset.orig;
          });
        }));
    })(),
    (() => {
      const e = document.getElementById("reader");
      if (!e || !window.gsap) return;
      const t = document.getElementById("rb"),
        o = document.getElementById("rbCover"),
        n = document.getElementById("rbFront"),
        r = document.getElementById("rpL"),
        a = document.getElementById("rpR"),
        s = e.querySelector(".reader__scrim"),
        i = e.querySelector(".reader__close"),
        l = matchMedia("(prefers-reduced-motion: reduce)"),
        c = matchMedia("(max-width:760px)");
      let d = null,
        u = null,
        p = null,
        h = !1;
      function f(f, m) {
        if (h) return;
        ((h = !0),
          (p = m),
          (u = f.querySelector(".book")),
          (function (t) {
            const o = document.getElementById(
              "volPages" + t.dataset.vol,
            ).content;
            (r.replaceChildren(
              ...o.querySelector('[data-side="l"]').cloneNode(!0).childNodes,
            ),
              a.replaceChildren(
                ...o.querySelector('[data-side="r"]').cloneNode(!0).childNodes,
              ),
              c.matches && a.prepend(...r.childNodes));
            const s = t.querySelector(".book__cover");
            (n.replaceChildren(
              ...[...s.children]
                .filter((e) => !e.classList.contains("book__cover-in"))
                .map((e) => e.cloneNode(!0)),
            ),
              e.setAttribute(
                "aria-label",
                "Volume " +
                  t.dataset.vol +
                  ", " +
                  t.querySelector(".vol__name").textContent,
              ),
              (r.scrollTop = a.scrollTop = 0));
          })(f),
          (e.hidden = !1),
          window.__lenis && window.__lenis.stop(),
          (document.documentElement.style.overflow = "hidden"));
        const y = u.getBoundingClientRect(),
          v = t.getBoundingClientRect(),
          w = getComputedStyle(u),
          x = (e) => parseFloat(w.getPropertyValue(e)) || 0,
          b = c.matches;
        (gsap.set(t, {
          x: y.left + y.width / 2 - (v.left + v.width / 2),
          y: y.top + y.height / 2 - (v.top + v.height / 2),
          scale: y.width / v.width,
          rotationX: x("--bx"),
          rotationY: x("--by"),
          rotationZ: x("--bz"),
          transformOrigin: "50% 50%",
        }),
          gsap.set(o, {
            rotationY: 0,
            z: 14,
            opacity: 1,
            transformOrigin: "0% 50%",
          }),
          gsap.set(s, { opacity: 0 }),
          gsap.set([r, a], { "--rpInk": 0 }),
          gsap.set(i, { opacity: 0, y: -8 }),
          (u.style.visibility = "hidden"),
          (d = gsap.timeline({
            defaults: { ease: "power3.inOut" },
            onReverseComplete: g,
          })),
          d
            .to(s, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0)
            .to(
              t,
              {
                x: 0,
                y: 0,
                scale: 1,
                rotationZ: 0,
                rotationX: 8,
                rotationY: 360,
                duration: 1.15,
              },
              0,
            )
            .to(t, { rotationX: 0, duration: 0.45, ease: "power2.out" }, 0.95)
            .addLabel("open", 1.2)
            .to(t, { x: b ? 0 : t.offsetWidth / 2, duration: 1 }, "open")
            .to(
              o,
              { rotationY: -180, duration: 1.05, ease: "power2.inOut" },
              "open",
            )
            .to(
              o,
              { z: 34, duration: 0.5, ease: "power1.out", yoyo: !0, repeat: 1 },
              "open",
            )
            .to(
              [r, a],
              {
                "--rpInk": 1,
                duration: 0.55,
                ease: "power1.out",
                stagger: 0.12,
              },
              "open+=0.7",
            )
            .to(
              i,
              { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
              "open+=0.6",
            ),
          b && d.to(o, { opacity: 0, duration: 0.3 }, "open+=0.75"),
          l.matches && d.progress(1),
          i.focus({ preventScroll: !0 }));
      }
      function m() {
        if (h && d)
          return l.matches
            ? (d.progress(0), void g())
            : void d.timeScale(1.5).reverse();
      }
      function g() {
        h &&
          ((h = !1),
          (e.hidden = !0),
          u && (u.style.visibility = ""),
          (document.documentElement.style.overflow = ""),
          window.__lenis && window.__lenis.start(),
          p && p.focus({ preventScroll: !0 }),
          d && d.kill(),
          (d = null));
      }
      (document.querySelectorAll(".vol").forEach((e) => {
        const t = e.querySelector(".vol__open");
        t && t.addEventListener("click", () => f(e, t));
      }),
        e
          .querySelectorAll("[data-close]")
          .forEach((e) => e.addEventListener("click", m)),
        addEventListener("keydown", (e) => {
          h &&
            ("Escape" === e.key && m(),
            "Tab" === e.key && (e.preventDefault(), i.focus()));
        }),
        addEventListener("resize", () => {
          h &&
            d &&
            1 === d.progress() &&
            gsap.set(t, { x: c.matches ? 0 : t.offsetWidth / 2 });
        }));
    })());
  const h = document.getElementById("masthead"),
    f = () => h.classList.toggle("is-set", scrollY > 40);
  (addEventListener("scroll", f, { passive: !0 }),
    f(),
    document.querySelectorAll("[data-chrome]").forEach((e) => {
      const t = e.querySelector(".chrome-cta__metal"),
        o = e.querySelector(".chrome-cta__face");
      let n;
      try {
        n = t.getContext("webgl", {
          alpha: !0,
          antialias: !1,
          premultipliedAlpha: !1,
          powerPreference: "low-power",
        });
      } catch (e) {}
      if (!n) return;
      const r = (e, t) => {
        const o = n.createShader(e);
        if (
          (n.shaderSource(o, t),
          n.compileShader(o),
          !n.getShaderParameter(o, n.COMPILE_STATUS))
        )
          throw new Error(n.getShaderInfoLog(o));
        return o;
      };
      let a;
      try {
        if (
          ((a = n.createProgram()),
          n.attachShader(
            a,
            r(
              n.VERTEX_SHADER,
              "attribute vec2 a_position;void main(){gl_Position=vec4(a_position,0.,1.);}",
            ),
          ),
          n.attachShader(
            a,
            r(
              n.FRAGMENT_SHADER,
              "precision highp float;\nuniform vec2 u_res,u_half,u_pointer;uniform float u_time,u_hover,u_k;\nfloat hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat sdRound(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}\nvec3 brass(float x){return mix(vec3(.79,.63,.15),vec3(1.,.92,.70),.5+.5*cos(6.28318*x));}\nvoid main(){\n  vec2 q=(gl_FragCoord.xy-.5*u_res)/u_k;\n  float aa=1./u_k,t=u_time;\n  float d=sdRound(q,u_half+vec2(6.,4.),u_half.y+4.);\n  float mask=1.-smoothstep(-aa,aa,d);float inside=smoothstep(-10.-aa,-8.+aa,d);\n  float a=atan(q.y/(u_half.y+2.),q.x/(u_half.x+2.));\n  float spin=a+t*(.40+u_hover*.3)+(u_pointer.x-.5)*2.4+u_hover*.4;\n  float wide=.5+.5*sin(a*2.-.4);\n  float flag=pow(max(0.,sin(spin*2.+.2)),8.);\n  float strip=pow(max(0.,cos(spin*3.-1.)),38.);\n  float rim=exp(-pow((d+1.6)/.9,2.));\n  float grain=(hash(floor(vec2(q.x*.7,q.y*4.)))-.5)*.024;\n  vec3 metal=vec3(.030,.030,.034)+vec3(.21,.21,.22)*wide+vec3(.40,.39,.37)*strip;\n  metal*=1.-flag*.75;metal+=rim*vec3(.55,.54,.51);\n  float spectral=pow(max(0.,cos(spin*3.-1.)),22.);\n  vec3 col=metal+brass(a*.5+t*.11)*spectral*.42+grain;\n  gl_FragColor=vec4(col,clamp(mask*inside,0.,1.));\n}",
            ),
          ),
          n.linkProgram(a),
          !n.getProgramParameter(a, n.LINK_STATUS))
        )
          throw new Error(n.getProgramInfoLog(a));
      } catch (e) {
        return void console.warn("Chrome CTA fallback:", e.message);
      }
      n.useProgram(a);
      const s = n.createBuffer();
      (n.bindBuffer(n.ARRAY_BUFFER, s),
        n.bufferData(
          n.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          n.STATIC_DRAW,
        ));
      const i = n.getAttribLocation(a, "a_position");
      (n.enableVertexAttribArray(i),
        n.vertexAttribPointer(i, 2, n.FLOAT, !1, 0, 0),
        n.enable(n.BLEND),
        n.blendFunc(n.SRC_ALPHA, n.ONE_MINUS_SRC_ALPHA));
      const l = {};
      (["res", "half", "pointer", "time", "hover", "k"].forEach(
        (e) => (l[e] = n.getUniformLocation(a, "u_" + e)),
      ),
        e.classList.add("is-gl"));
      const c = matchMedia("(prefers-reduced-motion: reduce)"),
        d = { x: 0.5, hover: 0, eased: 0, seen: !0, t: 0, last: 0, raf: 0 };
      let u = 1,
        p = [0, 0];
      const h = () => {
        const e = Math.min(devicePixelRatio || 1, 2),
          r = t.getBoundingClientRect(),
          a = o.getBoundingClientRect();
        ((t.width = Math.max(1, Math.round(r.width * e))),
          (t.height = Math.max(1, Math.round(r.height * e))),
          (u = (a.height * e) / 166),
          (p = [(a.width * e) / 2 / u, 83]),
          n.viewport(0, 0, t.width, t.height),
          f());
      };
      function f() {
        (n.clearColor(0, 0, 0, 0),
          n.clear(n.COLOR_BUFFER_BIT),
          n.uniform2f(l.res, t.width, t.height),
          n.uniform2f(l.half, p[0], p[1]),
          n.uniform2f(l.pointer, d.x, 0.5),
          n.uniform1f(l.time, d.t),
          n.uniform1f(l.hover, d.eased),
          n.uniform1f(l.k, u),
          n.drawArrays(n.TRIANGLES, 0, 6));
      }
      const m = (e) => {
          d.raf = 0;
          const t = d.last ? Math.min(0.05, (e - d.last) / 1e3) : 0;
          ((d.last = e),
            c.matches || (d.t += t),
            (d.eased += 0.13 * (d.hover - d.eased)),
            f(),
            d.seen &&
              (!c.matches || Math.abs(d.hover - d.eased) > 0.002) &&
              g());
        },
        g = () => {
          d.raf || (d.raf = requestAnimationFrame(m));
        },
        y = () => {
          (d.raf && cancelAnimationFrame(d.raf), (d.raf = 0), (d.last = 0));
        };
      e.addEventListener("pointermove", (e) => {
        const n = t.getBoundingClientRect();
        d.x = (e.clientX - n.left) / n.width;
        const r = o.getBoundingClientRect();
        (o.style.setProperty(
          "--px",
          (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%",
        ),
          c.matches && g());
      });
      const v = (e) => () => {
        ((d.hover = e), g());
      };
      (e.addEventListener("pointerenter", v(1)),
        e.addEventListener("pointerleave", v(0)),
        e.addEventListener("focus", v(1)),
        e.addEventListener("blur", v(0)),
        new IntersectionObserver(
          ([e]) => {
            ((d.seen = e.isIntersecting), d.seen ? g() : y());
          },
          { rootMargin: "80px" },
        ).observe(e),
        window.ResizeObserver && new ResizeObserver(h).observe(o),
        document.fonts && document.fonts.ready && document.fonts.ready.then(h),
        h(),
        g(),
        t.addEventListener("webglcontextlost", (t) => {
          (t.preventDefault(), y(), e.classList.remove("is-gl"));
        }));
    }),
    document.querySelectorAll(".btn, .nav-cta").forEach((e) => {
      if (e.querySelector(".btn__roll")) return;
      const t = e.textContent.trim();
      if (!t) return;
      const o = e.dataset.alt || t;
      e.textContent = "";
      const n = document.createElement("span");
      n.className = "btn__roll";
      const r = document.createElement("span");
      r.textContent = t;
      const a = document.createElement("span");
      ((a.textContent = o),
        a.setAttribute("aria-hidden", "true"),
        n.append(r, a),
        e.append(n),
        e.classList.add("btn--roll"));
    }));
  const m = {
    mode: "dark",
    speed: 1,
    pixelSize: 8,
    arcCenter: 0.4,
    arcDrop: 0.9,
    thickness: 0.35,
    brightness: 1,
    hue: 0,
    saturation: 1,
  };
  (!(function (e, o) {
    if (!e) return;
    const n = e.querySelector("canvas");
    if (!n) return;
    const r = Object.assign({}, m, o),
      a = (function (e, t) {
        const o = e.getContext("2d", { alpha: !1 });
        if (!o) return null;
        let n = 1,
          r = 1,
          a = 0,
          s = null;
        return {
          resize: (t, a) => {
            ((n = Math.max(1, t)), (r = Math.max(1, a)));
            const i = Math.min(window.devicePixelRatio || 1, 2);
            ((e.width = Math.round(n * i)),
              (e.height = Math.round(r * i)),
              o.setTransform(i, 0, 0, i, 0, 0),
              (s = o.createLinearGradient(0, 0, 0, r)),
              s.addColorStop(0, "#f8faf6"),
              s.addColorStop(0.58, "#f3f6f1"),
              s.addColorStop(1, "#edf1ec"));
          },
          render: () => {
            const e = t(),
              i =
                "light" ==
                ("light" === (l = e.mode) || 1 === l || "1" === l
                  ? "light"
                  : "dark");
            var l;
            ((o.fillStyle = i && s ? s : "#030308"), o.fillRect(0, 0, n, r));
            const c = Math.ceil(n / e.pixelSize),
              d = Math.ceil(r / e.pixelSize),
              u = r * e.arcCenter,
              p = r * e.arcDrop,
              h = r * e.thickness;
            for (let t = 0; t < c; t += 1)
              for (let r = 0; r < d; r += 1) {
                const s = t * e.pixelSize,
                  l = r * e.pixelSize,
                  c = (s / n) * 2 - 1,
                  d = u + Math.pow(Math.abs(c), 1.8) * p;
                let f = Math.max(0, 1 - Math.abs(l - d) / h);
                if (f <= 0.01) continue;
                const m = 0.1 * Math.sin(4 * c - 1.5 * a),
                  g = 0.1 * Math.cos(0.01 * l + a);
                if (
                  ((f = Math.max(0, Math.min(1, f + m + g))),
                  (f *= Math.max(0, 1 - Math.pow(Math.abs(c), 2.5))),
                  f <= 0.02)
                )
                  continue;
                const y = Math.pow(f, 3),
                  v = Math.pow(f, 1.5);
                let w, x, b;
                if (i) {
                  const t = Math.pow(f, 0.78),
                    o = Math.max(0.45, Math.min(1.35, e.brightness)),
                    n = [238, 242, 237],
                    r = [
                      192 - 172 * t - 10 * y,
                      204 - 88 * t + 18 * y,
                      193 - 132 * t + 4 * y,
                    ];
                  ((w = Math.max(
                    0,
                    Math.min(255, Math.round(n[0] + (r[0] - n[0]) * o)),
                  )),
                    (x = Math.max(
                      0,
                      Math.min(255, Math.round(n[1] + (r[1] - n[1]) * o)),
                    )),
                    (b = Math.max(
                      0,
                      Math.min(255, Math.round(n[2] + (r[2] - n[2]) * o)),
                    )));
                } else
                  ((w = Math.floor((30 * f + 100 * y) * e.brightness)),
                    (x = Math.floor((220 * v + 40 * y) * e.brightness)),
                    (b = Math.floor((80 * f + 50 * y) * e.brightness)));
                ((o.fillStyle = `rgb(${w}, ${x}, ${b})`),
                  (o.globalAlpha = i
                    ? Math.min(1, 0.22 + 0.78 * Math.pow(f, 0.68))
                    : f),
                  o.fillRect(s, l, e.pixelSize - 1, e.pixelSize - 1));
              }
            ((o.globalAlpha = 1), (a += 0.02 * e.speed));
          },
        };
      })(n, () => r);
    if (!a) return;
    n.style.filter = `hue-rotate(${r.hue}deg) saturate(${r.saturation})`;
    let s = 0,
      i = !0;
    const l = () => t.matches,
      c = () => {
        const t = e.getBoundingClientRect();
        (a.resize(t.width, t.height), a.render());
      },
      d = () => {
        (a.render(), (s = i && !l() ? requestAnimationFrame(d) : 0));
      },
      u = () => {
        s || !i || l() || (s = requestAnimationFrame(d));
      },
      p = () => {
        s && (cancelAnimationFrame(s), (s = 0));
      };
    (new ResizeObserver(c).observe(e),
      new IntersectionObserver(([e]) => {
        ((i = !e || e.isIntersecting), i ? u() : p());
      }).observe(e),
      t.addEventListener?.("change", () => {
        (p(), a.render(), u());
      }),
      c(),
      u());
  })(document.getElementById("heroArc"), {
    mode: "dark",
    speed: 1,
    hue: 0,
    saturation: 1,
    brightness: 1,
  }),
    (() => {
      const e = document.querySelector('[data-gauge="speedometer"]');
      if (!e) return;
      const o = t.matches,
        n = {
          start: -135,
          sweep: 270,
          min: 0,
          max: 160,
          majorStep: 20,
          minorPerMajor: 4,
          numeral: (e) => String(e),
          numeralStyle:
            "font-size:5.31cqw;font-weight:300;color:rgba(255,255,255,.72)",
          tickColor: (e) =>
            e >= 140 ? "rgba(248,113,113,.95)" : "rgba(255,255,255,.6)",
          zones: [
            { from: 0, to: 140, color: "rgba(255,255,255,.09)" },
            { from: 140, to: 160, color: "rgba(220,38,38,.6)" },
          ],
          progress: "#E26226",
          wash: "#E26226",
          idle: 0,
          value: 118,
          peak: 143,
          readout: (e) => String(Math.round(e)),
        },
        r = (e, t) => e.start + ((t - e.min) / (e.max - e.min)) * e.sweep,
        a = (e) => {
          const t = document.createElement("div");
          return (
            (t.className = "spoke"),
            (t.style.transform = `rotate(${e}deg)`),
            t
          );
        },
        s = (e, t) =>
          t
            .map((t) => {
              const o = r(e, t.from),
                n = ((t.to - t.from) / (e.max - e.min)) * e.sweep;
              return `conic-gradient(from ${o}deg, ${t.color} 0deg, ${t.color} ${n}deg, transparent ${n}deg)`;
            })
            .join(", ");
      (!(function (e, t) {
        if (!e) return;
        const o = t.majorStep / t.minorPerMajor,
          n = Math.round((t.max - t.min) / o);
        for (let s = 0; s <= n; s += 1) {
          const n = t.min + s * o,
            i = s % t.minorPerMajor === 0,
            l = a(r(t, n)),
            c = document.createElement("i");
          ((c.className = "gc-tick " + (i ? "major" : "minor")),
            (c.style.background = t.tickColor(n)),
            l.appendChild(c),
            e.appendChild(l));
        }
      })(e.querySelector("[data-ticks]"), n),
        (function (e, t) {
          if (!e) return;
          const o = Math.round((t.max - t.min) / t.majorStep);
          for (let n = 0; n <= o; n += 1) {
            const o = Math.round(1e3 * (t.min + n * t.majorStep)) / 1e3,
              s = r(t, o),
              i = a(s),
              l = document.createElement("span");
            ((l.className = "numeral"),
              l.setAttribute("style", t.numeralStyle),
              (l.textContent = t.numeral(o)),
              (l.style.transform = `translateX(-50%) rotate(${-s}deg)`),
              i.appendChild(l),
              e.appendChild(i));
          }
        })(e.querySelector("[data-numerals]"), n));
      const i = e.querySelector("[data-zone-band]");
      i && (i.style.background = s(n, n.zones));
      const l = e.querySelector("[data-needle]");
      function c(t, o, r) {
        const a = e.querySelector(t);
        if (!a || !r) return;
        const i = null != n.progressFrom ? n.progressFrom : n.min;
        a.style.background = s(n, [{ from: i, to: Math.max(i, o), color: r }]);
      }
      function d(e, t, r, a) {
        if (!e || !n.readout) return;
        if (o || 0 === a) return void (e.textContent = n.readout(r));
        const s = performance.now(),
          i = (o) => {
            const l = Math.min(1, (o - s) / a),
              c = 1 - Math.pow(1 - l, 3);
            ((e.textContent = n.readout(t + (r - t) * c)),
              l < 1 && requestAnimationFrame(i));
          };
        requestAnimationFrame(i);
      }
      function u(t, o) {
        const a = e.querySelector("[data-needle]");
        (a &&
          (a.style.setProperty("--needle-duration", `${o}ms`),
          a.style.setProperty("--angle", `${r(n, t)}deg`)),
          c("[data-progress-arc]", t, n.progress),
          c("[data-progress-wash]", t, n.wash));
      }
      l && l.style.setProperty("--angle", `${r(n, n.idle)}deg`);
      let p = [],
        h = 0;
      function f() {
        const t = e.querySelector("[data-readout]"),
          a = e.querySelector("[data-needle] .flutter"),
          s = e.querySelector("[data-peak]"),
          i = (e) => {
            s &&
              null != n.peak &&
              (s.style.transform = `rotate(${r(n, e)}deg)`);
          };
        if (o)
          return (u(n.value, 0), d(t, n.value, n.value, 0), void i(n.peak));
        const l = () => {
          (a && a.removeAttribute("data-live"),
            u(n.max, 1100),
            d(t, n.idle, n.max, 1100),
            i(n.max),
            p.push(
              setTimeout(() => {
                (u(n.idle, 900), d(t, n.max, n.idle, 900), i(n.idle));
              }, 1350),
            ),
            p.push(
              setTimeout(() => {
                (u(n.value, 1200), d(t, n.idle, n.value, 1200), i(n.peak));
              }, 2500),
            ),
            p.push(
              setTimeout(() => {
                a && a.setAttribute("data-live", "");
              }, 3900),
            ));
        };
        (l(), (h = setInterval(l, 8e3)));
      }
      new IntersectionObserver(
        (e) => {
          e.forEach((e) => {
            e.isIntersecting
              ? h || o
                ? o && f()
                : setTimeout(f, 500)
              : (clearInterval(h), (h = 0), p.forEach(clearTimeout), (p = []));
          });
        },
        { threshold: 0.1 },
      ).observe(e);
    })());
  const g = (e) => {
    const t = 43758.5453 * Math.sin(127.1 * e);
    return t - Math.floor(t);
  };
  function y(e) {
    const t = Math.floor(e),
      o = e - t,
      n = o * o * (3 - 2 * o);
    return g(t) * (1 - n) + g(t + 1) * n;
  }
  function v(e) {
    const t =
      1 -
      Math.abs(
        2 *
          (function (e) {
            let t = 0,
              o = 0.5,
              n = 1,
              r = 0;
            for (let a = 0; a < 6; a++)
              ((t += y(e * n + 17.3 * a) * o),
                (r += o),
                (o *= 0.54),
                (n *= 2.07));
            return t / r;
          })(e) -
          1,
      );
    return Math.pow(t, 1.18);
  }
  const w = {
      rows: [78, 46],
      step: [3, 4],
      crest: [0.81, 0.85],
      spread: [0.3, 0.22],
      amp: [
        [0.3, 0.06],
        [0.13, 0.04],
      ],
      trough: [0.28, 0.36],
      dip: [0.17, 0.1],
      freq: 5.1,
      drift: 0.5,
      seed: 4.7,
      ink: [0.05, 0.22],
    },
    x = {
      rows: [66, 40],
      step: [3, 4],
      crest: [0.54, 0.62],
      spread: [0.4, 0.3],
      amp: [
        [0.2, 0.05],
        [0.1, 0.03],
      ],
      trough: [0.34, 0.4],
      dip: [0.13, 0.08],
      freq: 4.4,
      drift: -0.42,
      seed: 61.3,
      ink: [0.045, 0.2],
    };
  function b(e, t) {
    if (!e) return [];
    const o = e.clientWidth,
      n = e.clientHeight;
    if (!o || !n) return [];
    const r = Math.min(devicePixelRatio || 1, 2),
      a = o < 700 ? 1 : 0,
      s = t.rows[a],
      i = t.step[a],
      l = t.crest[a],
      c = t.spread[a],
      d = t.amp[a][0],
      u = t.amp[a][1],
      p = t.trough[a],
      h = t.dip[a],
      f = Math.round(0.12 * o) + 48;
    e.textContent = "";
    const m = [],
      g = Math.ceil(s / 5);
    for (let a = 0; a < 5; a++) {
      const y = document.createElement("canvas");
      ((y.width = Math.round(o * r)), (y.height = Math.round(n * r)));
      const w = y.getContext("2d");
      w.setTransform(r, 0, 0, r, 0, 0);
      for (let e = 0; e < g; e++) {
        const r = a * g + e;
        if (r >= s) break;
        const m = r / (s - 1),
          y = n * (l + c * m),
          x = n * (d + u * m);
        w.beginPath();
        for (let e = -f; e <= o + f; e += i) {
          const r = e / o,
            a = Math.min(1, Math.pow(Math.abs(r - 0.5) / p, 1.35)),
            s =
              y +
              n * h * (1 - a) -
              v(r * t.freq + m * t.drift + t.seed) * a * x;
          e === -f ? w.moveTo(e, s) : w.lineTo(e, s);
        }
        (w.lineTo(o + f, n + 20),
          w.lineTo(-f, n + 20),
          w.closePath(),
          (w.fillStyle = "#000"),
          w.fill(),
          (w.strokeStyle = `rgba(255,255,255,${(t.ink[0] + t.ink[1] * m).toFixed(3)})`),
          (w.lineWidth = 1),
          w.stroke());
      }
      (y.style.setProperty("--d", ((a + 1) / 5).toFixed(2)),
        e.appendChild(y),
        m.push({ el: y, depth: (a + 0.6) / 5, x: 0, y: 0, tx: 0, ty: 0 }));
    }
    return m;
  }
  function S(e, o, n, r) {
    if (!e) return;
    const a = matchMedia("(hover: hover) and (pointer: fine)"),
      s = () => !a.matches || t.matches;
    let i = 0,
      l = 0,
      c = !1,
      d = !1,
      u = 0;
    const p = () => {
        let e = !1;
        for (const t of o())
          ((t.tx = i * n * t.depth),
            (t.ty = l * r * t.depth),
            (t.x += 0.075 * (t.tx - t.x)),
            (t.y += 0.075 * (t.ty - t.y)),
            (Math.abs(t.tx - t.x) > 0.05 || Math.abs(t.ty - t.y) > 0.05) &&
              (e = !0),
            (t.el.style.transform = `translate3d(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px,0)`));
        e && d ? (u = requestAnimationFrame(p)) : ((c = !1), (u = 0));
      },
      h = () => {
        !c && d && ((c = !0), (u = requestAnimationFrame(p)));
      },
      f = () => {
        if (((i = 0), (l = 0), s()))
          for (const e of o())
            ((e.x = e.y = e.tx = e.ty = 0), (e.el.style.transform = ""));
        else h();
      };
    (addEventListener(
      "pointermove",
      (t) => {
        if (!d || s()) return;
        const o = e.getBoundingClientRect();
        o.width &&
          o.height &&
          ((i = Math.max(
            -1,
            Math.min(1, 2 * ((t.clientX - o.left) / o.width - 0.5)),
          )),
          (l = Math.max(
            -1,
            Math.min(1, 2 * ((t.clientY - o.top) / o.height - 0.5)),
          )),
          h());
      },
      { passive: !0 },
    ),
      addEventListener("pointerleave", f, { passive: !0 }),
      a.addEventListener?.("change", f),
      t.addEventListener?.("change", f));
    new IntersectionObserver(
      (e) => {
        ((d = e[0].isIntersecting),
          d ? h() : u && (cancelAnimationFrame(u), (u = 0), (c = !1)));
      },
      { rootMargin: "10% 0px" },
    ).observe(e);
  }
  const M = document.getElementById("heroRange"),
    E = document.getElementById("closeRange");
  let _ = [],
    A = [];
  function L() {
    _ = b(M, w);
  }
  function C() {
    A = b(E, x);
  }
  if (
    (requestAnimationFrame(L),
    addEventListener("load", L),
    S(M, () => _, 22, 10),
    S(E, () => A, 26, 13),
    E)
  ) {
    let e = !1;
    const t = () => {
      e ||
        E.getBoundingClientRect().top > 1.7 * innerHeight ||
        ((e = !0), removeEventListener("scroll", t), requestAnimationFrame(C));
    };
    (addEventListener("scroll", t, { passive: !0 }),
      addEventListener("load", t));
  }
  (() => {
    const e = document.getElementById("gr");
    if (!e) return { measure() {} };
    const o = e.querySelector(".gr__map"),
      n = e.querySelector(".gr__lens"),
      r = document.createElement("div");
    r.className = "gr__zoom";
    const a = o.cloneNode(!0);
    (r.append(a), n.append(r));
    const s = [...o.querySelectorAll(".gr-n")],
      i = [...a.querySelectorAll(".gr-n")],
      l = [o.querySelector(".gr__wires"), a.querySelector(".gr__wires")],
      c = () => t.matches;
    let d = 0,
      u = 0,
      p = [],
      h = 1,
      f = 0,
      m = 0,
      g = 132,
      y = 0,
      v = !1,
      w = null,
      x = 0;
    function b(e) {
      ((h = e),
        [s, i].forEach((t) =>
          t.forEach((t, o) => t.classList.toggle("is-on", o === e)),
        ),
        l.forEach((t) =>
          t
            .querySelectorAll("[data-i]")
            .forEach((t) => t.classList.toggle("is-on", +t.dataset.i === e)),
        ));
    }
    function S() {
      ((n.style.transform = `translate(${f.toFixed(1)}px,${m.toFixed(1)}px)`),
        (r.style.transform = `translate(${(g / 2 - 1.7 * f).toFixed(1)}px,${(g / 2 - 1.7 * m).toFixed(1)}px) scale(1.7)`));
    }
    function M() {
      if (
        ((d = e.offsetWidth),
        (u = e.offsetHeight),
        (g = n.offsetWidth || g),
        !d || !u)
      )
        return;
      ((p = s.map((e) => ({ x: +e.dataset.x * d, y: +e.dataset.y * u }))),
        [s, i].forEach((e) =>
          e.forEach((e, t) => {
            e.style.transform = `translate(${p[t].x.toFixed(1)}px,${p[t].y.toFixed(1)}px)`;
          }),
        ));
      const t = p[0],
        o = (e) => e.toFixed(1);
      let a = "";
      (p.slice(1).forEach((e, n) => {
        const r = (t.x + e.x) / 2,
          s = `M${o(t.x)} ${o(t.y)}C${o(r)} ${o(t.y)} ${o(r)} ${o(e.y)} ${o(e.x)} ${o(e.y)}`;
        a += `\x3cpath class="gr-w" data-i="${n + 1}" d="${s}"/>\x3cpath class="gr-p" data-i="${n + 1}" pathLength="100" style="--dl:${o(0.9 * -n)}s" d="${s}"/>`;
      }),
        l.forEach((e) => {
          (e.setAttribute("viewBox", `0 0 ${d} ${u}`), (e.innerHTML = a));
        }),
        (r.style.width = d + "px"),
        (r.style.height = u + "px"),
        f || m || ((f = p[h].x), (m = p[h].y + 16)),
        b(h),
        S());
    }
    const E = (e, t) => {
      let o = -1,
        n = 64;
      return (
        p.forEach((r, a) => {
          const s = Math.hypot(r.x - e, r.y - t);
          s < n && ((n = s), (o = a));
        }),
        o
      );
    };
    function _(e) {
      let t, o;
      if (w) {
        ((t = w.x), (o = w.y));
        const e = E(t, o);
        e >= 0 && e !== h && b(e);
      } else
        (e - x > 2600 && ((x = e), b(h >= p.length - 1 ? 1 : h + 1)),
          (t = p[h].x),
          (o = p[h].y + 16));
      ((t = Math.min(Math.max(t, g / 2 + 6), d - g / 2 - 6)),
        (o = Math.min(Math.max(o, g / 2 + 6), u - g / 2 - 6)),
        (f += 0.075 * (t - f)),
        (m += 0.075 * (o - m)),
        S(),
        (y = v && !c() ? requestAnimationFrame(_) : 0));
    }
    const A = () => {
      !y && v && !c() && p.length && (y = requestAnimationFrame(_));
    };
    (e.addEventListener("pointermove", (t) => {
      const o = e.getBoundingClientRect();
      if (((w = { x: t.clientX - o.left, y: t.clientY - o.top }), c())) {
        ((f = w.x), (m = w.y));
        const e = E(f, m);
        (e >= 0 && b(e), S());
      }
    }),
      e.addEventListener("pointerleave", () => {
        ((w = null), (x = performance.now()));
      }),
      new IntersectionObserver(
        ([e]) => {
          ((v = e.isIntersecting),
            v ? A() : (cancelAnimationFrame(y), (y = 0)));
        },
        { rootMargin: "60px 0px" },
      ).observe(e),
      t.addEventListener?.("change", A),
      window.ResizeObserver && new ResizeObserver(M).observe(e),
      M());
  })();
  function T(e) {
    void 0 === e.__srcHTML && (e.__srcHTML = e.innerHTML);
    const t =
      void 0 !== e.__srcText
        ? e.__srcText
        : (e.__srcText = e.textContent.replace(/\s+/g, " ").trim());
    if (!t) return [];
    e.innerHTML = t
      .split(" ")
      .map((e) => '\x3cspan class="w ln-w">' + e + "\x3c/span>")
      .join(" ");
    const o = [...e.querySelectorAll(".w")],
      n = [];
    let r = null,
      a = null;
    return (
      o.forEach((e) => {
        const t = Math.round(e.offsetTop);
        (t !== r && ((r = t), (a = []), n.push(a)), a.push(e.textContent));
      }),
      (e.innerHTML = n
        .map(
          (e) =>
            '\x3cspan class="ln">\x3cspan class="ln-i">' +
            e.join(" ") +
            " \x3c/span>\x3c/span>",
        )
        .join("")),
      [...e.querySelectorAll(".ln-i")]
    );
  }
  ((() => {
    const e = document.getElementById("cg");
    if (!e) return;
    let o = !1,
      n = 0,
      r = performance.now();
    const a = () => t.matches,
      s = document.getElementById("tok"),
      i = s.querySelector(".tok__prev"),
      l = [...s.querySelectorAll("input[type=range]")];
    let c = !1;
    const d = (e) => {
      const t = +e.value,
        o = +e.min,
        n = +e.max;
      (e.style.setProperty("--p", (((t - o) / (n - o)) * 100).toFixed(1) + "%"),
        i.style.setProperty(e.dataset.v, t + e.dataset.u),
        (e.parentElement.querySelector(".tok__v").textContent =
          t + e.dataset.u));
    };
    l.forEach((e) => {
      (d(e),
        e.addEventListener("input", () => {
          ((c = !0), d(e));
        }));
    });
    const u = [
        [10, 8, 0.55, 0],
        [16, 6, 0.42, 1.9],
        [3, 3, 0.36, 3.4],
      ],
      p = [...e.querySelectorAll(".ob__wave")],
      h = [
        [30, 2, 1.2, 0],
        [24, 2.6, -1.5, 1.7],
        [18, 1.6, 1.9, 3.1],
        [26, 3.1, -0.9, 4.4],
        [14, 2.2, 2.4, 5.6],
      ],
      f = (e) =>
        p.forEach((t, o) => {
          const [n, r, a, s] = h[o];
          let i = "";
          for (let t = 0; t <= 300; t += 5) {
            i +=
              (t ? "L" : "M") +
              t +
              " " +
              (
                80 +
                n *
                  Math.pow(Math.sin((Math.PI * t) / 300), 1.3) *
                  Math.sin((t / 300) * r * Math.PI * 2 + e * a + s)
              ).toFixed(2);
          }
          t.setAttribute("d", i);
        }),
      m = (e) => {
        const t = (e - r) / 1e3;
        (c ||
          l.forEach((e, o) => {
            const [n, r, a, s] = u[o];
            ((e.value = Math.round(n + r * Math.sin(t * a + s))), d(e));
          }),
          f(t),
          (n = o && !a() ? requestAnimationFrame(m) : 0));
      };
    (f(0),
      new IntersectionObserver(
        ([t]) => {
          const r = o;
          ((o = t.isIntersecting),
            e.classList.toggle("is-live", o),
            o && !r && (n || a() || (n = requestAnimationFrame(m))));
        },
        { rootMargin: "60px 0px" },
      ).observe(e));
  })(),
    (() => {
      const e = document.getElementById("hero"),
        t = document.getElementById("hero-h");
      if (!e || !t || !matchMedia("(hover: hover) and (pointer: fine)").matches)
        return;
      const o = document.createElement("div");
      ((o.className = "hero__lamp"),
        o.setAttribute("aria-hidden", "true"),
        e.insertBefore(o, e.firstChild),
        t.setAttribute(
          "aria-label",
          t.textContent.replace(/\s+/g, " ").trim(),
        ));
      let n = [],
        r = 0,
        a = 0,
        s = !1,
        i = 0,
        l = 0;
      function c() {
        i += 0.14 * ((s ? 1 : 0) - i);
        const d = e.getBoundingClientRect();
        (o.style.setProperty("--lx", (r - d.left).toFixed(1) + "px"),
          o.style.setProperty("--ly", (a - d.top).toFixed(1) + "px"),
          (o.style.opacity = i.toFixed(3)));
        for (const e of n) {
          const t = e.getBoundingClientRect(),
            o = t.left + t.width / 2 - r,
            n = t.top + 0.55 * t.height - a,
            s = Math.hypot(o, n) || 1,
            l = o / s,
            c = n / s,
            d = i * Math.pow(Math.max(0, 1 - s / 440), 1.6),
            u = i * Math.min(84, 10 + 0.12 * s),
            p = [
              `${(1.4 * -l).toFixed(2)}px ${(1.4 * -c).toFixed(2)}px 0 rgba(231,200,110,${(0.8 * d).toFixed(3)})`,
            ];
          for (let e = 1; e <= 6; e++) {
            const t = e / 6;
            p.push(
              `${(l * u * t).toFixed(1)}px ${(c * u * t).toFixed(1)}px ${(1.5 + 9 * t).toFixed(1)}px rgba(0,0,0,${(0.5 * i * (1 - 0.75 * t)).toFixed(3)})`,
            );
          }
          ((e.style.textShadow = p.join(",")),
            e.style.setProperty("--lit", d.toFixed(3)));
        }
        if (!s && i < 0.003)
          return (
            n.forEach((e) => {
              ((e.style.textShadow = ""), e.style.removeProperty("--lit"));
            }),
            (o.style.opacity = 0),
            t.classList.remove("is-lit"),
            void (l = 0)
          );
        l = requestAnimationFrame(c);
      }
      const d = e.querySelector(".hero__brand");
      (e.addEventListener("pointermove", (e) => {
        if (((r = e.clientX), (a = e.clientY), d)) {
          const e = d.getBoundingClientRect();
          (d.style.setProperty("--bx", (r - e.left).toFixed(0) + "px"),
            d.style.setProperty("--by", (a - e.top).toFixed(0) + "px"));
        }
        const o = t.getBoundingClientRect(),
          u =
            r > o.left - 48 &&
            r < o.right + 48 &&
            a > o.top - 48 &&
            a < o.bottom + 48,
          p = t.querySelector(".ln-i");
        (u && window.gsap && p && gsap.isTweening(p)) ||
          (u &&
            !s &&
            (t.querySelector(".ch") ||
              (t.querySelectorAll(".ln-i").forEach((e) => {
                const t = e.textContent;
                e.textContent = "";
                for (const o of t) {
                  if (" " === o) {
                    e.append(" ");
                    continue;
                  }
                  const t = document.createElement("span");
                  ((t.className = "ch"),
                    t.setAttribute("aria-hidden", "true"),
                    (t.textContent = o),
                    e.append(t));
                }
              }),
              (n = [...t.querySelectorAll(".ch")])),
            t.classList.add("is-lit")),
          (s = u),
          !l && (s || i > 0.003) && (l = requestAnimationFrame(c)));
      }),
        e.addEventListener("pointerleave", () => {
          ((s = !1), l || (l = requestAnimationFrame(c)));
        }));
    })(),
    (() => {
      const e = document.getElementById("footSub");
      e &&
        e.addEventListener("submit", (t) => {
          (t.preventDefault(), e.classList.add("is-said"));
        });
    })(),
    (() => {
      const e = document.getElementById("cmpTicks");
      if (!e) return;
      let t = "";
      for (let e = 0; e < 60; e++) {
        const o = e % 15 == 0;
        t +=
          '\x3cline x1="100" y1="30" x2="100" y2="' +
          (30 + (o ? 11 : e % 5 == 0 ? 7 : 4)) +
          '" class="cmp-tick' +
          (o ? " cmp-tick--card" : "") +
          '" transform="rotate(' +
          6 * e +
          ' 100 100)"/>';
      }
      e.innerHTML = t;
    })(),
    (() => {
      const e = document.getElementById("hive");
      if (!e || t.matches) return;
      const o = matchMedia("(hover: hover) and (pointer: fine)").matches,
        n = e.querySelector(".hive__stage"),
        r = [...e.querySelectorAll(".hex")],
        a = (() => {
          let e = 7;
          return () => (e = (16807 * e) % 2147483647) / 2147483647;
        })(),
        s = r.map((e) => ({
          el: e,
          d: +e.dataset.d || 1,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          s: 1,
          vs: 0,
          bx: 0,
          by: 0,
          jx: 0,
          jy: 0,
          gx: 0,
          gy: 0,
          f: [
            0.5 + 0.5 * a(),
            0.8 + 0.6 * a(),
            0.45 + 0.5 * a(),
            0.9 + 0.6 * a(),
            0.3 + 0.3 * a(),
          ],
          ph: [0, 0, 0, 0, 0].map(() => 6.3 * a()),
        }));
      let i = !1,
        l = 0,
        c = null,
        d = null,
        u = 0,
        p = 0,
        h = 0,
        f = 0;
      const m = (e) => {
          const t = n.getBoundingClientRect(),
            o = e.el.getBoundingClientRect();
          ((e.bx = o.left - t.left + o.width / 2 - e.x),
            (e.by = o.top - t.top + o.height / 2 - e.y));
        },
        g = (e) => {
          const t = n.getBoundingClientRect();
          ((u = e.clientX - t.left), (p = e.clientY - t.top));
        },
        y = (e) => {
          const t = a() * Math.PI * 2,
            o = 16 + 18 * a();
          ((e.jx = Math.cos(t) * o), (e.jy = Math.sin(t) * o));
        };
      function v(e) {
        const t = Math.min(0.05, (e - (f || e)) / 1e3) || 0.016;
        f = e;
        const n = e / 1e3;
        l += 0.06 * ((i && o ? 1 : 0) - l);
        const r = s[0].el.offsetWidth,
          a = 1.9 * r,
          g = d || c;
        (g && m(g),
          c &&
            !d &&
            o &&
            Math.hypot(u - (c.bx + c.x), p - (c.by + c.y)) > 0.62 * r &&
            (c = null));
        let y = l > 0.002;
        for (const e of s) {
          let r =
              l *
              (6 + 4 * e.d) *
              (Math.sin(n * e.f[0] + e.ph[0]) +
                0.5 * Math.sin(n * e.f[1] + e.ph[1])),
            s =
              l *
              (6 + 4 * e.d) *
              (Math.sin(n * e.f[2] + e.ph[2]) +
                0.5 * Math.sin(n * e.f[3] + e.ph[3])),
            i = 1,
            h = 110,
            f = 13;
          if (e === d)
            ((r = u - e.bx - e.gx),
              (s = p - e.by - e.gy),
              (i = 1.1),
              (h = 260),
              (f = 22));
          else if (e === c)
            ((r = e.jx + (o ? 0.22 * (u - e.bx) : 0)),
              (s = e.jy + (o ? 0.22 * (p - e.by) : 0)),
              (i = 1.07));
          else if (g) {
            const t = e.bx - (g.bx + g.x),
              o = e.by - (g.by + g.y),
              n = Math.hypot(t, o) || 1,
              i = (d ? 26 : 18) * Math.exp(-n / a);
            ((r += (t / n) * i), (s += (o / n) * i));
          }
          ((e.vx += ((r - e.x) * h - e.vx * f) * t),
            (e.x += e.vx * t),
            (e.vy += ((s - e.y) * h - e.vy * f) * t),
            (e.y += e.vy * t),
            (e.vs += (140 * (i - e.s) - 15 * e.vs) * t),
            (e.s += e.vs * t),
            e.el.style.setProperty("--mx", e.x.toFixed(2) + "px"),
            e.el.style.setProperty("--my", e.y.toFixed(2) + "px"),
            e.el.style.setProperty("--s", e.s.toFixed(4)),
            e.el.style.setProperty(
              "--rz",
              (
                2 * l * Math.sin(n * e.f[4] + e.ph[4]) +
                (e === c ? 0.12 * e.jx : 0) +
                (e === d ? 0.006 * e.vx : 0)
              ).toFixed(3) + "deg",
            ),
            (Math.abs(e.vx) + Math.abs(e.vy) + 40 * Math.abs(e.vs) > 0.02 ||
              Math.abs(e.x) + Math.abs(e.y) > 0.05) &&
              (y = !0));
        }
        h = y || c || d ? requestAnimationFrame(v) : ((f = 0), 0);
      }
      const w = () => {
          h || (h = requestAnimationFrame(v));
        },
        x = () => s.forEach(m);
      (n.addEventListener("pointerenter", (e) => {
        (g(e), (i = !0), w());
      }),
        n.addEventListener("pointermove", (e) => {
          (g(e), i || ((i = !0), w()));
        }),
        n.addEventListener("pointerleave", () => {
          d || ((i = !1), (c = null), w());
        }),
        s.forEach((t) => {
          (t.el.addEventListener("pointerenter", (e) => {
            o && !d && c !== t && (g(e), x(), y(t), (c = t), (i = !0), w());
          }),
            t.el.addEventListener("pointerdown", (o) => {
              if ((g(o), x(), "touch" === o.pointerType))
                return (
                  y(t),
                  (c = t),
                  w(),
                  clearTimeout(t.timer),
                  void (t.timer = setTimeout(() => {
                    c === t && ((c = null), w());
                  }, 900))
                );
              (o.preventDefault(),
                (d = t),
                (t.gx = u - (t.bx + t.x)),
                (t.gy = p - (t.by + t.y)),
                t.el.setPointerCapture(o.pointerId),
                e.classList.add("is-grabbing"),
                w());
            }),
            t.el.addEventListener("pointermove", (e) => {
              d === t && g(e);
            }));
          const n = () => {
            d === t &&
              ((d = null), (c = null), e.classList.remove("is-grabbing"), w());
          };
          (t.el.addEventListener("pointerup", n),
            t.el.addEventListener("pointercancel", n));
        }));
    })(),
    (() => {
      const e = document.getElementById("schSources");
      if (!e) return;
      e.innerHTML = [8, 60, 112, 164, 216]
        .map(
          (e) =>
            '\x3cg transform="translate(24,' +
            e +
            ')">\x3crect width="112" height="42" rx="9" class="sch-node"/>\x3crect x="11" y="9" width="17" height="4" rx="2" class="sch-bar" opacity=".3"/>\x3crect x="28" y="19" width="52" height="6" rx="2" class="sch-bar" opacity=".44"/>\x3crect x="36" y="29" width="34" height="4" rx="2" class="sch-bar" opacity=".22"/>\x3c/g>',
        )
        .join("");
    })());
  const k =
    ((() => {
      const e = document.getElementById("ts");
      if (!e) return;
      const o = e.querySelector(".ts__stage"),
        n = [...e.querySelectorAll(".ts__card")],
        r = n.length;
      let a = 0,
        s = 0,
        i = !1,
        l = !1,
        c = !1;
      function d(e) {
        n.forEach((t, o) => {
          const n = ((e) => {
              let t = (e - a + r) % r;
              return (t > r / 2 && (t -= r), t);
            })(o),
            s = +t.dataset.pos;
          (e &&
            Math.abs(n - s) > 1 &&
            (t.classList.add("is-wrap"),
            setTimeout(() => t.classList.remove("is-wrap"), 560)),
            (t.dataset.pos = n),
            t.setAttribute("aria-current", String(0 === n)));
        });
      }
      function u(e, t) {
        (e = (e + r) % r) !== a &&
          ((a = e), d(!0), t && o.setAttribute("aria-live", "polite"), p());
      }
      function p() {
        (clearTimeout(s),
          !c || i || l || t.matches || (s = setTimeout(() => u(a + 1), 7e3)));
      }
      (n.forEach((e, t) => {
        (e.addEventListener("click", () => u(t, !0)),
          e.addEventListener("keydown", (e) => {
            ("Enter" !== e.key && " " !== e.key) ||
              (e.preventDefault(), u(t, !0));
          }));
      }),
        e.addEventListener("keydown", (e) => {
          const t = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          t &&
            (e.preventDefault(),
            u(a + t, !0),
            n[a].focus({ preventScroll: !0 }));
        }));
      let h = null;
      (o.addEventListener("pointerdown", (e) => {
        h = e.clientX;
      }),
        o.addEventListener("pointerup", (e) => {
          if (null === h) return;
          const t = e.clientX - h;
          ((h = null), Math.abs(t) > 44 && u(a + (t < 0 ? 1 : -1), !0));
        }),
        e.addEventListener("pointerenter", () => {
          ((i = !0), clearTimeout(s));
        }),
        e.addEventListener("pointerleave", () => {
          ((i = !1), p());
        }),
        e.addEventListener("focusin", () => {
          ((l = !0), clearTimeout(s));
        }),
        e.addEventListener("focusout", (t) => {
          e.contains(t.relatedTarget) || ((l = !1), p());
        }),
        new IntersectionObserver(
          ([e]) => {
            ((c = e.isIntersecting), c ? p() : clearTimeout(s));
          },
          { threshold: 0.3 },
        ).observe(e),
        t.addEventListener?.("change", p),
        d(!1));
    })(),
    (() => {
      const e = document.getElementById("hub"),
        o = document.getElementById("ide");
      if (!e || !o) return { measure() {} };
      const n = document.getElementById("hubWires"),
        r = document.getElementById("ideFrame"),
        a = e.querySelector(".orb"),
        s = [...e.querySelectorAll(".hub__card")],
        i = document.getElementById("ideCode"),
        l = document.getElementById("ideName"),
        c = [...o.querySelectorAll("button.ide__row")],
        d = [...o.querySelectorAll('.ide__tabs [role="tab"]')],
        u = [...o.querySelectorAll(".ide__pane")],
        p = o.querySelector(".ide__ul"),
        h = o.querySelector(".site"),
        f = document.getElementById("siteH"),
        m = document.getElementById("ideTerm"),
        g = o.querySelector(".dep"),
        y = {
          tree: o.querySelector(".ide__tree"),
          ed: o.querySelector(".ide__ed"),
          side: o.querySelector(".ide__side"),
        },
        v = () => t.matches,
        w = (e) => new Promise((t) => setTimeout(t, v() ? 0 : e)),
        x = ["We build the thing, not the deck.", "Quiet work, made to last."],
        b = {
          html: {
            name: "index.html",
            lang: "html",
            src: [
              "\x3c!doctype html>",
              '\x3chtml lang="en">',
              "\x3chead>",
              '  \x3cmeta charset="utf-8">',
              '  \x3cmeta name="viewport" content="width=device-width, initial-scale=1">',
              "  \x3ctitle>Halden Row\x3c/title>",
              '  \x3clink rel="stylesheet" href="assets/umbra-site.css">',
              "\x3c/head>",
              "\x3cbody>",
              '  \x3ch1 class="hero">%H%\x3c/h1>',
              "\x3c/body>",
              "\x3c/html>",
            ],
          },
          css: {
            name: "umbra-site.css",
            lang: "css",
            src: [
              "/* the Figma variables, one to one */",
              ":root {",
              "  --ink: #000000;",
              "  --bone: #FFFFFF;",
              "  --amber: #C9A227;",
              "  --radius: 10px;",
              "  --ease: cubic-bezier(.16, 1, .3, 1);",
              "}",
              ".hero {",
              "  font: 300 clamp(3.5rem, 8vw, 7.5rem)/.95 var(--sans);",
              "  letter-spacing: -.042em;",
              "}",
            ],
          },
          js: {
            name: "umbra-site.js",
            lang: "js",
            src: [
              "// one clock for every scroll animation",
              "const lenis = new Lenis({ duration: 1.0 });",
              "gsap.ticker.add(t => lenis.raf(t * 1000));",
              "",
              "// sections arrive as they come in",
              "document.querySelectorAll('.band').forEach(el => {",
              "  ScrollTrigger.create({",
              "    trigger: el, start: 'top 84%',",
              "    onEnter: () => el.classList.add('is-in')",
              "  });",
              "});",
              "",
            ],
          },
        },
        S = (e) =>
          e.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
        M = {
          html: [
            /(<!--.*?-->)|(<\/?[!\w-]+)|(\/?>)|("[^"]*")|([\w-]+(?==))/g,
            ["c", "t", "t", "s", "a"],
          ],
          css: [
            /(\/\*.*?\*\/)|(--[\w-]+)|(#[\da-fA-F]{3,8}\b)|([a-z-]+(?=\s*:))|(-?\d*\.?\d+(?:px|rem|vw|em|ms|s)?)|(\.[\w-]+|:root)/g,
            ["c", "p", "v", "a", "n", "t"],
          ],
          js: [
            /(\/\/.*$)|('[^']*')|\b(const|let|new|return)\b|(=>)|(\b\d+(?:\.\d+)?\b)/g,
            ["c", "s", "k", "k", "n"],
          ],
        };
      function E(e, t) {
        const [o, n] = M[e];
        o.lastIndex = 0;
        let r,
          a = "",
          s = 0;
        for (; (r = o.exec(t));) {
          if (!r[0]) {
            o.lastIndex++;
            continue;
          }
          const e = r.findIndex((e, t) => t && void 0 !== e);
          ((a +=
            S(t.slice(s, r.index)) +
            `\x3cspan class="tk-${n[e - 1]}">${S(r[0])}\x3c/span>`),
            (s = r.index + r[0].length));
        }
        return a + S(t.slice(s));
      }
      let _ = "html",
        A = 0;
      function L(e, t) {
        ((_ = e),
          (l.textContent = b[e].name),
          (i.innerHTML = ((e) => b[e].src.map((e) => e.replace("%H%", x[A])))(e)
            .map(
              (t, o) =>
                `\x3cspan class="l" data-n="${o + 1}" style="--i:${o}">${E(b[e].lang, t) || " "}\x3c/span>`,
            )
            .join("")),
          i.classList.remove("is-in"),
          t && !v() && (i.offsetWidth, i.classList.add("is-in")),
          c.forEach((t) => t.classList.toggle("is-on", t.dataset.file === e)));
      }
      let C = "preview";
      function T(e) {
        ((C = e),
          d.forEach((t) =>
            t.setAttribute("aria-selected", String(t.dataset.pane === e)),
          ),
          u.forEach((t) => t.classList.toggle("is-on", t.dataset.pane === e)));
        const t = d.find((t) => t.dataset.pane === e);
        t &&
          t.offsetWidth &&
          (p.style.setProperty("--x", t.offsetLeft + 12 + "px"),
          p.style.setProperty("--w", t.offsetWidth - 24 + "px"));
      }
      let q = 0;
      const $ = (e) => e === q;
      const k = [
          ["$", "git add index.html"],
          ["$", 'git commit -m "Hero line, final"'],
          ["dim", "[main 3f2a91c] Hero line, final"],
          ["dim", " 1 file changed, 1 insertion(+), 1 deletion(-)"],
          ["$", "git log --oneline -3"],
          ["ok", "3f2a91c Hero line, final"],
          ["dim", "b81e04d Tokens from the Figma file"],
          ["dim", "9c27a1a First pass, all nine pages"],
        ],
        R = '\x3cspan class="pr">$ \x3c/span>';
      const I = [...g.querySelectorAll("li")],
        P = g.querySelector(".dep__st b"),
        F = g.querySelector(".dep__bar"),
        B = g.querySelector(".dep__took"),
        H = () => {
          (g.classList.remove("is-busy"),
            g.classList.add("is-done"),
            (P.textContent = "Live"),
            I.forEach((e) => e.classList.add("is-up")),
            F.style.setProperty("--p", 1),
            (B.textContent = "Published in 1.4s"));
        };
      let D = -1,
        O = 0,
        W = !1,
        z = !1,
        G = !1,
        N = !1;
      const j = (e, t) => {
        (e.classList.remove(t), e.offsetWidth, e.classList.add(t));
      };
      function U(e) {
        ((D = e),
          s.forEach((t, o) => {
            (t.classList.toggle("is-on", o === e),
              t.setAttribute("aria-pressed", String(o === e)));
          }),
          n
            .querySelectorAll("[data-i]")
            .forEach((t) => t.classList.toggle("is-on", +t.dataset.i === e)));
      }
      const V = (e) =>
        Object.entries(y).forEach(([t, o]) =>
          o.classList.toggle("is-zone", t === e),
        );
      async function X(t, n) {
        const r = ++q;
        if (
          ((G = !0),
          clearTimeout(O),
          (f.textContent = x[A]),
          L(_),
          h.classList.remove("is-tok"),
          V(null),
          U(t),
          !v())
        ) {
          if ((await w(n ? 240 : 820), !$(r))) return;
          if ((j(e, "is-hit"), j(e, "is-drop"), await w(n ? 150 : 430), !$(r)))
            return;
          j(o, "is-lit");
        }
        const a = "none" !== getComputedStyle(y.tree).display;
        (V(t < 2 || (2 === t && !a) ? "ed" : 2 === t ? "tree" : "side"),
          0 === t
            ? (T("preview"),
              await (async function (e) {
                if ("html" !== _ && (L("html", !0), await w(520), !$(e)))
                  return;
                const t = i.children[9],
                  o = E("html", '  \x3ch1 class="hero">'),
                  n = E("html", "\x3c/h1>"),
                  r = x[A],
                  a = x[(A + 1) % x.length];
                if (
                  (t.classList.add("is-cur"),
                  (t.innerHTML =
                    o +
                    `\x3cspan class="sel">${S(r)}\x3c/span>\x3ci class="caret">\x3c/i>` +
                    n),
                  await w(520),
                  $(e))
                ) {
                  A = (A + 1) % x.length;
                  for (let r = 0; r <= a.length; r++) {
                    const s = a.slice(0, r);
                    if (
                      ((t.innerHTML =
                        o + S(s) + '\x3ci class="caret">\x3c/i>' + n),
                      (f.textContent = s || " "),
                      await w(" " === a[r - 1] ? 80 : 34 + 34 * Math.random()),
                      !$(e))
                    )
                      return;
                  }
                  (await w(900),
                    $(e) &&
                      ((t.innerHTML = o + S(a) + n),
                      t.classList.remove("is-cur")));
                }
              })(r))
            : 1 === t
              ? (T("preview"),
                await (async function (e) {
                  (L("css", !0), h.classList.add("is-tok"), await w(380));
                  for (let t = 2; t <= 6; t++) {
                    if (!$(e)) return;
                    (i.children[t].classList.add("is-sync"), await w(130));
                  }
                })(r))
              : 2 === t
                ? await (async function (e) {
                    const t = [...y.tree.querySelectorAll(".ide__row")];
                    for (const o of t) {
                      if (!$(e)) return;
                      (o.classList.remove("is-ping"),
                        o.offsetWidth,
                        o.classList.add("is-ping"),
                        await w(110));
                    }
                    (await w(200), $(e) && L("js", !0));
                  })(r)
                : 3 === t
                  ? (T("term"),
                    await (async function (e) {
                      m.innerHTML = "";
                      for (const [t, o] of k) {
                        const n = document.createElement("div");
                        if ("$" === t) {
                          ((n.innerHTML =
                            R +
                            '\x3cspan>\x3c/span>\x3ci class="caret">\x3c/i>'),
                            m.append(n));
                          for (let t = 1; t <= o.length; t++)
                            if (
                              ((n.children[1].textContent = o.slice(0, t)),
                              await w(20 + 26 * Math.random()),
                              !$(e))
                            )
                              return;
                          (await w(300), n.lastChild.remove());
                        } else
                          ((n.className = t),
                            (n.textContent = o),
                            m.append(n),
                            await w(130));
                        if (!$(e)) return;
                      }
                      m.insertAdjacentHTML(
                        "beforeend",
                        `\x3cdiv>${R}\x3ci class="caret">\x3c/i>\x3c/div>`,
                      );
                    })(r))
                  : 4 === t
                    ? (T("deploy"),
                      await (async function (e) {
                        (g.classList.remove("is-done"),
                          g.classList.add("is-busy"),
                          (P.textContent = "Uploading"),
                          I.forEach((e) => e.classList.remove("is-up")),
                          F.style.setProperty("--p", 0),
                          (B.textContent = "Uploading 5 of 5"));
                        for (let t = 0; t < I.length; t++) {
                          if ((await w(300 + 160 * Math.random()), !$(e)))
                            return;
                          (I[t].classList.add("is-up"),
                            F.style.setProperty("--p", (t + 1) / I.length));
                        }
                        (await w(340), $(e) && H());
                      })(r))
                    : (T("preview"), j(h, "is-load"), await w(900)),
          $(r) && ((G = !1), Y(2600)));
      }
      function Y(e) {
        (clearTimeout(O),
          !W || z || v() || (O = setTimeout(() => X((D + 1) % s.length), e)));
      }
      (s.forEach((e, t) => {
        const o = () => {
          ((z = !0), clearTimeout(O), D !== t && X(t, !0));
        };
        (e.addEventListener("pointerenter", o),
          e.addEventListener("focus", o),
          e.addEventListener("click", () => {
            ((z = !0), (D === t && G) || X(t, !0));
          }));
        const n = () => {
          ((z = !1), G || Y(3200));
        };
        (e.addEventListener("pointerleave", n), e.addEventListener("blur", n));
      }),
        o.addEventListener("pointerenter", () => {
          ((z = !0), clearTimeout(O));
        }),
        o.addEventListener("pointerleave", () => {
          ((z = !1), G || Y(3200));
        }));
      const Z = { term: 3, deploy: 4, preview: 5 };
      function Q() {
        const e = o.offsetWidth,
          t = o.offsetHeight;
        if (!e || !t) return;
        const n = e < 600,
          a = n ? 22 : 38,
          s = n ? 16 : 24,
          i = n ? 26 : 42,
          l = e * (n ? 0.2 : 0.29),
          c = e - l,
          d = (e) => e.toFixed(1),
          u = `M0 ${a}A${a} ${a} 0 0 1 ${a} 0H${d(l)}C${d(l + 0.55 * i)} 0 ${d(l + 0.45 * i)} ${s} ${d(l + i)} ${s}H${d(c - i)}C${d(c - 0.45 * i)} ${s} ${d(c - 0.55 * i)} 0 ${d(c)} 0H${e - a}A${a} ${a} 0 0 1 ${e} ${a}V${t - a}A${a} ${a} 0 0 1 ${e - a} ${t}H${a}A${a} ${a} 0 0 1 0 ${t - a}Z`,
          p = `M${d(l + i)} ${s}H${d(c - i)}`;
        (r.setAttribute("viewBox", `0 0 ${e} ${t}`),
          (r.innerHTML = `\x3cdefs>\x3clinearGradient id="ideFill" x1="0" y1="0" x2="0" y2="1">\x3cstop offset="0" stop-color="#fff" stop-opacity=".03"/>\x3cstop offset=".45" stop-color="#fff" stop-opacity=".008"/>\x3cstop offset="1" stop-color="#fff" stop-opacity="0"/>\x3c/linearGradient>\x3clinearGradient id="ideLip" gradientUnits="userSpaceOnUse" x1="${d(l + i)}" x2="${d(c - i)}" y1="0" y2="0">\x3cstop offset="0" stop-color="#fff" stop-opacity="0"/>\x3cstop offset=".5" stop-color="#fff" stop-opacity=".95"/>\x3cstop offset="1" stop-color="#fff" stop-opacity="0"/>\x3c/linearGradient>\x3c/defs>\x3cpath class="ide__edge" d="${u}"/>\x3cpath class="ide__glow" d="${p}"/>\x3cpath class="ide__lip" d="${p}"/>`));
      }
      function K() {
        if ((Q(), T(C), "none" === getComputedStyle(n).display)) return;
        const t = e.getBoundingClientRect(),
          o = a.getBoundingClientRect();
        if (!t.width || !o.width) return;
        const r = o.width / 2,
          i = o.left - t.left + r,
          l = o.top - t.top + r,
          c = (e) => e.toFixed(1);
        let d = "";
        (s.forEach((e, o) => {
          const n = e.querySelector(".hub__port").getBoundingClientRect(),
            a = n.left - t.left + n.width / 2,
            s = n.top - t.top + n.height / 2,
            u = a < i ? -1 : 1,
            p = o % 3;
          let h, f;
          if (1 === p) ((h = i + u * r * 1.34), (f = l - 0.12 * r));
          else {
            const e = ((0 === p ? -24 : 24) * Math.PI) / 180;
            ((h = i + u * r * Math.cos(e)), (f = l + r * Math.sin(e)));
          }
          const m = h - a,
            g = `M${c(a)} ${c(s)}C${c(a + 0.55 * m)} ${c(s)} ${c(h - 0.5 * m)} ${c(f)} ${c(h)} ${c(f)}`;
          d += `\x3cpath class="hw" data-i="${o}" d="${g}"/>\x3cpath class="hw-c" data-i="${o}" pathLength="100" style="--dl:${c(1.17 * -o)}s" d="${g}"/>`;
        }),
          n.setAttribute("viewBox", `0 0 ${c(t.width)} ${c(t.height)}`),
          (n.innerHTML = d),
          n.querySelectorAll(".hw").forEach((e) => {
            const t = e.getTotalLength(),
              o = e.getPointAtLength(0.84 * t);
            n.insertAdjacentHTML(
              "beforeend",
              `\x3ccircle class="hw-j" data-i="${e.dataset.i}" r="2.2" cx="${c(o.x)}" cy="${c(o.y)}"/>`,
            );
          }),
          U(D));
      }
      return (
        d.forEach((e) =>
          e.addEventListener("click", () => {
            ((z = !0), X(Z[e.dataset.pane], !0));
          }),
        ),
        c.forEach((e) =>
          e.addEventListener("click", () => {
            (q++,
              (G = !1),
              clearTimeout(O),
              (f.textContent = x[A]),
              h.classList.remove("is-tok"),
              U(2),
              V("none" !== getComputedStyle(y.tree).display ? "tree" : "ed"),
              L(e.dataset.file, !0));
          }),
        ),
        new IntersectionObserver(
          ([t]) => {
            ((W = t.isIntersecting),
              e.classList.toggle("is-live", W),
              o.classList.toggle("is-live", W),
              W
                ? N || v()
                  ? G || Y(1600)
                  : ((N = !0), (O = setTimeout(() => X(0), 700)))
                : clearTimeout(O));
          },
          { threshold: 0.2 },
        ).observe(document.getElementById("stack")),
        t.addEventListener?.("change", () => {
          v() && (q++, (G = !1), clearTimeout(O), H());
        }),
        L("html"),
        (m.innerHTML =
          k
            .map(([e, t]) =>
              "$" === e
                ? `\x3cdiv>${R}${S(t)}\x3c/div>`
                : `\x3cdiv class="${e}">${S(t)}\x3c/div>`,
            )
            .join("") + `\x3cdiv>${R}\x3ci class="caret">\x3c/i>\x3c/div>`),
        H(),
        T("preview"),
        window.ResizeObserver && new ResizeObserver(Q).observe(o),
        K(),
        { measure: K }
      );
    })());
  function R(e, t, o) {
    if (!e) return () => {};
    const n = e.querySelector(t.card),
      r = e.querySelector(t.tab),
      a = e.querySelector(t.edge),
      s = e.querySelector(t.line),
      i = e.querySelector(t.lit),
      l = e.querySelector("linearGradient");
    return window.CSS &&
      CSS.supports &&
      CSS.supports("clip-path", 'path("M0 0L1 1Z")') &&
      n &&
      r &&
      a
      ? function () {
          const c = getComputedStyle(e),
            d = (e) => parseFloat(c.getPropertyValue(e)) || 0,
            u = d("--tabH"),
            p = d("--tabX"),
            h = d("--tabR"),
            f = d("--filletR"),
            m = d("--cardR"),
            g = Math.round(n.getBoundingClientRect().width),
            y = Math.round(n.getBoundingClientRect().height);
          if (!g || !y) return;
          const v = g - m - f - p,
            w = Math.min(Math.ceil(r.getBoundingClientRect().width), v),
            x = w >= 90 && u > 0.5 && p >= m + f - 0.01 && u >= h + f - 0.01,
            b = (e) => (o ? y - e : e),
            S = (e, t) => ["M", e, b(t)],
            M = (e, t) => ["L", e, b(t)],
            E = (e, t, n, r) => ["A", e, e, 0, 0, o ? 1 - t : t, n, b(r)],
            _ = [
              M(g - m, u),
              E(m, 1, g, u + m),
              M(g, y - m),
              E(m, 1, g - m, y),
              M(m, y),
              E(m, 1, 0, y - m),
              M(0, u + m),
              E(m, 1, m, u),
            ],
            A =
              (x
                ? [
                    S(m, u),
                    M(p - f, u),
                    E(f, 0, p, u - f),
                    M(p, h),
                    E(h, 1, p + h, 0),
                    M(p + w - h, 0),
                    E(h, 1, p + w, h),
                    M(p + w, u - f),
                    E(f, 0, p + w + f, u),
                    ..._,
                  ]
                : [S(m, u), ..._]
              )
                .flat()
                .join(" ") + " Z";
          ((n.style.clipPath = 'path("' + A + '")'),
            a.setAttribute("viewBox", "0 0 " + g + " " + y),
            s.setAttribute("d", A),
            i.setAttribute(
              "d",
              o
                ? "M " + m + " " + b(y) + " L " + (g - m) + " " + b(y)
                : x
                  ? "M " + (p + w + f) + " " + u + " L " + (g - m) + " " + u
                  : "M " + m + " " + u + " L " + (g - m) + " " + u,
            ),
            l && l.setAttribute("x2", g),
            e.classList.add(t.done));
        }
      : () => {};
  }
  const I = R(
    document.getElementById("mast"),
    {
      card: ".mast__card",
      tab: ".mast__tab",
      edge: ".mast__edge",
      line: ".mast__edge-line",
      lit: ".mast__edge-lit",
      done: "mast--path",
    },
    !0,
  );
  ((() => {
    const o = (e) => 1 - Math.pow(1 - e, 3),
      n = (e, t, o) => {
        const n = performance.now(),
          r = (a) => {
            const s = Math.min(1, (a - n) / e);
            (t(s), s < 1 ? requestAnimationFrame(r) : o && o());
          };
        requestAnimationFrame(r);
      };
    if (e.classList.contains("veiled")) {
      sessionStorage.removeItem("umbra-veil");
      const t = document.createElement("div");
      ((t.className = "veil"),
        (t.innerHTML = '\x3ci class="veil__ring">\x3c/i>'),
        document.body.appendChild(t),
        e.classList.remove("veiled"));
      const r = Math.hypot(innerWidth, innerHeight) / 2 + 40;
      n(
        900,
        (e) => t.style.setProperty("--r", (o(e) * r).toFixed(1) + "px"),
        () => t.remove(),
      );
    }
    (document.addEventListener("click", (e) => {
      const r = e.target.closest("a[href]");
      if (
        !r ||
        e.defaultPrevented ||
        0 !== e.button ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      if ((r.target && "_self" !== r.target) || r.hasAttribute("download"))
        return;
      const a = new URL(r.href, location.href);
      if (
        a.origin !== location.origin ||
        a.pathname === location.pathname ||
        !/\.html?$|\/$/.test(a.pathname)
      )
        return;
      if ((e.preventDefault(), t.matches)) return void (location.href = a.href);
      const s = e.clientX || innerWidth / 2,
        i = e.clientY || innerHeight / 2,
        l = document.createElement("i");
      ((l.className = "shut"),
        (l.style.left = s + "px"),
        (l.style.top = i + "px"),
        document.body.appendChild(l));
      const c =
        2 *
          Math.hypot(
            Math.max(s, innerWidth - s),
            Math.max(i, innerHeight - i),
          ) +
        40;
      n(
        560,
        (e) => {
          const t = 10 + o(e) * c;
          l.style.width = l.style.height = t + "px";
        },
        () => {
          (sessionStorage.setItem("umbra-veil", "1"), (location.href = a.href));
        },
      );
    }),
      addEventListener("pageshow", (e) => {
        e.persisted &&
          document.querySelectorAll(".shut").forEach((e) => e.remove());
      }));
  })(),
    (() => {
      const e = [
          ...document.querySelectorAll(
            '.navlinks a[href^="#"]:not(.nav-cta), .drawer a[href^="#"]:not(.btn)',
          ),
        ],
        t = [...new Set(e.map((e) => e.getAttribute("href").slice(1)))]
          .map((e) => document.getElementById(e))
          .filter(Boolean);
      if (!t.length || !("IntersectionObserver" in window)) return;
      const o = new Set(),
        n = new IntersectionObserver(
          (n) => {
            n.forEach((e) =>
              e.isIntersecting ? o.add(e.target) : o.delete(e.target),
            );
            const r = t.find((e) => o.has(e));
            var a;
            ((a = r ? r.id : null),
              e.forEach((e) => {
                a && e.getAttribute("href") === "#" + a
                  ? e.setAttribute("aria-current", "true")
                  : e.removeAttribute("aria-current");
              }));
          },
          { rootMargin: "-48% 0px -48% 0px" },
        );
      t.forEach((e) => n.observe(e));
    })());
  const P = (() => {
      const e = document.getElementById("binder");
      if (!e) return () => {};
      const o = [...e.querySelectorAll(".divider")],
        n =
          window.CSS &&
          CSS.supports &&
          CSS.supports("clip-path", 'path("M0 0L1 1Z")'),
        r = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      (r.setAttribute("width", 0),
        r.setAttribute("height", 0),
        r.setAttribute("aria-hidden", "true"),
        (r.style.position = "absolute"),
        (r.innerHTML =
          '\x3cdefs>\x3clinearGradient id="dividerLit" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="800" y2="0">\x3cstop offset="0" stop-color="#fff" stop-opacity="0"/>\x3cstop offset=".5" stop-color="#fff" stop-opacity=".55"/>\x3cstop offset="1" stop-color="#fff" stop-opacity="0"/>\x3c/linearGradient>\x3c/defs>'),
        e.prepend(r));
      const a = r.querySelector("linearGradient");
      let s = null;
      function i(e, n) {
        const r = o.find((e) => e.classList.contains("is-front"));
        if (e === r) return;
        const a = () => {
          o.forEach((t) => {
            const o = t === e;
            (t.classList.toggle("is-front", o),
              t
                .querySelector(".divider__tab")
                .setAttribute("aria-pressed", o ? "true" : "false"),
              (t.querySelector(".divider__body").inert = !o));
          });
        };
        if ((s && s.progress(1), !window.gsap || t.matches))
          return (a(), void (n && e.querySelector(".divider__tab").focus()));
        s = gsap
          .timeline({
            onComplete: () => {
              (gsap.set(o, { clearProps: "transform" }), (s = null));
            },
          })
          .set(e, { x: -6, y: 14, scale: 0.992 })
          .set(r, { x: 0, y: 0, scale: 1 })
          .to(e, {
            x: 86,
            y: 4,
            rotation: 1.6,
            duration: 0.38,
            ease: "power2.out",
          })
          .to(
            r,
            {
              x: -10,
              y: 16,
              scale: 0.992,
              duration: 0.5,
              ease: "power2.inOut",
            },
            "\x3c.08",
          )
          .add(a, "-=.2")
          .to(e, {
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            duration: 0.62,
            ease: "power3.out",
          })
          .to(r, { x: -6, y: 14, duration: 0.4, ease: "power2.out" }, "\x3c");
      }
      return (
        o.forEach((e) => {
          const t = e.querySelector(".divider__tab");
          (t.addEventListener("click", () => i(e)),
            t.addEventListener("keydown", (t) => {
              if ("ArrowDown" !== t.key && "ArrowUp" !== t.key) return;
              t.preventDefault();
              const n = o[(o.indexOf(e) + 1) % o.length];
              (i(n, !0), n.querySelector(".divider__tab").focus());
            }));
        }),
        function () {
          n &&
            o.forEach((e) => {
              const t = e.querySelector(".divider__sheet"),
                o = getComputedStyle(e),
                n = (e) => parseFloat(o.getPropertyValue(e)) || 0,
                r = n("--tabD"),
                s = n("--tabL"),
                i = n("--cardR"),
                l = n("--tabR"),
                c = n("--filletR"),
                d = e.querySelector(".divider__tab").offsetTop,
                u = t.offsetWidth,
                p = t.offsetHeight,
                h = u - r;
              if (!u || !p) return;
              const f = [
                "M",
                i,
                0,
                "L",
                h - i,
                0,
                "A",
                i,
                i,
                0,
                0,
                1,
                h,
                i,
                "L",
                h,
                d - c,
                "A",
                c,
                c,
                0,
                0,
                0,
                h + c,
                d,
                "L",
                h + r - l,
                d,
                "A",
                l,
                l,
                0,
                0,
                1,
                h + r,
                d + l,
                "L",
                h + r,
                d + s - l,
                "A",
                l,
                l,
                0,
                0,
                1,
                h + r - l,
                d + s,
                "L",
                h + c,
                d + s,
                "A",
                c,
                c,
                0,
                0,
                0,
                h,
                d + s + c,
                "L",
                h,
                p - i,
                "A",
                i,
                i,
                0,
                0,
                1,
                h - i,
                p,
                "L",
                i,
                p,
                "A",
                i,
                i,
                0,
                0,
                1,
                0,
                p - i,
                "L",
                0,
                i,
                "A",
                i,
                i,
                0,
                0,
                1,
                i,
                0,
                "Z",
              ].join(" ");
              ((t.style.clipPath = 'path("' + f + '")'),
                (t.style.borderRadius = "0"));
              (e
                .querySelector(".divider__edge")
                .setAttribute("viewBox", "0 0 " + u + " " + p),
                e.querySelector(".divider__line").setAttribute("d", f),
                e
                  .querySelector(".divider__lit")
                  .setAttribute("d", "M " + i + " 0.5 L " + (h - i) + " 0.5"),
                a.setAttribute("x2", h));
            });
        }
      );
    })(),
    F = (() => {
      const e = document.getElementById("mast");
      if (!e) return { measure() {} };
      const t = e.querySelector(".navlinks"),
        o = e.querySelector(".mast__tab"),
        n = e.parentElement,
        r = document.querySelector("#mastLit stop:nth-child(2)"),
        a = (e, t, o) =>
          (o = Math.min(1, Math.max(0, (o - e) / (t - e)))) * o * (3 - 2 * o),
        s = (e, t, o) => e + (t - e) * o,
        i = matchMedia("(prefers-reduced-motion: reduce)");
      let l = 0,
        c = 0,
        d = !1,
        u = -1,
        p = 0;
      function h() {
        const r = getComputedStyle(n);
        ((l =
          n.clientWidth -
          parseFloat(r.paddingLeft) -
          parseFloat(r.paddingRight)),
          (d = innerWidth <= 860));
        const a = Math.max(0, t.children.length - 1),
          s =
            parseFloat(getComputedStyle(e).getPropertyValue("--navGap")) || 32,
          i = t.getBoundingClientRect().width - a * (s - 22);
        ((c = d
          ? l
          : Math.min(
              l,
              Math.ceil(6 + o.getBoundingClientRect().width + 56 + i + 18),
            )),
          u >= 0 && f(u));
      }
      function f(t) {
        const o = s(d ? 52 : 54, d ? 48 : 50, a(0.3, 1, t)),
          n = (d ? 22 : 26) * (1 - a(0, 0.6, t)),
          i = d ? 10 : 12,
          u = Math.min(i, n / 2),
          p = u,
          h = s(i, o / 2, a(0.5, 1, t)),
          f = s(3 * i, d ? 6 : 8, a(0.55, 1, t)),
          m = (t, o) => e.style.setProperty(t, o);
        (m("--barH", o.toFixed(2) + "px"),
          m("--tabH", n.toFixed(2) + "px"),
          m("--tabR", u.toFixed(2) + "px"),
          m("--filletR", p.toFixed(2) + "px"),
          m("--cardR", h.toFixed(2) + "px"),
          m("--tabX", f.toFixed(2) + "px"),
          m("--navGap", s(32, 22, a(0.2, 1, t)).toFixed(2) + "px"),
          m("--mastA", s(0.58, 0.86, t).toFixed(3)),
          m("--turn", (-48 * t).toFixed(2) + "deg"),
          e
            .closest(".masthead")
            .style.setProperty("--fade", a(0, 0.7, t).toFixed(3)),
          (e.style.width = l ? s(l, c, a(0, 1, t)).toFixed(1) + "px" : ""),
          r && r.setAttribute("stop-opacity", s(0.42, 0.8, t).toFixed(3)),
          I());
      }
      function m() {
        p = 0;
        const e = i.matches
            ? scrollY > 40
              ? 1
              : 0
            : Math.min(1, Math.max(0, scrollY / 240)),
          t = u < 0 || i.matches ? e : u + 0.2 * (e - u),
          o = Math.abs(e - t) < 0.0015;
        ((u = o ? e : t), f(u), o || (p = requestAnimationFrame(m)));
      }
      const g = () => {
        p || (p = requestAnimationFrame(m));
      };
      return (
        addEventListener("scroll", g, { passive: !0 }),
        h(),
        m(),
        { measure: h, kick: g }
      );
    })(),
    B = (() => {
      const e = document.getElementById("fqDeck");
      if (!e) return () => {};
      const o = [...e.querySelectorAll(".fq")],
        n = matchMedia("(max-width:760px)"),
        r = o.map((e) =>
          R(
            e,
            {
              card: ".fq__card",
              tab: ".fq__tab",
              edge: ".fq__edge",
              line: ".fq__line",
              lit: ".fq__lit",
              done: "fq--path",
            },
            !1,
          ),
        );
      let a = o.map((e, t) => t);
      function s() {
        a.forEach((e, t) => {
          const n = o[e],
            r = 0 === t;
          (n.style.setProperty("--d", t),
            (n.style.zIndex = String(20 - t)),
            n.classList.toggle("is-front", r),
            n
              .querySelector(".fq__tab")
              .setAttribute("aria-expanded", String(r)));
          const a = n.querySelector(".fq__a");
          r ? a.removeAttribute("inert") : a.setAttribute("inert", "");
        });
      }
      function i(e, r) {
        if (a[0] === e) return;
        a = [e, ...a.filter((t) => t !== e)];
        const i = o[e];
        (n.matches ||
          t.matches ||
          !i.animate ||
          i.animate(
            [
              { translate: "0 0" },
              { translate: "0 -34px", offset: 0.4 },
              { translate: "0 0" },
            ],
            { duration: 720, easing: "cubic-bezier(.3,.7,.3,1)" },
          ),
          s(),
          r && i.querySelector(".fq__tab").focus({ preventScroll: !0 }));
      }
      function l() {
        const t = e.clientWidth;
        if (!t) return;
        const a = n.matches
          ? 150
          : Math.min(160, (t - 40 - 40 - 10 * (o.length - 1)) / o.length);
        (o.forEach((e, t) => {
          (e.style.setProperty("--tabW", a.toFixed(1) + "px"),
            e.style.setProperty(
              "--tabX",
              (n.matches ? 40 : 40 + t * (a + 10)).toFixed(1) + "px",
            ));
        }),
          r.forEach((e) => e()));
      }
      if (
        (o.forEach((e, t) => {
          (e.querySelector(".fq__tab").addEventListener("click", () => i(t)),
            e.querySelector(".fq__q").addEventListener("click", () => {
              n.matches && i(t);
            }));
          const r = e.querySelector(".fq__next");
          r && r.addEventListener("click", () => i((t + 1) % o.length, !0));
        }),
        e.addEventListener("keydown", (e) => {
          const t = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          t &&
            e.target.classList.contains("fq__tab") &&
            !n.matches &&
            (e.preventDefault(), i((a[0] + t + o.length) % o.length, !0));
        }),
        n.addEventListener?.("change", l),
        window.ResizeObserver)
      ) {
        const e = new ResizeObserver((e) =>
          e.forEach((e) => {
            const t = o.indexOf(e.target.parentElement);
            t >= 0 && r[t]();
          }),
        );
        o.forEach((t) => e.observe(t.querySelector(".fq__card")));
      }
      return (s(), l(), l);
    })(),
    H = (() => {
      const e = document.querySelector(".foot__shape"),
        t = e && e.querySelector(".foot__edge"),
        o = () => {
          if (!t) return;
          const o = e.offsetWidth,
            n = e.offsetHeight;
          if (!o || !n) return;
          const r = o < 600,
            a = r ? 22 : 38,
            s = r ? 16 : 24,
            i = r ? 26 : 42,
            l = o * (r ? 0.2 : 0.29),
            c = o - l,
            d = (e) => e.toFixed(1),
            u = `M0 ${a}A${a} ${a} 0 0 1 ${a} 0H${d(l)}C${d(l + 0.55 * i)} 0 ${d(l + 0.45 * i)} ${s} ${d(l + i)} ${s}H${d(c - i)}C${d(c - 0.45 * i)} ${s} ${d(c - 0.55 * i)} 0 ${d(c)} 0H${o - a}A${a} ${a} 0 0 1 ${o} ${a}V${n - a}A${a} ${a} 0 0 1 ${o - a} ${n}H${a}A${a} ${a} 0 0 1 0 ${n - a}Z`,
            p = `M${d(l + i)} ${s}H${d(c - i)}`;
          (t.setAttribute("viewBox", `0 0 ${o} ${n}`),
            (t.innerHTML = `\x3cdefs>\x3clinearGradient id="footFill" x1="0" y1="0" x2="0" y2="1">\x3cstop offset="0" stop-color="#fff" stop-opacity=".03"/>\x3cstop offset=".35" stop-color="#fff" stop-opacity=".008"/>\x3cstop offset="1" stop-color="#fff" stop-opacity="0"/>\x3c/linearGradient>\x3clinearGradient id="footLip" gradientUnits="userSpaceOnUse" x1="${d(l + i)}" x2="${d(c - i)}" y1="0" y2="0">\x3cstop offset="0" stop-color="#fff" stop-opacity="0"/>\x3cstop offset=".5" stop-color="#fff" stop-opacity=".95"/>\x3cstop offset="1" stop-color="#fff" stop-opacity="0"/>\x3c/linearGradient>\x3c/defs>\x3cpath class="fe-edge" d="${u}"/>\x3cpath class="fe-glow" d="${p}"/>\x3cpath class="fe-lip" d="${p}"/>`));
        };
      return (
        e && window.ResizeObserver && new ResizeObserver(o).observe(e),
        () => {
          (o(), I());
        }
      );
    })();
  (l(),
    H(),
    k.measure(),
    window.__pvObserve && window.__pvObserve(document),
    addEventListener("load", () => {
      (l(), F.measure(), H(), k.measure(), P(), B());
    }),
    addEventListener(
      "resize",
      a(() => {
        (l(), F.measure(), H(), k.measure(), P(), B(), L(), A.length && C());
      }, 160),
    ),
    document.fonts &&
      document.fonts.ready &&
      document.fonts.ready.then(() => {
        (l(), F.measure(), H(), k.measure(), P(), B(), L());
      }));
  const D = () => document.documentElement.clientWidth,
    O = () => document.documentElement.clientHeight,
    W = {
      ready: !1,
      running: !1,
      raf: 0,
      W: D(),
      H: O(),
      drift: 0,
      pin: 0,
      render: !1,
    };

  (!(function () {
    if (!window.gsap || !window.ScrollTrigger) return;
    if ((gsap.registerPlugin(ScrollTrigger), t.matches)) return;
    if ((e.classList.add("motion"), l(), window.Lenis)) {
      const e = new Lenis({
        duration: 1,
        wheelMultiplier: 1,
        touchMultiplier: 1.5,
      });
      ((window.__lenis = e),
        s.done || e.stop(),
        e.on("scroll", ScrollTrigger.update),
        gsap.ticker.add((t) => e.raf(1e3 * t)),
        gsap.ticker.lagSmoothing(0));
    }
    const o = document.getElementById("stage"),
      n = (t) => {
        ((W.render = t),
          e.classList.contains("gl") &&
            (t && W.start(),
            gsap.to(o, {
              autoAlpha: t ? 1 : 0,
              duration: 0.5,
              ease: "power2.out",
              onComplete: () => {
                t || W.stop();
              },
            })));
      };
    W.setStage = n;
    const r = (e, t, o, n, r) => {
        const a = performance.now(),
          s = gsap.utils
            .toArray(e)
            .filter((e) => e && (!e.__shown || (e.__playAt || 0) > a));
        if (!s.length) return;
        gsap.set(s, t);
        const i = (e) => {
          e.__done ||
            ((e.__done = !0),
            s.forEach((e) => {
              ((e.__shown = !0),
                (e.__playAt = performance.now() + 1e3 * (o.delay || 0)));
            }),
            gsap.to(
              s,
              Object.assign(
                { clearProps: "opacity,transform", overwrite: "auto" },
                o,
              ),
            ),
            e.kill());
        };
        ScrollTrigger.create({
          trigger: n,
          start: r,
          onEnter: i,
          onRefresh: (e) => {
            e.progress > 0 && i(e);
          },
        });
      },
      c = (e, t, o, n) => {
        document.querySelectorAll(e).forEach((e) => {
          const r = T(e);
          if (!r.length) return;
          if (e.__shown) {
            const t = (e.__playAt || 0) - performance.now();
            return t <= 0
              ? void gsap.set(r, { yPercent: 0 })
              : void gsap.fromTo(
                  r,
                  { yPercent: 118 },
                  {
                    yPercent: 0,
                    duration: 0.85,
                    ease: "expo.out",
                    stagger: n || 0.075,
                    delay: t / 1e3,
                  },
                );
          }
          gsap.set(r, { yPercent: 118 });
          const a = (t) => {
            if (e.__shown) return;
            e.__shown = !0;
            const o = e.closest("#hero") ? i() : 0;
            ((e.__playAt = performance.now() + 1e3 * o),
              gsap.to(r, {
                yPercent: 0,
                duration: 0.85,
                ease: "expo.out",
                stagger: n || 0.075,
                delay: o,
              }),
              t.kill());
          };
          ScrollTrigger.create({
            trigger: t || e,
            start: o || "top 88%",
            onEnter: a,
            onRefresh: (e) => {
              e.progress > 0 && a(e);
            },
          });
        });
      };
    function d() {
      !(function () {
        const e = document.querySelector(".hero__terrain"),
          t = document.getElementById("heroRange");
        if (e && t) {
          if (!e.__shown || e.__playAt > performance.now()) {
            e.__shown = !0;
            const t = 0.25 + i();
            ((e.__playAt = performance.now() + 1e3 * t),
              gsap.fromTo(
                e,
                { yPercent: 13, opacity: 0 },
                {
                  yPercent: 0,
                  opacity: 1,
                  duration: 1.5,
                  ease: "power2.out",
                  delay: t,
                },
              ));
          }
          (gsap.to(t, {
            yPercent: 17,
            opacity: 0.18,
            ease: "none",
            scrollTrigger: {
              trigger: "#hero",
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          }),
            gsap.to(".hero__brand", {
              yPercent: -9,
              ease: "none",
              scrollTrigger: {
                trigger: "#hero",
                start: "top top",
                end: "bottom top",
                scrub: 0.6,
              },
            }));
        }
      })();
      const e = gsap.utils.toArray(".sch-pulse");
      if (e.length) {
        const t = e.map((e, t) => {
          const o = e.getTotalLength ? e.getTotalLength() : 300,
            n = Math.min(46, 0.3 * o),
            r = Number(e.dataset.pulse) || 1;
          return gsap
            .timeline({ repeat: -1, delay: 0.4 * t + 0.16 * r })
            .fromTo(
              e,
              {
                strokeDasharray: n + " " + (o + n),
                strokeDashoffset: n,
                opacity: 0,
              },
              {
                strokeDashoffset: -o,
                opacity: 1,
                duration: 1.9,
                ease: "power1.inOut",
              },
            )
            .to(e, { opacity: 0, duration: 0.3 }, "-=0.32")
            .to({}, { duration: 1.1 });
        });
        (t.forEach((e) => e.pause()),
          ScrollTrigger.create({
            trigger: ".bento",
            start: "top bottom",
            end: "bottom top",
            onToggle: (e) => {
              (t.forEach((t) => (e.isActive ? t.play() : t.pause())),
                document
                  .querySelector(".bento")
                  .classList.toggle("is-live", e.isActive));
            },
          }));
        const o = document.querySelector("[data-breathe]");
        o &&
          gsap.to(o, {
            opacity: 0.5,
            duration: 2.7,
            repeat: -1,
            yoyo: !0,
            ease: "sine.inOut",
          });
      }
      (gsap.utils.toArray(".beams i").forEach((e, t) => {
        const o = 3.4 + (t % 5) * 0.85;
        (gsap.set(e, { yPercent: -140, opacity: 0 }),
          gsap
            .timeline({
              repeat: -1,
              delay: 0.72 * t + (t % 3) * 0.45,
              defaults: { ease: "none" },
            })
            .to(e, { opacity: 1, duration: 0.16 * o }, 0)
            .to(e, { yPercent: 420, duration: o }, 0)
            .to(e, { opacity: 0, duration: 0.3 * o }, 0.7 * o)
            .to({}, { duration: 2.2 + (t % 4) }));
      }),
        document.querySelectorAll(".mark").forEach((e) => {
          const t = e.querySelector("span");
          if (t.__shown && !(t.__playAt > performance.now())) return;
          ((t.__shown = !1), gsap.set(t, { opacity: 0, y: 14, scale: 0.94 }));
          const o = (o) => {
            if (t.__shown) return;
            t.__shown = !0;
            const n = e.closest("#hero") ? i() : 0;
            ((t.__playAt = performance.now() + 1e3 * n),
              gsap.to(t, {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.6,
                ease: "power3.out",
                delay: n,
                clearProps: "opacity,transform",
              }),
              o.kill());
          };
          ScrollTrigger.create({
            trigger: e,
            start: "top 94%",
            onEnter: o,
            onRefresh: (e) => {
              e.progress > 0 && o(e);
            },
          });
        }),
        c("#hero-h", "#hero", "top bottom", 0.09),
        c(
          "#stack-h, #problem-h, #worth-h, #proof-h, #pricing-h, #faq-h, #close-h",
        ),
        r(
          ".hero__sub",
          { y: 22, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            ease: "power2.out",
            stagger: 0.09,
            delay: 0.3 + i(),
          },
          "#hero",
          "top bottom",
        ),
        document.querySelectorAll("#problem .lede-mid").forEach((e) => {
          const t = T(e);
          t.length &&
            (gsap.set(t, { yPercent: 106, opacity: 0 }),
            gsap.to(t, {
              yPercent: 0,
              opacity: 1,
              ease: "none",
              stagger: 0.4,
              scrollTrigger: {
                trigger: e,
                start: "top 94%",
                end: "top 54%",
                scrub: 0.6,
              },
            }));
        }));
      const t = gsap.utils.toArray(".bcard");
      function o(e, t) {
        if (!e) return;
        const o = [],
          n = [];
        (e.querySelectorAll("[data-live]").forEach((e, t) => {
          if (!e.dataset.live) return;
          const r = [...e.querySelectorAll(e.dataset.live)];
          if (!r.length) return;
          n.push(...r);
          const a = gsap.timeline({ repeat: -1, paused: !0, delay: 0.9 * t });
          r.forEach((e) => {
            a.call(() => e.classList.add("is-lit"))
              .to({}, { duration: 0.62 })
              .call(() => e.classList.remove("is-lit"))
              .to({}, { duration: 0.12 });
          });
          const s = e.querySelector(".pv-btn");
          (s &&
            (n.push(s),
            a
              .call(() => s.classList.add("is-lit"))
              .to({}, { duration: 0.85 })
              .call(() => s.classList.remove("is-lit"))),
            a.to({}, { duration: 1.6 }),
            o.push(a));
        }),
          e.querySelectorAll("[data-fill]").forEach((e, t) => {
            const n = [...e.querySelectorAll(e.dataset.fill)];
            if (!n.length) return;
            const r = gsap.timeline({
              repeat: -1,
              paused: !0,
              delay: 0.5 + 0.6 * t,
            });
            (r
              .fromTo(
                n,
                { scaleX: 0 },
                {
                  scaleX: 1,
                  duration: 0.85,
                  ease: "power2.out",
                  stagger: 0.11,
                  transformOrigin: "left center",
                },
              )
              .to({}, { duration: 2.4 })
              .to(n, { scaleX: 0, duration: 0.4, ease: "power2.in" }),
              o.push(r));
          }),
          o.length &&
            ScrollTrigger.create({
              trigger: t,
              start: "top bottom",
              end: "bottom top",
              onToggle: (e) => {
                (o.forEach((t) => (e.isActive ? t.play() : t.pause())),
                  e.isActive || n.forEach((e) => e.classList.remove("is-lit")));
              },
            }));
      }
      (t.length &&
        (gsap.set(t, { y: 34, opacity: 0 }),
        gsap.to(t, {
          y: 0,
          opacity: 1,
          ease: "none",
          stagger: 0.5,
          scrollTrigger: {
            trigger: ".bento",
            start: "top 90%",
            end: "top 40%",
            scrub: 0.6,
          },
        })),
        gsap.utils.toArray(".ship").forEach((e) => {
          const t = e.querySelector(".pv, .compass"),
            o = e.querySelector(".ship__meta");
          (gsap.set(t, { yPercent: 12, opacity: 0 }),
            gsap.set(o, { y: 18, opacity: 0 }),
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: e,
                  start: "top 92%",
                  end: "top 58%",
                  scrub: 0.5,
                },
              })
              .to(t, { yPercent: 0, opacity: 1, ease: "none" }, 0)
              .to(o, { y: 0, opacity: 1, ease: "none" }, 0.3));
        }),
        o(document.getElementById("shipsGrid"), "#shipsGrid"));
      const n = document.getElementById("cmpNeedle");
      if (n) {
        const e = gsap.timeline({
          repeat: -1,
          paused: !0,
          defaults: { transformOrigin: "100px 100px" },
        });
        ([-34, 22, -12, 6, 0].forEach((t, o) => {
          e.to(n, {
            rotation: t,
            duration: 1.05 - 0.12 * o,
            ease: "power3.inOut",
          }).to({}, { duration: 4 === o ? 2.4 : 0.18 });
        }),
          gsap.set("#cmpSweep", { transformOrigin: "100px 100px" }));
        const t = gsap.to("#cmpSweep", {
          rotation: 360,
          duration: 26,
          repeat: -1,
          ease: "none",
          paused: !0,
        });
        ScrollTrigger.create({
          trigger: ".compass",
          start: "top bottom",
          end: "bottom top",
          onToggle: (o) => {
            o.isActive ? (e.play(), t.play()) : (e.pause(), t.pause());
          },
        });
      }
      const a = gsap.utils.toArray("#hive .hex");
      a.length &&
        (a.forEach((e, t) => {
          const o = 2.399 * t,
            n =
              (e.classList.contains("hex--far") ? 1.1 : 1) *
              (240 + (t % 3) * 80);
          gsap.fromTo(
            e,
            {
              "--ax": (Math.cos(o) * n).toFixed(1) + "px",
              "--ay": (Math.sin(o) * n * 0.6 + 60).toFixed(1) + "px",
              "--ar": (t % 2 ? 1 : -1) * (14 + 2.5 * t) + "deg",
              "--as": 0.7,
              opacity: 0,
            },
            {
              "--ax": "0px",
              "--ay": "0px",
              "--ar": "0deg",
              "--as": 1,
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: "#hive",
                start: `top ${96 - 1.6 * t}%`,
                end: `center ${62 - 0.8 * t}%`,
                scrub: 0.8,
              },
            },
          );
        }),
        gsap.fromTo(
          "#hive .hive__sun",
          { scale: 0.5, opacity: 0, rotation: -30 },
          {
            scale: 1,
            opacity: 1,
            rotation: 0,
            ease: "none",
            scrollTrigger: {
              trigger: "#hive",
              start: "top 88%",
              end: "center 55%",
              scrub: 0.8,
            },
          },
        ),
        gsap.fromTo(
          "#hive .hive__big",
          { yPercent: 18, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "#hive",
              start: "top 85%",
              end: "center 60%",
              scrub: 0.6,
            },
          },
        ));
      const s = document.getElementById("fanDeck");
      s &&
        gsap.fromTo(
          s,
          { "--fan": 0 },
          {
            "--fan": 1,
            ease: "none",
            scrollTrigger: {
              trigger: s,
              start: "top 88%",
              end: "top 38%",
              scrub: 0.6,
            },
          },
        );
      const l = gsap.utils.toArray("#stairs .step");
      if (l.length) {
        const e = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: "#stairs",
            start: "top 90%",
            end: "bottom 66%",
            scrub: 0.6,
          },
        });
        l.forEach((t, o) => {
          e.fromTo(
            t.querySelector(".step__b"),
            { scaleY: 0 },
            { scaleY: 1, duration: 1 },
            0.4 * o,
          ).fromTo(
            t.querySelector(".step__n"),
            { opacity: 0, y: 8 },
            { opacity: 1, y: 0, duration: 0.5 },
            0.4 * o + 0.7,
          );
        });
      }
      gsap.utils.toArray(".scale-row").forEach((e) => {
        const t = e.querySelector(".scale-row__s");
        (gsap.set(t, { x: -14, opacity: 0 }),
          gsap.to(t, {
            x: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: e,
              start: "top 94%",
              end: "top 64%",
              scrub: 0.5,
            },
          }));
      });
      const d = document.getElementById("calcOut");
      if (d && !d.__shown) {
        const e = Number(String(d.textContent).replace(/[^0-9]/g, "")) || 0,
          t = { v: 0 };
        ScrollTrigger.create({
          trigger: ".calc",
          start: "top 80%",
          onEnter: (o) => {
            (o.kill(),
              (d.__shown = !0),
              window.__calcTouched ||
                gsap.to(t, {
                  v: e,
                  duration: 1.2,
                  ease: "power2.out",
                  onUpdate: () => {
                    window.__calcTouched ||
                      (d.textContent =
                        "$" + Math.round(t.v).toLocaleString("en-US"));
                  },
                }));
          },
        });
      }
      (r(
        "#craft .vol",
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: "power2.out", stagger: 0.12 },
        "#craft",
        "top 76%",
      ),
        document.getElementById("binder") &&
          (gsap.fromTo(
            "#binder .binder__deck",
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: "#binder",
                start: "top 92%",
                end: "top 58%",
                scrub: 0.5,
              },
            },
          ),
          r(
            document.querySelectorAll(
              "#binder .divider.is-front .tier__list li",
            ),
            { x: -12, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              duration: 0.55,
              ease: "power2.out",
              stagger: 0.06,
            },
            "#binder",
            "top 66%",
          )));
      const u = gsap.utils.toArray(".faq .acc__btn");
      (u.length &&
        (gsap.set(u, { x: -14, opacity: 0 }),
        gsap.to(u, {
          x: 0,
          opacity: 1,
          ease: "none",
          stagger: 0.35,
          scrollTrigger: {
            trigger: ".faq",
            start: "top 86%",
            end: "top 42%",
            scrub: 0.6,
          },
        })),
        gsap.utils.toArray(".shaft").forEach((e) => {
          gsap.fromTo(
            e,
            { opacity: 0, scaleY: 0.24 },
            {
              opacity: 1,
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: e.parentElement,
                start: "top 82%",
                end: "top 26%",
                scrub: 0.7,
              },
            },
          );
        }),
        gsap.fromTo(
          "#closeRange",
          { "--sink": 0 },
          {
            "--sink": 150,
            ease: "none",
            scrollTrigger: {
              trigger: "#close",
              start: "top 30%",
              endTrigger: document.documentElement,
              end: "bottom bottom",
              scrub: 0.9,
            },
          },
        ),
        r(
          "#close .lockup",
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: "power2.out" },
          "#close",
          "top 82%",
        ),
        r(
          "#close .close__acts > a",
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            ease: "power2.out",
            delay: 0.35,
            stagger: 0.08,
          },
          "#close",
          "top 74%",
        ));
    }
    let u = null;
    function p() {
      ((u = gsap.matchMedia()),
        u.add({ desk: "(min-width: 861px)", mob: "(max-width: 860px)" }, () => {
          d();
        }));
    }
    p();
    const h = () => {
      (u && u.revert(), l(), p(), ScrollTrigger.refresh(!0));
    };
    let f = D();
    (addEventListener(
      "resize",
      a(() => {
        if ((W.measure && W.measure(), Math.abs(D() - f) < 2))
          return (l(), void ScrollTrigger.refresh());
        ((f = D()), h());
      }, 220),
    ),
      addEventListener("load", () => ScrollTrigger.refresh()),
      document.fonts && document.fonts.ready && document.fonts.ready.then(h));
  })(),
    window.ScrollTrigger && ScrollTrigger.refresh());
}
