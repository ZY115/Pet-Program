const js = require('@eslint/js')
const globals = require('globals')

const miniprogramGlobals = {
  wx: 'readonly',
  App: 'readonly',
  Page: 'readonly',
  Component: 'readonly',
  Behavior: 'readonly',
  getApp: 'readonly',
  getCurrentPages: 'readonly',
  require: 'readonly',
  module: 'writable',
  exports: 'writable',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly'
}

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'coverage/**',
      'dist/**',
      'admin/vendor/**',
      'admin/data/**',
      'miniprogram/mock-data/**',
      'miniprogram/**/libs/**',
      'miniprogram/config/build-info.js'
    ]
  },
  js.configs.recommended,
  {
    // 小程序代码：限定 ES2018 语法（不用可选链等），保证低版本基础库与增强编译都稳定
    files: ['miniprogram/**/*.js'],
    languageOptions: { ecmaVersion: 2018, sourceType: 'commonjs', globals: miniprogramGlobals },
    rules: { 'no-unused-vars': ['error', { args: 'none' }] }
  },
  {
    files: ['admin/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'script',
      globals: { ...globals.browser, echarts: 'readonly', MOCK_DATA: 'readonly', AdminApp: 'writable' }
    },
    rules: { 'no-unused-vars': ['error', { args: 'none' }] }
  },
  {
    files: ['*.js', 'mock/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.jest }
    }
  },
  // 组件测试跑在 jsdom 里
  { files: ['tests/component/**/*.js'], languageOptions: { globals: { ...globals.browser } } },
  // E2E 里 evaluate / mockWxMethod 的回调在小程序逻辑层执行
  { files: ['tests/e2e/**/*.js', 'scripts/readme-shots.js'], languageOptions: { globals: { getApp: 'readonly', getCurrentPages: 'readonly', wx: 'readonly' } } }
]
