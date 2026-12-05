import { defineConfig, devices } from '@playwright/test';

/**
 * e2e 테스트 — `pnpm test:e2e` (먼저 `pnpm build`)
 * 빌드된 정적 결과(dist/)를 astro preview 로 띄워 검사한다.
 */
const PORT = 4322;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/artifacts',
  fullyParallel: true,
  forbidOnly: CI,
  // CI 에서 2번까지 다시 돌린다. 다시 돌려 통과한 테스트는 "불안정(flaky)" 으로 보고된다
  retries: CI ? 2 : 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // results.json 은 scripts/e2e-summary.ts 가 읽어 요약을 만든다
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 900 },
    locale: 'ko-KR',
    reducedMotion: 'reduce',
    trace: 'off',
    launchOptions: {
      // 브라우저를 따로 설치한 환경에서 쓸 때: PW_CHROMIUM_PATH=/path/to/chrome
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    },
  },
  webServer: {
    command: `pnpm astro preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}/ko/`,
    reuseExistingServer: !CI,
    timeout: 60_000,
  },
});
