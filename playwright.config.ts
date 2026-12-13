import { defineConfig, devices } from '@playwright/test'

const testPort = Number.parseInt(process.env.REALTIME_3D_ROOM_TEST_PORT ?? '4174', 10)
const testBaseUrl = `http://127.0.0.1:${testPort}`

/** The same site with a Supabase address, for tests/room.spec.ts to answer. */
export const CONNECTED_URL = `http://127.0.0.1:${testPort + 1}`

const serve = (port: number) =>
  `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`

// Set here rather than left out, because Vite reads .env for anything that is
// not already in the environment. Without this a contributor who has followed
// the setup steps runs the suite against their real project, and every test
// that opens the page adds an account and a guestbook row to it.
const UNCONFIGURED = {
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_PUBLISHABLE_KEY: '',
  VITE_SUPABASE_ANON_KEY: '',
}

export default defineConfig({
  testDir: './tests',
  // A headless browser draws the room on the processor, and the tests in
  // room.spec.ts open several at once. More than this and they starve each other.
  workers: 2,
  timeout: 30_000,
  use: {
    baseURL: testBaseUrl,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: serve(testPort),
      url: testBaseUrl,
      reuseExistingServer: false,
      env: UNCONFIGURED,
    },
    {
      command: serve(testPort + 1),
      url: CONNECTED_URL,
      reuseExistingServer: false,
      env: {
        ...UNCONFIGURED,
        VITE_SUPABASE_URL: 'http://supabase.test',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'a-key-for-the-stand-in',
      },
    },
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
