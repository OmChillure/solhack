const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Metro picks Privy's `jose` dependency's Node build (it needs zlib); use its browser build instead.
config.resolver.resolveRequest = (context, name, platform) =>
  name === 'jose' || name.startsWith('jose/') ? context.resolveRequest({ ...context, unstable_conditionNames: ['browser'] }, name, platform) : context.resolveRequest(context, name, platform)

module.exports = config
