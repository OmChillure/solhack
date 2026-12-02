import { APP_URL } from "../../config/links";

export default function Close() {
  return (
    <section id="close" aria-labelledby="close-h">
      <i className="shaft" id="closeShaft" aria-hidden="true" />
      <div className="close__range range" id="closeRange" aria-hidden="true" />
      <div className="shell">
        <div className="grid">
          <div className="c1-6 close__copy">
            <p className="lockup">
              <svg className="glyph" aria-hidden="true" focusable="false">
                <use href="#mark-sym" />
              </svg>
              <span>Umbra</span>
            </p>
            <h2 className="d2" id="close-h">
              One book, nine pages, and next week back.
            </h2>
            <div className="close__acts">
              <a className="chrome-cta" href={APP_URL} data-chrome="">
                <canvas className="chrome-cta__metal" aria-hidden="true" />
                <span className="chrome-cta__face">
                  <svg className="glyph" aria-hidden="true" focusable="false">
                    <use href="#mark-sym" />
                  </svg>
                  <span>Launch app</span>
                </span>{" "}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
