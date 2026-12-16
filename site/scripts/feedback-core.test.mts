import assert from 'node:assert/strict'
import test from 'node:test'
import * as feedback from '../worker/feedback-core.js'

/** 回饋處理器交給 `log` / `errorLog` 的紀錄：首條是回執，之後是投遞結果。 */
type FeedbackLog = {
  event: string
  requestId: string
  feedback?: Record<string, string>
  webhook?: { status: string; code?: number }
}

/** relay 與 webhook 投遞傳給注入 fetch 的 init：headers 是普通物件，body 是字串。 */
type ForwardInit = { method: string; headers: Record<string, string>; body: string }

type FeedbackRuntime = {
  now?: () => number
  sourceKey?: () => string
  log?: (entry: FeedbackLog) => void
  errorLog?: (entry: FeedbackLog) => void
  randomUUID?: () => string
  limiter?: ReturnType<typeof feedback.createFeedbackLimiter>
  fetch?: (url: string, init: ForwardInit) => Promise<Response>
}

/** `request.cf` 由 Cloudflare 邊緣填充；lib DOM 的 Request 沒有這個欄位。 */
type EdgeRequest = Request & {
  cf?: { country?: string; region?: string; city?: string; timezone?: string }
}

const VALID = {
  kind: '内容错漏',
  page: 'A 背包 DP · 01 背包',
  path: '/part/a/01',
  description: '这里的状态转移公式需要复核',
  contact: '',
  url: 'https://dp.round1.cc/part/a/01',
  viewport: '1280×720',
  screen: '2560×1440 @ 2x',
  ua: 'test-agent',
  browser: 'Google Chrome 140.0.0.0',
  device: 'Windows 15.0 / x86 64 位 / 桌面设备',
  locale: 'zh-CN',
  timezone: 'Asia/Shanghai',
  ts: '2026-07-10T10:00:00.000Z',
}

function request(
  body: string | Record<string, string> = VALID,
  headers: Record<string, string> = {},
  url = 'https://dp.round1.cc/api/feedback',
) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://dp.round1.cc',
      'CF-Connecting-IP': '203.0.113.42',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function runtime(overrides: FeedbackRuntime = {}) {
  const logs: FeedbackLog[] = []
  return {
    logs,
    value: {
      now: () => 1_000_000,
      sourceKey: () => 'source-a',
      log: (entry: FeedbackLog) => logs.push(entry),
      randomUUID: () => 'feedback-test-id',
      limiter: typeof feedback.createFeedbackLimiter === 'function'
        ? feedback.createFeedbackLimiter({ limit: 10, windowMs: 1_800_000 })
        : undefined,
      ...overrides,
    },
  }
}

test('exports a portable feedback limiter', () => {
  assert.equal(typeof feedback.createFeedbackLimiter, 'function')
})

test('rejects a non-JSON content type', async () => {
  const { value } = runtime()
  const response = await feedback.handleFeedback(request(VALID, { 'Content-Type': 'text/plain' }), {}, value)
  assert.equal(response.status, 415)
  assert.equal((await response.json()).error, 'unsupported_media_type')
})

test('rejects malformed JSON with a stable response', async () => {
  const { value } = runtime()
  const response = await feedback.handleFeedback(request('{oops'), {}, value)
  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: 'bad_json',
    message: '反馈内容不是有效的 JSON',
  })
})

test('rejects cross-origin browser requests', async () => {
  const { value } = runtime()
  const response = await feedback.handleFeedback(request(VALID, { Origin: 'https://evil.example' }), {}, value)
  assert.equal(response.status, 403)
  assert.equal((await response.json()).error, 'forbidden_origin')
})

test('denies every cross-site origin: the site is single-origin', async () => {
  const { value } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(VALID, { Origin: 'https://evil.example' }),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )

  assert.equal(response.status, 403)
  assert.equal((await response.json()).error, 'forbidden_origin')
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
})

test('validates kind and field lengths', async () => {
  const { value } = runtime()
  const invalidKind = await feedback.handleFeedback(request({ ...VALID, kind: '随便看看' }), {}, value)
  assert.equal(invalidKind.status, 422)
  assert.equal((await invalidKind.json()).error, 'invalid_kind')

  const tooLong = await feedback.handleFeedback(
    request({ ...VALID, description: 'x'.repeat(2001) }),
    {},
    value,
  )
  assert.equal(tooLong.status, 422)
  assert.equal((await tooLong.json()).error, 'description_too_long')

  for (const oldKind of ['内容有误', '功能问题', '建议', '其他']) {
    const removedKind = await feedback.handleFeedback(request({ ...VALID, kind: oldKind }), {}, value)
    assert.equal(removedKind.status, 422)
    assert.equal((await removedKind.json()).error, 'invalid_kind')
  }
})

test('fails visibly when the delivery webhook is not configured', async () => {
  const { value, logs } = runtime()
  const response = await feedback.handleFeedback(request(), {}, value)
  assert.equal(response.status, 503)
  assert.equal((await response.json()).error, 'delivery_unavailable')
  assert.equal(logs.length, 1)
  assert.equal(logs[0].requestId, 'feedback-test-id')
  assert.ok(logs[0].webhook)
  assert.equal(logs[0].webhook.status, 'not_configured')
})

test('only returns success after the webhook confirms delivery', async () => {
  const { value } = runtime({ fetch: async () => new Response('{}', { status: 200 }) })
  const response = await feedback.handleFeedback(
    request(),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_WEBHOOK_KIND: 'wecom' },
    value,
  )
  assert.deepEqual(await response.json(), {
    ok: true,
    status: 'delivered',
    forwarded: true,
    requestId: 'feedback-test-id',
  })
})

test('forwards the new schema with automatic diagnostics and server-derived IP', async () => {
  let forwardedBody: { text: { content: string } } | undefined
  const { value, logs } = runtime({
    fetch: async (_url, init) => {
      forwardedBody = JSON.parse(init.body)
      return new Response('{}', { status: 200 })
    },
  })
  const response = await feedback.handleFeedback(
    request({ ...VALID, steps: '客户端遗留字段不应继续转发', ip: '198.51.100.8' }),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_WEBHOOK_KIND: 'wecom' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, '203.0.113.42')
  assert.equal(logs[0].feedback.steps, undefined)
  assert.ok(forwardedBody)
  const text = forwardedBody.text.content
  assert.match(text, /DP大师 · 问题反馈/)
  assert.match(text, /类型：内容错漏/)
  assert.match(text, /网址：https:\/\/dp\.round1\.cc\/part\/a\/01/)
  assert.match(text, /浏览器：Google Chrome 140\.0\.0\.0/)
  assert.match(text, /设备：Windows 15\.0/)
  assert.match(text, /视口：1280×720；屏幕：2560×1440 @ 2x/)
  assert.match(text, /IP：203\.0\.113\.42/)
  assert.doesNotMatch(text, /复现|客户端遗留字段/)
  assert.doesNotMatch(text, /198\.51\.100\.8/)
})

test('the IP line is annotated with the Cloudflare-derived region', async () => {
  let forwarded: string | undefined
  const { value } = runtime({
    fetch: async (_url, init) => {
      forwarded = JSON.parse(init.body).text.content
      return new Response('{}', { status: 200 })
    },
  })
  const req: EdgeRequest = request()
  // request.cf 由 Cloudflare 邊緣填充，用戶端偽造不了。
  req.cf = { country: 'BR', region: 'Sao Paulo', city: 'Sao Paulo', timezone: 'America/Sao_Paulo' }

  const response = await feedback.handleFeedback(
    req,
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )
  assert.equal(response.status, 200)
  assert.ok(forwarded)
  // 國家碼轉中文；region 與 city 重複時只保留一份。
  assert.match(forwarded, /IP：203\.0\.113\.42（巴西 · Sao Paulo）/)
})

test('region and city are both kept when they differ', async () => {
  let forwarded: string | undefined
  const { value } = runtime({
    fetch: async (_url, init) => {
      forwarded = JSON.parse(init.body).text.content
      return new Response('{}', { status: 200 })
    },
  })
  const req: EdgeRequest = request()
  req.cf = { country: 'US', region: 'Texas', city: 'Austin' }
  await feedback.handleFeedback(req, { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' }, value)
  assert.ok(forwarded)
  assert.match(forwarded, /IP：203\.0\.113\.42（美国 · Texas · Austin）/)
})

test('no request.cf means the IP line carries no empty parentheses', async () => {
  let forwarded: string | undefined
  const { value } = runtime({
    fetch: async (_url, init) => {
      forwarded = JSON.parse(init.body).text.content
      return new Response('{}', { status: 200 })
    },
  })
  await feedback.handleFeedback(
    request(),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )
  assert.ok(forwarded)
  assert.match(forwarded, /IP：203\.0\.113\.42\n/)
  assert.doesNotMatch(forwarded, /IP：[^\n]*（）/)
})

test('★ a relayed submission drops the region: request.cf describes the relay host', async () => {
  let forwarded: string | undefined
  const { value } = runtime({
    fetch: async (_url, init) => {
      forwarded = JSON.parse(init.body).text.content
      return new Response('{}', { status: 200 })
    },
  })
  const req: EdgeRequest = request(VALID, {
    'X-Dp-Relay-Secret': 'relay-secret-123',
    'X-Dp-Client-Ip': '198.51.100.9',
  })
  // 這個 cf 描述的是 relay 主機所在地，不是訪客的 —— 標上去就是錯的。
  req.cf = { country: 'SG', region: 'Singapore', city: 'Singapore' }

  await feedback.handleFeedback(
    req,
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )
  assert.ok(forwarded)
  assert.match(forwarded, /IP：198\.51\.100\.9/)
  assert.doesNotMatch(forwarded, /新加坡|Singapore/)
})

test('a submission without opt-in diagnostics carries no empty label rows', async () => {
  let forwarded: string | undefined
  const { value: capturing } = runtime({
    fetch: async (_url, init) => {
      // ★ 釘釘/企微的 body 形狀是 {msgtype, text:{content}} —— .text 是物件不是字串。
      forwarded = JSON.parse(init.body).text.content
      return new Response('{}', { status: 200 })
    },
  })

  // 診斷資訊（瀏覽器 / 設備 / 視口 / 區域 / UA）預設不勾選，請求裡根本沒有這些欄位。
  const minimal = {
    kind: '其他建议',
    page: '首页',
    path: '/',
    description: '这一条不带任何诊断信息',
    ts: '2026-08-22T10:00:00.000Z',
  }
  const response = await feedback.handleFeedback(
    request(minimal),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    capturing,
  )
  assert.equal(response.status, 200)
  assert.ok(forwarded)

  // ★ 預設項必須整行省略，而不是留下「瀏覽器：」這種空標籤。
  for (const label of ['浏览器', '设备', '视口', '区域', 'UA', '联系', '网址']) {
    assert.doesNotMatch(forwarded, new RegExp(`${label}：`), label)
  }
  // 恆有的欄位仍要在。
  assert.match(forwarded, /编号：/)
  assert.match(forwarded, /类型：其他建议/)
  assert.match(forwarded, /描述：这一条不带任何诊断信息/)
  assert.match(forwarded, /IP：203\.0\.113\.42/)
  assert.match(forwarded, /时间：/)
  // 不留空行。
  assert.doesNotMatch(forwarded, /\n\s*\n/)
})

test('derives IP from CF-Connecting-IP, ignoring forgeable headers and body fields', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  // Cloudflare 保證注入並覆蓋 cf-connecting-ip。用戶端偽造的 x-real-ip /
  // x-forwarded-for 和請求體裡的 ip 都不得影響展示 IP 與限流鍵。
  const response = await feedback.handleFeedback(
    request(
      { ...VALID, ip: '198.51.100.8' },
      {
        'CF-Connecting-IP': '203.0.113.99',
        'X-Real-Ip': '6.6.6.6',
        'X-Forwarded-For': '6.6.6.6',
      },
    ),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, '203.0.113.99')
  assert.notEqual(logs[0].feedback.ip, 'anonymous')
})

test('falls back to anonymous when no platform IP header is present', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(VALID, { 'CF-Connecting-IP': '', 'X-Real-Ip': '', 'X-Forwarded-For': '' }),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )
  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, 'anonymous')
})

test('rate-limits submitters by the platform IP, not a shared anonymous bucket', async () => {
  const limiter = feedback.createFeedbackLimiter({ limit: 1, windowMs: 1_800_000 })
  // 不注入 sourceKey：生產路徑的限流鍵就是推匯出的 IP。
  const { value } = runtime({ limiter, sourceKey: undefined })
  const fromIp = (clientIp: string) => request(VALID, { 'CF-Connecting-IP': clientIp })

  // 無 webhook 設定時，限流通過後才會走到 503 delivery_unavailable。
  const first = await feedback.handleFeedback(fromIp('203.0.113.1'), {}, value)
  assert.equal(first.status, 503)

  // 同一 IP 的第二次提交命中限流（429），而不是共享 anonymous 桶。
  const second = await feedback.handleFeedback(fromIp('203.0.113.1'), {}, value)
  assert.equal(second.status, 429)

  // 不同 IP 擁有獨立限流桶，不受影響。
  const other = await feedback.handleFeedback(fromIp('203.0.113.2'), {}, value)
  assert.equal(other.status, 503)
})

test('returns a retryable failure when the webhook returns non-2xx', async () => {
  const { value, logs } = runtime({ fetch: async () => new Response('failed', { status: 503 }) })
  const response = await feedback.handleFeedback(
    request(),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )
  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'delivery_failed')
  const last = logs.at(-1)
  assert.ok(last?.webhook)
  assert.equal(last.webhook.status, 'http_error')
  assert.equal(last.webhook.code, 503)
})

test('accepts a trusted relay request and uses the forwarded client IP', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  // relay 主機側收到上游 Worker 的可信轉發：金鑰匹配時必須用轉發頭裡的
  // 原始用戶端 IP 作為展示 IP 與限流鍵，而不是平台看到的上游出口 IP。
  const response = await feedback.handleFeedback(
    request(
      VALID,
      {
        'CF-Connecting-IP': '',
        'X-Dp-Relay-Secret': 'relay-secret-123',
        'X-Dp-Client-Ip': '203.0.113.77',
      },
    ),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'relay-secret-123' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, '203.0.113.77')
})

test('ignores relay headers when the shared secret does not match', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(
      VALID,
      { 'X-Dp-Relay-Secret': 'wrong-secret', 'X-Dp-Client-Ip': '203.0.113.77' },
    ),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'right-secret' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, '203.0.113.42')
})

test('relays feedback to FEEDBACK_RELAY_URL with secret and client IP', async () => {
  let relayRequest: { url: string; init: ForwardInit } | undefined
  const { value, logs } = runtime({
    fetch: async (url, init) => {
      relayRequest = { url, init }
      return new Response(
        JSON.stringify({ ok: true, status: 'delivered', requestId: 'relayed-id' }),
        { status: 200 },
      )
    },
  })
  const response = await feedback.handleFeedback(
    request(VALID),
    {
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )

  assert.equal(response.status, 200)
  assert.equal((await response.json()).requestId, 'relayed-id')
  assert.ok(relayRequest)
  assert.equal(relayRequest.url, 'https://relay.example.test/api/feedback')
  assert.equal(relayRequest.init.headers['x-dp-relay-secret'], 'relay-secret-123')
  assert.equal(relayRequest.init.headers['x-dp-client-ip'], '203.0.113.42')
  assert.equal(relayRequest.init.body, JSON.stringify(VALID))
  assert.ok(logs[0].webhook)
  assert.equal(logs[0].webhook.status, 'relay_pending')
  assert.ok(logs.some((entry) => entry.event === 'feedback_relay'))
})

test('propagates 429 from the relay as rate_limited', async () => {
  const { value } = runtime({
    fetch: async () =>
      new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), { status: 429 }),
  })
  const response = await feedback.handleFeedback(
    request(VALID),
    {
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )

  assert.equal(response.status, 429)
  assert.equal((await response.json()).error, 'rate_limited')
})

test('fails visibly when the relay cannot be reached', async () => {
  const { value } = runtime({
    fetch: async () => {
      throw new Error('relay unreachable')
    },
  })
  const response = await feedback.handleFeedback(
    request(VALID),
    {
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )

  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'delivery_failed')
})

test('falls back to platform IP when a trusted relay omits the client IP', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(
      VALID,
      { 'X-Dp-Relay-Secret': 'relay-secret-123' },
    ),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'relay-secret-123' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  assert.equal(logs[0].feedback.ip, '203.0.113.42')
})

test('rejects a non-literal client IP from a trusted relay', async () => {
  const { value, logs } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(
      VALID,
      { 'X-Dp-Relay-Secret': 'relay-secret-123', 'X-Dp-Client-Ip': '203.0.113.77, evil' },
    ),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'relay-secret-123' },
    value,
  )

  assert.equal(response.status, 200)
  assert.ok(logs[0].feedback)
  // 轉發頭不是合法 IP 字面值，整條丟棄並退回平台 IP。
  assert.equal(logs[0].feedback.ip, '203.0.113.42')
})

test('never forwards a trusted relay request again, even when relay is misconfigured', async () => {
  let forwardedUrl
  const { value } = runtime({
    fetch: async (url) => {
      forwardedUrl = url
      return new Response('{}', { status: 200 })
    },
  })
  // 模擬 .cn 被誤配了 FEEDBACK_RELAY_URL：已命中可信轉發的請求必須走 webhook 直達，
  // 而不是再次被轉發出去（防止轉發循環）。
  const response = await feedback.handleFeedback(
    request(
      VALID,
      { 'X-Dp-Relay-Secret': 'relay-secret-123', 'X-Dp-Client-Ip': '203.0.113.77' },
    ),
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )

  assert.equal(response.status, 200)
  assert.equal(forwardedUrl, 'https://hooks.example.test')
})

test('returns 502 and relays the failure alert through the relay channel', async () => {
  const fetches: Array<{ url: string; init: ForwardInit }> = []
  let relayCalls = 0
  const { value, logs } = runtime({
    errorLog: (entry) => logs.push(entry),
    fetch: async (url, init) => {
      fetches.push({ url, init })
      if (url === 'https://relay.example.test/api/feedback') {
        relayCalls++
        // 第一次呼叫是回饋 relay（失敗），第二次是告警 relay（成功）。
        return relayCalls === 1
          ? new Response(JSON.stringify({ ok: false, error: 'delivery_failed' }), { status: 502 })
          : new Response(JSON.stringify({ ok: true, status: 'alerted' }), { status: 200 })
      }
      return new Response('{}', { status: 200 })
    },
  })
  const response = await feedback.handleFeedback(
    request(VALID),
    {
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
      ALERT_WEBHOOK_URL: 'https://alert.example.test',
    },
    value,
  )

  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'delivery_failed')
  assert.ok(logs.some((entry) => entry.event === 'feedback_delivery_failed'))
  const alertCall = fetches.find(({ init }) => init.headers['x-dp-relay-kind'] === 'alert')
  assert.ok(alertCall)
  assert.equal(alertCall.url, 'https://relay.example.test/api/feedback')
  assert.equal(alertCall.init.headers['x-dp-relay-secret'], 'relay-secret-123')
  assert.match(JSON.parse(alertCall.init.body).text, /反馈通道异常/)
})

test('does not call the direct webhook when relay is configured', async () => {
  const fetches: string[] = []
  const { value } = runtime({
    fetch: async (url) => {
      fetches.push(url)
      return new Response(JSON.stringify({ ok: true, status: 'delivered', requestId: 'relayed-id' }), { status: 200 })
    },
  })
  const response = await feedback.handleFeedback(
    request(VALID),
    {
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
    },
    value,
  )

  assert.equal(response.status, 200)
  assert.deepEqual(fetches, ['https://relay.example.test/api/feedback'])
})

test('a forged relay IP cannot shift the limiter bucket without the secret', async () => {
  const limiter = feedback.createFeedbackLimiter({ limit: 1, windowMs: 1_800_000 })
  const { value } = runtime({
    limiter,
    sourceKey: undefined,
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const forged = (clientIp: string) =>
    request(
      VALID,
      { 'X-Dp-Relay-Secret': 'wrong-secret', 'X-Dp-Client-Ip': clientIp },
    )

  const first = await feedback.handleFeedback(
    forged('203.0.113.77'),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'right-secret' },
    value,
  )
  assert.equal(first.status, 200)

  // 換一個偽造 IP 再提交：限流鍵必須仍是平台 IP（203.0.113.42），而不是偽造值。
  const second = await feedback.handleFeedback(
    forged('203.0.113.78'),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test', FEEDBACK_RELAY_SECRET: 'right-secret' },
    value,
  )
  assert.equal(second.status, 429)
})

test('forwards a trusted alert relay to the local ALERT_WEBHOOK_URL', async () => {
  let alerted: { url: string; init: ForwardInit } | undefined
  const { value, logs } = runtime({
    fetch: async (url, init) => {
      alerted = { url, init }
      return new Response('{}', { status: 200 })
    },
  })
  // .cn 收到 .cc 的告警 relay：金鑰匹配 + kind=alert + body{text} → 轉發到本機告警機器人。
  const response = await feedback.handleFeedback(
    request(
      { text: 'DP大师反馈通道异常\n编号：abc' },
      { 'X-Dp-Relay-Secret': 'relay-secret-123', 'X-Dp-Relay-Kind': 'alert' },
    ),
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
      ALERT_WEBHOOK_URL: 'https://alert.example.test',
    },
    value,
  )

  assert.equal(response.status, 200)
  assert.equal((await response.json()).status, 'alerted')
  assert.ok(alerted)
  assert.equal(alerted.url, 'https://alert.example.test')
  assert.match(JSON.parse(alerted.init.body).text.content, /反馈通道异常/)
  assert.ok(logs.some((entry) => entry.event === 'alert_relay_received'))
})

test('rejects an alert relay when no alert channel is configured', async () => {
  const { value } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(
      { text: 'DP大师前端告警' },
      { 'X-Dp-Relay-Secret': 'relay-secret-123', 'X-Dp-Relay-Kind': 'alert' },
    ),
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
    },
    value,
  )

  assert.equal(response.status, 503)
  assert.equal((await response.json()).error, 'delivery_unavailable')
})

test('falls through to feedback validation when the alert relay secret is wrong', async () => {
  const { value } = runtime({
    fetch: async () => new Response('{}', { status: 200 }),
  })
  const response = await feedback.handleFeedback(
    request(
      { text: 'DP大师前端告警' },
      { 'X-Dp-Relay-Secret': 'wrong-secret', 'X-Dp-Relay-Kind': 'alert' },
    ),
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_SECRET: 'right-secret',
      ALERT_WEBHOOK_URL: 'https://alert.example.test',
    },
    value,
  )

  // 告警 body 不是回饋格式，金鑰又不匹配：必須走正常回饋檢核並拒絕。
  assert.equal(response.status, 422)
  assert.equal((await response.json()).error, 'invalid_kind')
})

test('never forwards an alert relay again, even when relay is misconfigured', async () => {
  const fetches: Array<{ url: string; init: ForwardInit }> = []
  const { value } = runtime({
    fetch: async (url, init) => {
      fetches.push({ url, init })
      return new Response('{}', { status: 200 })
    },
  })
  // .cn 被誤配 FEEDBACK_RELAY_URL 時，告警 relay 必須直接送本機告警機器人，絕不二次轉發。
  const response = await feedback.handleFeedback(
    request(
      { text: 'DP大师前端告警' },
      { 'X-Dp-Relay-Secret': 'relay-secret-123', 'X-Dp-Relay-Kind': 'alert' },
    ),
    {
      FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test',
      FEEDBACK_RELAY_URL: 'https://relay.example.test/api/feedback',
      FEEDBACK_RELAY_SECRET: 'relay-secret-123',
      ALERT_WEBHOOK_URL: 'https://alert.example.test',
    },
    value,
  )

  assert.equal(response.status, 200)
  assert.equal((await response.json()).status, 'alerted')
  assert.deepEqual(fetches.map(({ url }) => url), ['https://alert.example.test'])
})

test('limits one source to ten requests in a rolling thirty-minute window', () => {
  assert.equal(typeof feedback.createFeedbackLimiter, 'function')
  const limiter = feedback.createFeedbackLimiter({ limit: 10, windowMs: 1_800_000 })
  for (let index = 0; index < 10; index++) {
    assert.equal(limiter.take('source-a', 1_000_000 + index).allowed, true)
  }
  const blocked = limiter.take('source-a', 1_000_100)
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.retryAfter >= 1)
  assert.equal(limiter.take('source-b', 1_000_100).allowed, true)
  assert.equal(limiter.take('source-a', 2_800_010).allowed, true)
})

test('returns 429 and Retry-After for request eleven', async () => {
  assert.equal(typeof feedback.createFeedbackLimiter, 'function')
  const limiter = feedback.createFeedbackLimiter({ limit: 10, windowMs: 1_800_000 })
  const { value } = runtime({
    limiter,
    fetch: async () => new Response('{}', { status: 200 }),
  })
  for (let index = 0; index < 10; index++) {
    const accepted = await feedback.handleFeedback(
      request(),
      { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
      value,
    )
    assert.equal(accepted.status, 200)
  }
  const blocked = await feedback.handleFeedback(
    request(),
    { FEEDBACK_WEBHOOK_URL: 'https://hooks.example.test' },
    value,
  )
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('Retry-After')) >= 1)
  assert.equal((await blocked.json()).error, 'rate_limited')
})
