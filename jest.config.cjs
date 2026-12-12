module.exports = {
  projects: [
    {
      displayName: 'backend',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/backend/tests/unit/**/*.test.js'],
    },
    {
      displayName: 'frontend',
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/frontend/tests/**/*.test.jsx'],
      setupFilesAfterEnv: ['@testing-library/jest-dom'],
      transform: {
        '^.+\\.[jt]sx?$': ['babel-jest', {
          presets: [
            ['@babel/preset-env', { targets: { node: 'current' } }],
            ['@babel/preset-react', { runtime: 'automatic' }],
          ],
        }],
      },
    },
  ],
  collectCoverageFrom: [
    'backend/src/**/*.js',
    '!backend/src/index.js',
    'frontend/src/App.jsx',
  ],
  coverageDirectory: 'coverage',
};
