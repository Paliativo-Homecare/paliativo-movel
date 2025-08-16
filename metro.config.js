const { getDefaultConfig } = require('@expo/metro-config');

const defaultConfig = getDefaultConfig(__dirname);
defaultConfig.resolver.sourceExts.push('cjs');


module.exports = {
  ...defaultConfig,
  resolver: {
    ...defaultConfig.resolver,
    blockList: /.*\/node_modules\/.*\/node_modules\/expo\/.*/, // Impede conflitos com links simbólicos no `node_modules`
  },
  transformer: {
    ...defaultConfig.transformer,
    assetPlugins: ['expo-asset/tools/hashAssetFiles'], // Garante que os ativos sejam processados corretamente
  },
};
