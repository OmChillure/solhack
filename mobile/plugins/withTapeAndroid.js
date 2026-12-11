const { withAndroidManifest, withAndroidStyles } = require('expo/config-plugins')

/**
 * Two Android fixes that must survive `expo prebuild --clean`:
 * - let the app see Mobile Wallet Adapter wallets (Seed Vault, Phantom, Solflare…) on Android 11+
 * - stop Seeker's stylus-handwriting tutorial from taking over text fields
 */
module.exports = function withTapeAndroid(config) {
  config = withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest
    m.queries = m.queries ?? []
    if (!JSON.stringify(m.queries).includes('solana-wallet')) {
      m.queries.push({ intent: [{ action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }], data: [{ $: { 'android:scheme': 'solana-wallet' } }] }] })
    }
    return c
  })
  return withAndroidStyles(config, (c) => {
    const r = c.modResults.resources
    r.style = r.style ?? []
    if (!r.style.some((s) => s.$.name === 'TapeEditText')) {
      r.style.push({ $: { name: 'TapeEditText', parent: 'Widget.AppCompat.EditText' }, item: [{ $: { name: 'android:autoHandwritingEnabled' }, _: 'false' }] })
    }
    const theme = r.style.find((s) => s.$.name === 'AppTheme')
    if (theme) {
      theme.item = (theme.item ?? []).filter((i) => i.$.name !== 'editTextStyle')
      theme.item.push({ $: { name: 'editTextStyle' }, _: '@style/TapeEditText' })
    }
    return c
  })
}
