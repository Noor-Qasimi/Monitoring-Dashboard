'use strict';

/**
 * لایهٔ ارتباط با API بر اساس قرارداد http-monitor.yaml (OpenAPI 3.0.3).
 * آدرس پایه و قالب تاریخ از config.js خوانده می‌شود.
 * همهٔ خطاها به شکل {code, message, status} پرتاب می‌شوند.
 */
window.HTTPApi = (function () {
  const config = window.APP_CONFIG || {};
  const V = window.HTTPValidation;

  // آدرس فقط از تنظیمات خوانده می‌شود تا توکن به میزبان دلخواه URL ارسال نشود.
  const BASE_URL = (config.BASE_URL || 'http://localhost:4010').replace(/\/+$/, '');
  const TOKEN_KEY = 'hm_token';
  const USER_KEY = 'hm_username';
  const EXPIRY_KEY = 'hm_token_expires_at';

  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      /* حالت خصوصی مرورگر */
    }
  }
  function storageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      /* ignore */
    }
  }

  let token = storageGet(TOKEN_KEY);
  let username = storageGet(USER_KEY);
  let expiresAt = Number(storageGet(EXPIRY_KEY)) || null;

  function clearToken() {
    token = null;
    username = null;
    expiresAt = null;
    storageRemove(TOKEN_KEY);
    storageRemove(USER_KEY);
    storageRemove(EXPIRY_KEY);
  }

  // expiresIn (ثانیه) از پاسخ /login؛ پس از انقضا توکن دیگر نگه داشته نمی‌شود
  function setToken(newToken, newUsername, expiresIn) {
    token = newToken;
    username = newUsername || null;
    expiresAt = expiresIn ? Date.now() + expiresIn * 1000 : null;
    storageSet(TOKEN_KEY, token);
    if (username) storageSet(USER_KEY, username);
    if (expiresAt) storageSet(EXPIRY_KEY, String(expiresAt));
    else storageRemove(EXPIRY_KEY);
  }

  function getToken() {
    if (token && expiresAt && Date.now() >= expiresAt) clearToken();
    return token;
  }
  function getUsername() {
    return username;
  }

  async function request(path, options) {
    options = options || {};
    const useAuth = options.useAuth !== false;
    const headers = { Accept: 'application/json' };

    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const currentToken = getToken();
    if (useAuth && currentToken) headers['Authorization'] = 'Bearer ' + currentToken;

    let response;
    try {
      response = await fetch(BASE_URL + path, {
        method: options.method || 'GET',
        headers: headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined
      });
    } catch (networkError) {
      throw {
        code: 'network_error',
        message:
          'اتصال به سرور (' +
          BASE_URL +
          ') برقرار نشد. مطمئن شوید سرور شبیه‌سازی اجراست و آدرس آن درست تنظیم شده است.',
        status: 0
      };
    }

    let data = null;
    // ممکن است هدر پاسخ رسیده باشد ولی خواندن بدنه به دلیل شبکه شکست بخورد.
    // در این حالت وضعیت خطای HTTP (به‌خصوص 401) همچنان معتبر است.
    let text;
    try {
      text = await response.text();
    } catch (readError) {
      if (response.ok)
        throw {
          code: 'network_error',
          message: 'دریافت پاسخ سرور کامل نشد. دوباره تلاش کنید.',
          status: 0
        };
      text = '';
    }
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (parseError) {
        data = null;
      }
    }

    if (!response.ok) {
      throw {
        code: (data && data.code) || 'http_' + response.status,
        message: (data && data.message) || 'خطای سرور (' + response.status + ')',
        status: response.status
      };
    }
    if (data === null)
      throw {
        code: 'invalid_response',
        message: 'پاسخ سرور JSON معتبر نیست.',
        status: response.status
      };
    return data;
  }

  return {
    BASE_URL: BASE_URL,
    getToken: getToken,
    getUsername: getUsername,
    setToken: setToken,
    clearToken: clearToken,

    // احراز هویت (بدون نیاز به توکن)
    register: function (name, password) {
      return request('/users', {
        method: 'POST',
        body: { username: name, password: password },
        useAuth: false
      });
    },
    login: function (name, password) {
      return request('/login', {
        method: 'POST',
        body: { username: name, password: password },
        useAuth: false
      });
    },

    // آدرس‌ها
    listURLs: function () {
      return request('/urls');
    },
    createURL: function (url, intervalSeconds, failureThreshold) {
      return request('/urls', {
        method: 'POST',
        body: { url: url, interval_seconds: intervalSeconds, failure_threshold: failureThreshold }
      });
    },
    // patch: فقط interval_seconds و/یا failure_threshold (تغییر خود آدرس مجاز نیست)
    updateURL: function (id, patch) {
      return request('/urls/' + encodeURIComponent(id), { method: 'PATCH', body: patch });
    },

    // پایش؛ date به‌صورت YYYY-MM-DD گرفته و طبق DATE_FORMAT تنظیمات ارسال می‌شود
    getStatistics: function (id, isoDate) {
      const date = V.formatDateParam(isoDate, config.DATE_FORMAT);
      return request(
        '/urls/' + encodeURIComponent(id) + '/statistics?date=' + encodeURIComponent(date)
      );
    },
    listAlerts: function (id) {
      return request('/urls/' + encodeURIComponent(id) + '/alerts');
    }
  };
})();
