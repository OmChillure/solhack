/**
 * FAQ: simple open/close rows. Questions and answers are the original Umbra
 * template's. Toggling (aria-expanded + inert) comes from the `.acc__btn`
 * handler in lib/umbra/site.ts; styles are the `.acc` rules in umbra.css.
 */
const FAQS: { q: string; a: string }[] = [
  {
    q: "What exactly does the single licence let me do?",
    a: "Put it on one live domain, and that domain can be a client's. Client work on the single licence is fine as long as it stays one site. If you already know you will use it twice, the unlimited licence costs less than buying twice.",
  },
  {
    q: "Is the Figma file included?",
    a: "Yes, in both licences, and it is the file the site was drawn in rather than a redraw made afterwards. Colours and type are Figma variables mapped one to one onto the CSS custom properties, and the components are components, with their states as variants.",
  },
  {
    q: "Will it move to React, Astro or Webflow?",
    a: "The markup is plain HTML with no framework assumptions and the CSS is custom properties, so porting is mechanical rather than interpretive. Working Astro and Next ports are in the download. It is not a Webflow template and it will not import into Webflow cleanly, so do not buy it for that.",
  },
  {
    q: "What happens when you update it?",
    a: "Fixes and new components for this version are free for as long as the version exists, and arrive as a download link by email. If there is ever a version two it will be a paid upgrade at half price, and it will be a genuinely different system rather than this one with the spacing changed.",
  },
  {
    q: "Can I get a refund?",
    a: "Within fourteen days, without explaining yourself, even though you have already downloaded it. The one thing to know is that if you have shipped a client site on it, take the unlimited licence rather than the refund, because a refund cancels the licence that site is running under.",
  },
  {
    q: "What support is there?",
    a: "Email, answered by the person who made it, usually inside a working day. It covers the template — the files, the ports, the Figma. It does not formally cover your build, though in practice that line has never once been the end of a conversation.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="band" aria-labelledby="faq-h">
      <div className="shell">
        <div className="mark">
          <i className="mark__r" aria-hidden="true" />
          <span>Six questions</span>
        </div>
        <div className="grid">
          <div className="sect-head">
            <h2 className="d2" id="faq-h">
              Before you buy.
            </h2>
            <p className="note">
              The six things people ask before they buy. Open one to read the
              answer.
            </p>
          </div>
        </div>
        <div
          className="faq acc"
          style={{ maxWidth: "780px", marginInline: "auto" }}
        >
          {FAQS.map(({ q, a }, i) => (
            <div className="acc__item" key={q}>
              <button
                className="acc__btn"
                type="button"
                id={`faq-q${i}`}
                aria-expanded="false"
                aria-controls={`faq-a${i}`}
              >
                <span>{q}</span>
                <span className="acc__sign" aria-hidden="true" />
              </button>
              <div
                className="acc__wrap"
                id={`faq-a${i}`}
                role="region"
                aria-labelledby={`faq-q${i}`}
              >
                <div className="acc__inner">
                  <p>{a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
