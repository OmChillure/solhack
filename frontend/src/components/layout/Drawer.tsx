/** Mobile menu drawer. */
import { APP_URL } from "../../config/links";

export default function Drawer() {
  return (
    <div
      className="drawer"
      id="drawer"
      aria-label="Menu"
      role="dialog"
      aria-modal="true"
      aria-hidden="true"
    >
      <nav aria-label="Menu">
        <a href="#how">How it works</a>
        <a href="#use-cases">Funds</a>
        <a href="#stocks">Stocks</a>
        <a href="#wallets">Wallets</a>
        <a href="#faq">FAQ</a>
      </nav>
      <div className="drawer__foot">
        <a className="btn btn--solid" href={APP_URL}>
          Launch app
        </a>
      </div>
    </div>
  );
}
