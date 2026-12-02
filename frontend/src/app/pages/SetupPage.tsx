/** Shown when VITE_PRIVY_APP_ID is missing, instead of a broken login. */
export function SetupPage() {
  return (
    <main className="login">
      <div className="login__card">
        <p className="eyebrow">Setup needed</p>
        <h1>Add your Privy App ID</h1>
        <ol className="setup">
          <li>
            Copy <code>frontend/.env.example</code> to <code>frontend/.env.local</code>.
          </li>
          <li>
            Set <code>VITE_PRIVY_APP_ID</code> from dashboard.privy.io (App settings → Basics).
          </li>
          <li>
            In Privy, enable <b>Wallet</b> login with <b>Solana</b> and add <code>http://localhost:5173</code> to the allowed
            origins.
          </li>
          <li>Restart the Vite dev server so it picks up the new env.</li>
        </ol>
      </div>
    </main>
  )
}
