import js from '@eslint/js';
import globals from 'globals';

// Only rules that find mistakes: the layout is Prettier's.
export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, WebSocketPair: 'readonly' },
    },
  },
];
