const { getDefaultConfig } = require('expo/metro-config')
const { withNativeWind } = require('nativewind/metro')

const config = getDefaultConfig(__dirname)

// Route .svg through react-native-svg-transformer so category icons import as components
// (see lib/categories/icons.ts) instead of as image assets. The default resolver treats .svg
// as an asset, so it has to move from assetExts to sourceExts for the transformer to see it.
config.transformer.babelTransformerPath = require.resolve('react-native-svg-transformer/expo')
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== 'svg')
config.resolver.sourceExts = [...config.resolver.sourceExts, 'svg']

// Demo mode (docs/demo-mode.md) moves the app's clock, which has to happen before any app module
// reads today's date as it loads. Only `npm run demo` sets this.
if (process.env.EXPO_PUBLIC_DEMO === '1') {
  const runFirst = config.serializer.getModulesRunBeforeMainModule
  config.serializer.getModulesRunBeforeMainModule = (entry) => [
    ...(runFirst?.(entry) ?? []),
    require.resolve('./lib/demo/installClock.ts'),
  ]
}

module.exports = withNativeWind(config, { input: './global.css' })
