const setupFiles = ['<rootDir>/tests/setup/wx-stub.js']

module.exports = {
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/unit/**/*.test.js'],
      setupFiles
    },
    {
      displayName: 'contract',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/contract/**/*.test.js'],
      setupFiles
    },
    {
      displayName: 'component',
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/tests/component/**/*.test.js'],
      setupFiles
    }
  ],
  collectCoverageFrom: [
    'miniprogram/utils/**/*.js',
    'miniprogram/adapters/**/*.js',
    'miniprogram/services/**/*.js'
  ]
}
