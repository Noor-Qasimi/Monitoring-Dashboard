'use strict';

/**
 * توابع اعتبارسنجی سمت کلاینت مطابق قرارداد http-monitor.yaml
 * هر تابع در صورت معتبر بودن مقدار null و در غیر این صورت پیام خطا برمی‌گرداند.
 */
window.HTTPValidation = (function () {
  const USERNAME_RE = /^[a-zA-Z0-9_]{3,32}$/;
  const URL_RE = /^https?:\/\//;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function validateUsername(username) {
    if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
      return 'نام کاربری باید ۳ تا ۳۲ کاراکتر و فقط شامل حروف انگلیسی، اعداد یا زیرخط باشد.';
    }
    return null;
  }

  function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 64) {
      return 'رمز عبور باید بین ۸ تا ۶۴ کاراکتر باشد.';
    }
    return null;
  }

  function validatePasswordMatch(password, confirm) {
    return password === confirm ? null : 'رمز عبور و تأیید آن یکسان نیستند.';
  }

  function validateUrl(url) {
    if (typeof url !== 'string' || !URL_RE.test(url)) {
      return 'آدرس باید با http:// یا https:// شروع شود.';
    }
    if (url.length > 2048) {
      return 'طول آدرس نباید بیش از ۲۰۴۸ کاراکتر باشد.';
    }
    // سازندهٔ URL بعضی ورودی‌های خراب را خودکار اصلاح می‌کند.
    // پیش از ارسال، فاصله، بک‌اسلش، اسلش اضافی و درصد نامعتبر را رد می‌کنیم.
    if (
      !/^https?:\/\/[^/?#\s\\]/.test(url) ||
      /[\s\\<>"{}|^`]/.test(url) ||
      /%(?![0-9a-fA-F]{2})/.test(url)
    ) {
      return 'قالب آدرس معتبر نیست.';
    }
    try {
      new URL(url);
    } catch (e) {
      return 'قالب آدرس معتبر نیست.';
    }
    return null;
  }

  // مقدار باید رشتهٔ عددیِ صحیح باشد (۴۵.۵ یا رشتهٔ خالی پذیرفته نمی‌شود)
  function isIntegerInRange(value, min, max) {
    if (typeof value === 'string' && !/^-?\d+$/.test(value.trim())) return false;
    if (typeof value !== 'string' && typeof value !== 'number') return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max;
  }

  function validateInterval(value) {
    return isIntegerInRange(value, 30, 300)
      ? null
      : 'بازهٔ پایش باید عدد صحیحی بین ۳۰ تا ۳۰۰ ثانیه باشد.';
  }

  function validateThreshold(value) {
    return isIntegerInRange(value, 0, 100) ? null : 'آستانهٔ خطا باید عدد صحیحی بین ۰ تا ۱۰۰ باشد.';
  }

  // ورودی: قالب YYYY-MM-DD (خروجی input از نوع date)
  function validateDate(value) {
    if (typeof value !== 'string' || !DATE_RE.test(value)) {
      return 'یک تاریخ معتبر انتخاب کنید.';
    }
    const d = new Date(value + 'T00:00:00Z');
    if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
      return 'تاریخ واردشده معتبر نیست.';
    }
    return null;
  }

  // تبدیل تاریخ ISO (YYYY-MM-DD) به قالب خواستهٔ سرور
  function formatDateParam(isoDate, format) {
    if (format === 'DD-MM-YYYY') {
      const p = isoDate.split('-');
      return p[2] + '-' + p[1] + '-' + p[0];
    }
    return isoDate;
  }

  return {
    validateUsername,
    validatePassword,
    validatePasswordMatch,
    validateUrl,
    validateInterval,
    validateThreshold,
    validateDate,
    formatDateParam
  };
})();
