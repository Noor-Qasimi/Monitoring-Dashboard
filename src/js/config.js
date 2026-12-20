'use strict';

/**
 * تنظیمات قابل‌تغییر برنامه (بدون نیاز به دست‌زدن به منطق رابط کاربری).
 *
 * BASE_URL    آدرس پایهٔ سرور. پیش‌فرض: سرور شبیه‌سازی‌شده (Prism).
 *             برای تمرین بعد (بک‌اند واقعی): 'http://localhost:8080'
 *             همچنین می‌توان موقتاً با پارامتر آدرس تغییرش داد: index.html?api=http://localhost:8080
 * DATE_FORMAT قالب پارامتر date در آمار روزانه.
 *             قرارداد http-monitor.yaml قالب «format: date» (یعنی YYYY-MM-DD) را تعریف کرده است.
 *             اگر استاد قالب DD-MM-YYYY را الزامی دانست، فقط همین مقدار را به 'DD-MM-YYYY' تغییر دهید.
 */
window.APP_CONFIG = {
  BASE_URL: 'http://localhost:4010',
  DATE_FORMAT: 'YYYY-MM-DD'
};
