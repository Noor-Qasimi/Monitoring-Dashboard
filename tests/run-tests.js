'use strict';

/**
 * تست‌های واحد منطق اپلیکیشن بدون نیاز به مرورگر یا سرور Prism.
 * اجرا: npm test
 *
 * شبیه‌سازی‌های لازم (window/localStorage/fetch) قبل از بارگذاری ماژول‌ها انجام می‌شود
 * و رفتار HTTPApi/HTTPValidation با fetch جعلی بررسی می‌گردد.
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');

// ---------- شبیه‌سازی محیط مرورگر ----------
global.window = {};
var store = {};
global.localStorage = {
  getItem: function (k) {
    return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null;
  },
  setItem: function (k, v) {
    store[k] = String(v);
  },
  removeItem: function (k) {
    delete store[k];
  }
};

var SRC = path.join(__dirname, '..', 'src', 'js');
vm.runInThisContext(fs.readFileSync(path.join(SRC, 'config.js'), 'utf8'), {
  filename: 'config.js'
});
vm.runInThisContext(fs.readFileSync(path.join(SRC, 'validation.js'), 'utf8'), {
  filename: 'validation.js'
});
vm.runInThisContext(fs.readFileSync(path.join(SRC, 'api.js'), 'utf8'), { filename: 'api.js' });

var V = global.window.HTTPValidation;
var Api = global.window.HTTPApi;

// ---------- چارچوب تست ----------
var passed = 0;
var failed = 0;
function assert(cond, name) {
  if (cond) {
    passed++;
    console.log('  ok - ' + name);
  } else {
    failed++;
    console.error('  FAIL - ' + name);
  }
}
function section(title) {
  console.log('\n' + title);
}

// ---------- fetch جعلی ----------
var lastRequest = null;
var fakeResponse = { ok: true, status: 200, body: null };

global.fetch = async function (url, options) {
  lastRequest = { url: url, options: options };
  return {
    ok: fakeResponse.ok,
    status: fakeResponse.status,
    text: async function () {
      return fakeResponse.body === null ? '' : JSON.stringify(fakeResponse.body);
    }
  };
};

(async function run() {
  // ================= اعتبارسنجی =================
  section('[1] validation.js - نام کاربری');
  assert(V.validateUsername('demo_user') === null, 'نام کاربری معتبر پذیرفته می‌شود');
  assert(V.validateUsername('ab') !== null, 'نام کاربری کوتاه (کمتر از ۳) رد می‌شود');
  assert(V.validateUsername('a'.repeat(33)) !== null, 'نام کاربری بلند (بیشتر از ۳۲) رد می‌شود');
  assert(V.validateUsername('bad!name') !== null, 'کاراکتر غیرمجاز رد می‌شود');

  section('[2] validation.js - رمز عبور');
  assert(V.validatePassword('example-password') === null, 'رمز ۸+ کاراکتری پذیرفته می‌شود');
  assert(V.validatePassword('short') !== null, 'رمز کوتاه‌تر از ۸ رد می‌شود');

  section('[3] validation.js - آدرس وب');
  assert(V.validateUrl('https://example.com') === null, 'آدرس https پذیرفته می‌شود');
  assert(V.validateUrl('http://example.com/path?q=1') === null, 'آدرس http با مسیر پذیرفته می‌شود');
  assert(V.validateUrl('ftp://example.com') !== null, 'غیر http/https رد می‌شود');
  assert(V.validateUrl('example.com') !== null, 'بدون طرح رد می‌شود');
  assert(V.validateUrl('https://' + 'a'.repeat(2100)) !== null, 'طول بیش از ۲۰۴۸ رد می‌شود');

  assert(V.validateUrl('http:///example.com') !== null, 'extra slash rejected');
  assert(V.validateUrl('https://example.com/a b') !== null, 'raw whitespace rejected');
  assert(V.validateUrl('https://example.com/%GG') !== null, 'invalid percent escape rejected');
  assert(V.validateUrl('https://example.com/a%20b') === null, 'valid percent encoding accepted');

  section('[4] validation.js - فاصله و آستانه');
  assert(
    V.validateInterval(30) === null && V.validateInterval(300) === null,
    'محدودهٔ ۳۰ تا ۳۰۰ پذیرفته می‌شود'
  );
  assert(
    V.validateInterval(29) !== null && V.validateInterval(301) !== null,
    'خارج از محدوده رد می‌شود'
  );
  assert(V.validateInterval(45.5) !== null, 'عدد غیرصحیح رد می‌شود');
  assert(
    V.validateInterval('') !== null && V.validateThreshold('') !== null,
    'رشتهٔ خالی رد می‌شود'
  );
  assert(
    V.validateThreshold(0) === null && V.validateThreshold(100) === null,
    'محدودهٔ ۰ تا ۱۰۰ پذیرفته می‌شود'
  );
  assert(
    V.validateThreshold(-1) !== null && V.validateThreshold(101) !== null,
    'خارج از محدوده آستانه رد می‌شود'
  );

  assert(
    V.validateThreshold(null) !== null && V.validateThreshold(false) !== null,
    'null and boolean are not integers'
  );
  assert(V.validatePassword('a'.repeat(65)) !== null, 'password longer than 64 rejected');
  assert(V.validateDate('2026-02-29') !== null, 'invalid leap day rejected');

  section('[5] validation.js - تاریخ');
  assert(V.validateDate('2026-12-05') === null, 'قالب YYYY-MM-DD پذیرفته می‌شود');
  assert(V.validateDate('2026-13-05') !== null, 'ماه نامعتبر رد می‌شود');
  assert(V.validateDate('05/12/2026') !== null, 'قالب اشتباه رد می‌شود');

  assert(
    V.formatDateParam('2026-12-05', 'YYYY-MM-DD') === '2026-12-05',
    'قالب پیش‌فرض ISO بدون تغییر'
  );
  assert(
    V.formatDateParam('2026-12-05', 'DD-MM-YYYY') === '05-12-2026',
    'تبدیل به DD-MM-YYYY در صورت تنظیم'
  );

  // ================= API با fetch جعلی =================
  section('[6] api.js - هدر Authorization');
  Api.setToken('mock-token-not-a-real-jwt', 'demo_user');
  fakeResponse = { ok: true, status: 200, body: [] };
  await Api.listURLs();
  assert(lastRequest.url === 'http://localhost:4010/urls', 'آدرس درست /urls صدا زده می‌شود');
  assert(
    lastRequest.options.headers['Authorization'] === 'Bearer mock-token-not-a-real-jwt',
    'هدر Bearer الصاق می‌شود'
  );

  section('[7] api.js - بدون توکن هدر ارسال نمی‌شود');
  Api.clearToken();
  await Api.listURLs();
  assert(!('Authorization' in lastRequest.options.headers), 'بدون توکن، هدر Authorization نمی‌رود');

  section('[8] api.js - نگاشت خطای 401');
  Api.setToken('bad-token');
  fakeResponse = {
    ok: false,
    status: 401,
    body: { code: 'unauthorized', message: 'Authentication required or invalid credentials' }
  };
  var caught = null;
  try {
    await Api.listURLs();
  } catch (e) {
    caught = e;
  }
  assert(
    caught && caught.code === 'unauthorized' && caught.status === 401,
    'خطای 401 با code درست برمی‌گردد'
  );

  section('[9] api.js - نگاشت خطای 409 سهمیه');
  fakeResponse = {
    ok: false,
    status: 409,
    body: { code: 'url_limit_reached', message: 'At most 20 URLs per user' }
  };
  caught = null;
  try {
    await Api.createURL('https://example.com', 30, 3);
  } catch (e) {
    caught = e;
  }
  assert(caught && caught.code === 'url_limit_reached', 'خطای url_limit_reached تشخیص داده می‌شود');

  section('[10] api.js - بدنهٔ درخواست createURL');
  fakeResponse = { ok: true, status: 201, body: { id: 2, url: 'https://example.com' } };
  await Api.createURL('https://example.com', 60, 5);
  var sent = JSON.parse(lastRequest.options.body);
  assert(
    lastRequest.options.method === 'POST' && lastRequest.url.endsWith('/urls'),
    'متد POST روی /urls'
  );
  assert(
    sent.url === 'https://example.com' &&
      sent.interval_seconds === 60 &&
      sent.failure_threshold === 5,
    'بدنه شامل url/interval/threshold صحیح است'
  );
  assert(
    lastRequest.options.headers['Content-Type'] === 'application/json',
    'Content-Type درست است'
  );

  section('[11] api.js - PATCH فقط فیلدهای داده‌شده');
  fakeResponse = { ok: true, status: 200, body: { id: 1 } };
  await Api.updateURL(1, { interval_seconds: 60 });
  sent = JSON.parse(lastRequest.options.body);
  assert(
    lastRequest.url === 'http://localhost:4010/urls/1' && lastRequest.options.method === 'PATCH',
    'PATCH روی /urls/1'
  );
  assert(
    'interval_seconds' in sent && !('failure_threshold' in sent),
    'فقط فیلد تغییریافته ارسال می‌شود'
  );

  section('[12] api.js - query string آمار و هشدارها');
  fakeResponse = {
    ok: true,
    status: 200,
    body: { url_id: 1, date: '2026-12-05', total_checks: 0, successful_checks: 0, failed_checks: 0 }
  };
  await Api.getStatistics(1, '2026-12-05');
  assert(
    lastRequest.url === 'http://localhost:4010/urls/1/statistics?date=2026-12-05',
    'آمار با date درست'
  );
  fakeResponse = { ok: true, status: 200, body: [] };
  await Api.listAlerts(7);
  assert(lastRequest.url === 'http://localhost:4010/urls/7/alerts', 'هشدارها با id درست');

  section('[13] api.js - خرابی شبکه');
  global.fetch = async function () {
    throw new TypeError('Failed to fetch');
  };
  caught = null;
  try {
    await Api.listURLs();
  } catch (e) {
    caught = e;
  }
  assert(
    caught && caught.code === 'network_error' && caught.status === 0,
    'خطای شبکه با code مخصوص'
  );

  global.fetch = async function () {
    return {
      ok: true,
      status: 200,
      text: async function () {
        throw new TypeError('response interrupted');
      }
    };
  };
  caught = null;
  try {
    await Api.listURLs();
  } catch (e) {
    caught = e;
  }
  assert(caught && caught.code === 'network_error', 'interrupted response is a network error');
  global.fetch = async function () {
    return {
      ok: false,
      status: 401,
      text: async function () {
        throw new TypeError('response interrupted');
      }
    };
  };
  caught = null;
  try {
    await Api.listURLs();
  } catch (e) {
    caught = e;
  }
  assert(caught && caught.status === 401, '401 preserved even if response body is interrupted');

  section('[14] api.js - انقضای توکن');
  Api.setToken('short-lived', 'u', 1);
  assert(Api.getToken() === 'short-lived', 'قبل از انقضا توکن برمی‌گردد');
  await new Promise(function (r) {
    setTimeout(r, 1100);
  });
  assert(Api.getToken() === null, 'پس از expires_in توکن پاک می‌شود');

  section('[15] validation.js - تأیید رمز عبور');
  assert(V.validatePasswordMatch('abcdefgh', 'abcdefgh') === null, 'رمزهای یکسان پذیرفته می‌شود');
  assert(V.validatePasswordMatch('abcdefgh', 'abcdefgx') !== null, 'رمزهای متفاوت رد می‌شود');

  // ================= نتیجه =================
  console.log('\n=================================');
  console.log('passed: ' + passed + ' | failed: ' + failed);
  process.exit(failed > 0 ? 1 : 0);
})();
