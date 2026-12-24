'use strict';
// تنظیم تم مستقل از نشست کاربر و پیمایش درون داشبورد.
(function () {
  const root = document.documentElement;
  const buttons = document.querySelectorAll('[data-theme-toggle]');
  let theme = 'dark';
  try {
    if (localStorage.getItem('hm_theme') === 'light') theme = 'light';
  } catch (e) {
    /* storage unavailable */
  }

  function applyTheme() {
    root.dataset.theme = theme;
    buttons.forEach(function (button) {
      button.textContent = theme === 'dark' ? '☀  تم روشن' : '☾  تم تاریک';
      button.setAttribute('aria-pressed', String(theme === 'light'));
    });
    try {
      localStorage.setItem('hm_theme', theme);
    } catch (e) {
      /* storage unavailable */
    }
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      theme = theme === 'dark' ? 'light' : 'dark';
      applyTheme();
    });
  });
  applyTheme();

  const links = Array.from(document.querySelectorAll('.nav-link'));
  function setActive(link) {
    links.forEach(function (item) {
      item.classList.toggle('active', item === link);
      if (item === link) item.setAttribute('aria-current', 'location');
      else item.removeAttribute('aria-current');
    });
  }
  links.forEach(function (link) {
    link.addEventListener('click', function () {
      setActive(link);
    });
  });
  // آدرس سرور براساس همان تنظیمات API، بدون ادعای اتصال قبل از پاسخ.
  document.querySelector('#api-address').textContent = window.HTTPApi.BASE_URL;
})();
