'use strict';
// Run with both Prism and the static server running; browser tests are dev-only.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = 'http://127.0.0.1:8000';
const api = 'http://localhost:4010';
async function run() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--no-sandbox']
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const visible = async (selector) => page.locator(selector).waitFor({ state: 'visible' });
  const hidden = async (selector) => page.locator(selector).waitFor({ state: 'hidden' });
  const clickRequest = async (selector, method, path, status, body, auth = true) => {
    const pending = page.waitForResponse(
      (r) => r.url() === api + path && r.request().method() === method
    );
    await page.click(selector);
    const response = await pending;
    assert.equal(response.status(), status);
    if (body) assert.deepEqual(response.request().postDataJSON(), body);
    assert.equal(
      response.request().headers().authorization,
      auth ? 'Bearer mock-token-not-a-real-jwt' : undefined
    );
    console.log(method, path, status);
    return response.json();
  };
  const credentials = { username: 'demo_user', password: 'example-password' };
  const fillLogin = async () => {
    await page.fill('#login-username', credentials.username);
    await page.fill('#login-password', credentials.password);
  };
  const login = async () => {
    await fillLogin();
    await clickRequest(
      '#login-form button[type=submit]',
      'POST',
      '/login',
      200,
      credentials,
      false
    );
    await visible('#urls-tbody tr');
    await hidden('#urls-loading');
  };
  try {
    await page.goto(base);
    await visible('#login-form');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({ path: process.env.SCREENSHOT_DIR + '/login.png' });
    await page.locator('#auth-view [data-theme-toggle]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.reload();
    await visible('#login-form');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.locator('#auth-view [data-theme-toggle]').click();
    await page.click('#login-form button[type=submit]');
    await visible('#login-error');
    await page.click('#tab-register');
    await page.fill('#register-username', credentials.username);
    await page.fill('#register-password', credentials.password);
    await page.fill('#register-password2', credentials.password);
    await clickRequest(
      '#register-form button[type=submit]',
      'POST',
      '/users',
      201,
      credentials,
      false
    );
    await visible('#login-success');
    await page.click('#tab-register');
    await page.fill('#register-username', credentials.username);
    await page.fill('#register-password', credentials.password);
    await page.fill('#register-password2', credentials.password);
    await page.route(api + '/users', (r) =>
      r.continue({ headers: { ...r.request().headers(), prefer: 'code=409' } })
    );
    await clickRequest(
      '#register-form button[type=submit]',
      'POST',
      '/users',
      409,
      credentials,
      false
    );
    await visible('#register-error');
    await page.unroute(api + '/users');
    await page.click('#tab-login');
    await fillLogin();
    await page.route(api + '/login', (r) =>
      r.continue({ headers: { ...r.request().headers(), prefer: 'code=401' } })
    );
    await clickRequest(
      '#login-form button[type=submit]',
      'POST',
      '/login',
      401,
      credentials,
      false
    );
    await visible('#login-error');
    assert.equal(await page.evaluate(() => localStorage.getItem('hm_token')), null);
    await page.unroute(api + '/login');
    await login();
    assert.match(await page.locator('#urls-tbody').innerText(), /example\.com/);
    assert.equal(await page.locator('#kpi-total').innerText(), '۱');
    assert.equal(await page.locator('#kpi-up').innerText(), '۰');
    assert.equal(await page.locator('#kpi-down').innerText(), '۱');
    assert.equal(await page.locator('#kpi-pending').innerText(), '۰');
    assert.equal(await page.locator('#distribution-down').evaluate((e) => e.style.width), '100%');
    await page.locator('.nav-link[href="#monitors"]').click();
    assert.equal(
      await page.locator('.nav-link[href="#monitors"]').getAttribute('aria-current'),
      'location'
    );
    await page.locator('.nav-link[href="#overview"]').click();
    await clickRequest('#refresh-btn', 'GET', '/urls', 200);
    await hidden('#urls-loading');
    await page.fill('#add-url', 'ftp://example.com');
    await page.click('#add-url-btn');
    await visible('#add-url-message');
    await page.fill('#add-url', 'https://example.com');
    await page.route(api + '/urls', (r) =>
      r.request().method() === 'POST'
        ? r.continue({ headers: { ...r.request().headers(), prefer: 'code=409' } })
        : r.continue()
    );
    await clickRequest('#add-url-btn', 'POST', '/urls', 409, {
      url: 'https://example.com',
      interval_seconds: 30,
      failure_threshold: 3
    });
    await visible('#add-url-message');
    await page.unroute(api + '/urls');
    await clickRequest('#add-url-btn', 'POST', '/urls', 201, {
      url: 'https://example.com',
      interval_seconds: 30,
      failure_threshold: 3
    });
    await visible('#result-panel');
    await hidden('#urls-loading');
    await visible('#urls-tbody tr');
    await page.locator('#urls-tbody tr button').first().click();
    await page.fill('#edit-interval', '60');
    await clickRequest('#edit-save', 'PATCH', '/urls/1', 200, { interval_seconds: 60 });
    await hidden('#edit-modal');
    await hidden('#urls-loading');
    await page.fill('#report-date', '2026-12-05');
    const stats = await clickRequest(
      '#stats-btn',
      'GET',
      '/urls/1/statistics?date=2026-12-05',
      200
    );
    await visible('#stats-result');
    assert.equal(await page.locator('#bar-ok').evaluate((e) => e.style.width), '96%');
    assert.equal(stats.total_checks, 100);
    assert.equal(await page.locator('#success-rate').innerText(), '۹۶٪');
    assert.equal(
      await page.locator('#success-ring').evaluate((e) => e.style.getPropertyValue('--success')),
      '96%'
    );
    await clickRequest('#alerts-btn', 'GET', '/urls/1/alerts', 200);
    await visible('#alerts-list li');
    if (process.env.SCREENSHOT_DIR) {
      await page.locator('#overview').scrollIntoViewIfNeeded();
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + '/desktop.png',
        fullPage: true,
        animations: 'disabled'
      });
    }
    await page.locator('#dashboard-view [data-theme-toggle]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + '/light.png',
        fullPage: true,
        animations: 'disabled'
      });
    await page.locator('#dashboard-view [data-theme-toggle]').click();
    // A real request still goes to Prism; use its Prefer header to select a documented error.
    await page.route(api + '/urls/1/alerts', (r) =>
      r.continue({ headers: { ...r.request().headers(), prefer: 'code=404' } })
    );
    await clickRequest('#alerts-btn', 'GET', '/urls/1/alerts', 404);
    await visible('#alerts-error');
    await page.unroute(api + '/urls/1/alerts');
    // Simulated empty data branches (the static YAML has non-empty examples).
    await page.route(api + '/urls/1/alerts', (r) => r.fulfill({ json: [] }));
    await page.click('#alerts-btn');
    await visible('#alerts-empty');
    await page.unroute(api + '/urls/1/alerts');
    await page.route(api + '/urls/1/statistics?*', (r) =>
      r.fulfill({
        json: {
          url_id: 1,
          date: '2026-12-05',
          total_checks: 0,
          successful_checks: 0,
          failed_checks: 0
        }
      })
    );
    await page.click('#stats-btn');
    await visible('#stats-empty');
    await page.unroute(api + '/urls/1/statistics?*');
    // Exercise a different selected day: mock returns its fixed example date.
    await page.fill('#report-date', '2026-12-06');
    await clickRequest('#stats-btn', 'GET', '/urls/1/statistics?date=2026-12-06', 200);
    await visible('#stats-result');
    assert.match(await page.locator('#stats-caption').innerText(), /2026-12-05/);
    for (const width of [768, 320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'viewport overflows: ' + width
      );
    }
    await page.locator('#urls-tbody tr button').first().click();
    await visible('#edit-modal');
    await page.locator('#edit-modal [data-close]').click();
    await hidden('#edit-modal');
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + '/mobile.png',
        fullPage: true,
        animations: 'disabled'
      });
    // Contract-defined empty list, pending state, and 20-URL quota.
    const realURLs = await clickRequest('#refresh-btn', 'GET', '/urls', 200);
    await hidden('#urls-loading');
    const template = realURLs[0];
    const fixtures = Array.from({ length: 20 }, (_, i) => ({
      ...template,
      id: i + 1,
      url: 'https://example.com/' + (i + 1),
      status: i === 1 ? 'pending' : i === 2 ? 'up' : 'down',
      last_checked_at: i === 1 ? null : template.last_checked_at,
      last_status_code: i === 1 ? null : template.last_status_code,
      consecutive_failures: i === 1 ? 0 : template.consecutive_failures
    }));
    await page.route(api + '/urls', (r) => r.fulfill({ json: fixtures }));
    await page.click('#refresh-btn');
    await hidden('#urls-loading');
    assert.equal(await page.locator('#urls-tbody tr').count(), 20);
    assert(await page.locator('#add-url-btn').isDisabled());
    await visible('#add-url-message');
    assert.equal(await page.locator('#kpi-total').innerText(), '۲۰');
    assert.equal(await page.locator('#kpi-pending').innerText(), '۱');
    assert.match(await page.locator('#urls-tbody tr').nth(1).innerText(), /هنوز بررسی نشده/);
    await page.selectOption('#report-url', '2');
    await clickRequest('#alerts-btn', 'GET', '/urls/2/alerts', 200);
    await visible('#alerts-list li');
    assert.match(await page.locator('#alerts-list').innerText(), /نه آدرس انتخاب‌شده/);
    await page.unroute(api + '/urls');

    await page.route(api + '/urls', (r) => r.fulfill({ json: [] }));
    await page.click('#refresh-btn');
    await visible('#urls-empty');
    await hidden('#urls-loading');
    assert.equal(await page.locator('#kpi-total').innerText(), '۰');
    assert(await page.locator('#stats-btn').isDisabled());
    assert(await page.locator('#alerts-btn').isDisabled());
    assert(await page.locator('#add-url-btn').isEnabled());
    await page.unroute(api + '/urls');

    await page.reload();
    await visible('#urls-tbody tr');
    await hidden('#urls-loading');
    // A real 401 must end this session even if the user changes the report selection while waiting.
    let releaseResponse;
    const gate = new Promise((resolve) => {
      releaseResponse = resolve;
    });
    let notifyReceived;
    const received = new Promise((resolve) => {
      notifyReceived = resolve;
    });
    await page.route(api + '/urls/1/statistics?*', async (r) => {
      const response = await r.fetch({ headers: { ...r.request().headers(), prefer: 'code=401' } });
      assert.equal(response.status(), 401);
      notifyReceived();
      await gate;
      await r.fulfill({ response });
    });
    await page.fill('#report-date', '2026-12-05');
    await page.click('#stats-btn');
    await received;
    await visible('#stats-loading');
    await page.fill('#report-date', '2026-12-06');
    releaseResponse();
    await visible('#login-form');
    assert.equal(await page.evaluate(() => localStorage.getItem('hm_token')), null);
    await page.unroute(api + '/urls/1/statistics?*');
    await login();
    await page.route(api + '/urls', (r) =>
      r.continue({ headers: { ...r.request().headers(), prefer: 'code=401' } })
    );
    await clickRequest('#refresh-btn', 'GET', '/urls', 401);
    await visible('#login-form');
    assert.equal(await page.evaluate(() => localStorage.getItem('hm_token')), null);
    await page.unroute(api + '/urls');
    await login();
    await page.route(api + '/urls', (r) => r.abort());
    await page.click('#refresh-btn');
    await visible('#urls-error');
    await page.unroute(api + '/urls');
    await page.click('#logout-btn');
    await visible('#login-form');
    assert.equal(await page.evaluate(() => localStorage.getItem('hm_token')), null);
    assert.deepEqual(errors, []);
    console.log(
      'PASS: browser / Prism integration, validation, empty/error states, KPI counts, chart, navigation, themes, mobile edit, quota, pending status, stale 401, reload and logout.'
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
