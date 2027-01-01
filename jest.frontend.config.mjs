export default {
  displayName: 'frontend',
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/tests/frontend/**/*.test.ts?(x)'],
  transform: {
    '^.+\\.[tj]sx?$': [
      '@swc/jest',
      {
        jsc: {
          parser: {
            syntax: 'typescript',
            tsx: true,
          },
          transform: {
            react: {
              runtime: 'automatic',
            },
          },
        },
        module: {
          type: 'commonjs',
        },
      },
    ],
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  transformIgnorePatterns: [
    '/node_modules/(?!(react-router|@remix-run|cookie-es|three/build|three/examples/jsm/libs)/)',
  ],
  moduleNameMapper: {
    '^three$': '<rootDir>/node_modules/three/build/three.core.js',
    '^three/addons/libs/meshopt_simplifier.module.js$': '<rootDir>/node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^react-router$': '<rootDir>/test/reactRouterMock.cjs',
    '\\.(css|less|scss|sass)$': '<rootDir>/test/styleMock.cjs',
    '\\.(gif|ico|jpg|jpeg|png|svg|webp)$': '<rootDir>/test/fileMock.cjs',
  },
}
