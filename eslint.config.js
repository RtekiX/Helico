// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Standard React Native Animated.Value ref pattern
      'react-hooks/refs': 'off',
      // Resetting modal form state on visibility transitions
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
