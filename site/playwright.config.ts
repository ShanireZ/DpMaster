import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'

// 預設的 headless shell 用 CPU 模擬 WebGL（SwiftShader），立體舞台會占滿所有核心，連 WebKit 開頁都被拖到逾時。
// 本機 Windows 改用完整 Chromium 加顯示卡；CI 沒有顯示卡，維持 CPU 算圖。
const gpuChromium = process.env.CI || process.platform !== 'win32' ? {} : {
  channel: 'chromium',
  launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
}

export default defineConfig({
  testDir: './tests/browser',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'line',
  // 最重的檔案有上百條測試，不拆開就只能在一個 worker 裡排隊。
  fullyParallel: true,
  workers: process.env.CI ? 1 : 4,
  // 上限要容得下忙碌的電腦：CPU 被其他程式占滿、或 CI 用 CPU 算圖時，頁面可能好幾秒才回應一次。
  // 條件一成立就往下走，平常不會變慢（2026-12-27 四輪全量各有一兩條只因等不到回應而失敗）。
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    // 第一次造訪跟隨系統；測試固定從深色開始。
    colorScheme: 'dark',
    // 測試一律連不到外網。有些測試用正式網址開頁，再攔下所有請求；攔截一拆掉，還開著的頁面
    // 就會把統計和告警送到正式站（2026-12-27 收到過 CI 版本發出的告警）。
    // 代理就是預覽伺服器：它不接受 CONNECT，會立刻斷線；指向沒人監聽的埠，Firefox 會等到逾時。
    proxy: { server: baseURL, bypass: '127.0.0.1,localhost' },
    // 保留動作、網路與主控台紀錄；逐步的 DOM 快照和截圖太貴，需要時加 --trace on 重跑單條。
    trace: { mode: 'retain-on-failure', snapshots: false, screenshots: false },
  },
  webServer: {
    command: 'node scripts/preview.mts --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...gpuChromium },
    },
    {
      name: 'firefox-smoke',
      grep: /@cross-browser/,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit-smoke',
      grep: /@cross-browser/,
      // 測試超時包含 fixture。Windows 上的 Playwright WebKit 每起一個子處理程序（網路處理程序、每頁的
      // WebContent 處理程序）實測約 4 秒，空閒也一樣；retain-on-failure 的 trace 快照又讓 WebKit 每步
      // 慢 4–5 倍。本機 4 worker 全量跑時這些開銷再翻倍，30 秒預設值下 11 輪掛 3 輪（2026-10-11）。
      // 本機的 4 秒是火絨造成的：子處理程序呼叫 OpenProcess 時被攔下檢查，連空白頁也一樣（2026-12-25 取樣堆疊確認）。
      // 各段實測最壞值合計約 43 秒，上面的 60 秒就是照這個取的。
      use: { ...devices['Desktop Safari'] },
    },
  ],
})
