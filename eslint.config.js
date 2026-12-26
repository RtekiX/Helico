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
  {
    // Soraori v7 anti-decay guardrails on feature screens & components
    files: ['src/screens/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector: "Property[key.name='fontWeight'][value.value='200']",
          message: 'Soraori v7 locks Sora display weight floor at 300Light for outdoor/Android clarity.',
        },
        {
          selector: "Literal[value=/^#(FF3B30|34C759|007AFF|EF4444)$/i]",
          message: 'Use Soraori photo-derived semantics (soraSemantics.crimson/pine/zenith) instead of raw OS colors.',
        },
      ],
    },
  },
]);
