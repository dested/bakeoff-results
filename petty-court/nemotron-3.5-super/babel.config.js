module.exports = function (api) {
  api.cache(true);
  const path = require('path');
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [path.resolve('./node_modules/expo-router/babel.js')],
      ['react-native-reanimated/plugin'],
    ],
  };
};
