import { createPrivyClient } from '@privy-io/expo'
import { env } from '../env'

/** The one Privy client, shared by the React provider and the API helper. Null until the app id is set. */
export const privy = env.privyAppId ? createPrivyClient({ appId: env.privyAppId, clientId: env.privyClientId }) : null
