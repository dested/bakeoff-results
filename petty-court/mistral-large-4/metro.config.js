const { getDefaultConfig } = require("@expo/metro-config");

module.exports = (() => {
  const config = getDefaultConfig(__dirname);
  config.resolver.assetExts = [...new Set([...config.resolver.assetExts, "wav", "woff", "woff2"])];
  return config;
})();
