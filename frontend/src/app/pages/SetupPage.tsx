/** Shown when VITE_PRIVY_APP_ID is missing, instead of a broken login. */
export function SetupPage() {
  return (
    <main>
      <div>
        <p className="text-accent-text text-[12px] tracking-[0.12em] uppercase">Setup needed</p>
        <h1>Add your Privy App ID</h1>
        <ol className="grid gap-[10px] pl-5 text-fg-2">
          <li>
            Copy <code className="text-fg">frontend/.env.example</code> to <code className="text-fg">frontend/.env.local</code>.
          </li>
          <li>
            Set <code className="text-fg">VITE_PRIVY_APP_ID</code> from dashboard.privy.io (App settings → Basics).
          </li>
          <li>
            In Privy, enable <b>Wallet</b> login with <b>Solana</b> and add <code className="text-fg">http://localhost:5173</code> to the allowed
            origins.
          </li>
          <li>Restart the Vite dev server so it picks up the new env.</li>
        </ol>
      </div>
    </main>
  )
}
