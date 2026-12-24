'use strict';

/**
 * منطق رابط کاربری داشبورد پایشگر HTTP (تمرین ۳ - فرانت‌اند).
 * صرفاً با HTML/CSS/JS خالص و Fetch API پیاده‌سازی شده است.
 */
(function () {
  const Api = window.HTTPApi;
  const V = window.HTTPValidation;
  const MAX_URLS = 20;

  // ---------- ابزارهای کمکی ----------
  const $ = function (selector) {
    return document.querySelector(selector);
  };

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  function toFa(input) {
    return String(input).replace(/\d/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  // تاریخ میلادی کامل (سال-ماه-روز ساعت) به وقت UTC؛ همان مبنای آمار روزانه
  function pad2(n) {
    return String(n).padStart(2, '0');
  }
  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return (
      d.getUTCFullYear() +
      '-' +
      pad2(d.getUTCMonth() + 1) +
      '-' +
      pad2(d.getUTCDate()) +
      ' ' +
      pad2(d.getUTCHours()) +
      ':' +
      pad2(d.getUTCMinutes()) +
      ':' +
      pad2(d.getUTCSeconds()) +
      ' UTC'
    );
  }
  // معادل شمسی برای نمایش در راهنمای (tooltip) تاریخ
  function formatJalali(iso) {
    const d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return '';
    return (
      'شمسی: ' +
      d.toLocaleString('fa-IR-u-ca-persian', {
        timeZone: 'UTC',
        dateStyle: 'medium',
        timeStyle: 'medium'
      }) +
      ' (UTC)'
    );
  }

  function todayUTC() {
    return new Date().toISOString().slice(0, 10);
  }

  function setHidden(el, hidden) {
    el.hidden = hidden;
  }

  function showError(el, message) {
    el.textContent = message || '';
    el.hidden = !message;
  }

  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(message, type) {
    toastEl.textContent = message;
    toastEl.className = 'toast' + (type ? ' toast-' + type : '');
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 4500);
  }

  // دکمه‌ای که درخواست در جریان دارد غیرفعال می‌شود تا ارسال دوباره رخ ندهد
  async function withBusy(button, task) {
    if (button.disabled) return;
    button.disabled = true;
    const auth = authView.contains(button);
    if (auth) tabLogin.disabled = tabRegister.disabled = true;
    button.setAttribute('aria-busy', 'true');
    const label = button.textContent;
    button.textContent = 'در حال ارسال…';
    try {
      return await task();
    } finally {
      button.disabled = false;
      if (auth) tabLogin.disabled = tabRegister.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = label;
    }
  }

  // ---------- پیام‌های خطای قابل‌فهم بر اساس وضعیت/کد پاسخ ----------
  function errorMessage(err, context) {
    if (!err) return 'خطای غیرمنتظره رخ داد.';
    if (err.code === 'network_error') return err.message;
    switch (err.status) {
      case 400:
        return 'اطلاعات واردشده از نظر سرور معتبر نیست.';
      case 401:
        return context === 'login'
          ? 'نام کاربری یا رمز عبور اشتباه است.'
          : 'نشست شما منقضی شده است؛ دوباره وارد شوید.';
      case 404:
        return 'آدرس مورد نظر پیدا نشد (ممکن است وجود نداشته باشد یا متعلق به شما نباشد).';
      case 409:
        if (err.code === 'url_limit_reached')
          return (
            'سقف تعداد آدرس‌ها پر شده است؛ هر کاربر حداکثر ' +
            toFa(MAX_URLS) +
            ' آدرس می‌تواند ثبت کند.'
          );
        return 'این نام کاربری قبلاً ثبت شده است.';
      case 415:
        return 'قالب درخواست پذیرفته نشد (سرور JSON انتظار دارد).';
      case 500:
        return 'خطای داخلی سرور؛ کمی بعد دوباره تلاش کنید.';
      default:
        return err.message || 'خطای غیرمنتظره رخ داد.';
    }
  }

  // ---------- مدیریت نماها ----------
  const authView = $('#auth-view');
  const dashboardView = $('#dashboard-view');

  function showView(name) {
    authView.hidden = name !== 'auth';
    dashboardView.hidden = name !== 'dashboard';
    if (name === 'dashboard') {
      window.scrollTo(0, 0);
      // پس از ورود، مسیر نمای کلی دوباره انتخاب شود.
      document.querySelectorAll('.nav-link').forEach(function (link) {
        const isOverview = link.getAttribute('href') === '#overview';
        link.classList.toggle('active', isOverview);
        if (isOverview) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      $('#current-user').textContent = Api.getUsername() ? 'کاربر: ' + Api.getUsername() : '';
    }
  }

  // با خروج یا پاسخ 401: توکن پاک می‌شود و کاربر به فرم ورود می‌رود
  function forceLogout(message, type) {
    Api.clearToken();
    sessionVersion++;
    urlsSeq++;
    resultPanel.hidden = true;
    urlsTbody.textContent = '';
    $('#result-body').textContent = '';
    $('#add-url-form').reset();
    showError($('#add-url-message'), null);
    showError($('#urls-error'), null);
    $('#urls-loading').hidden = true;
    $('#refresh-btn').disabled = false;
    currentURLs = [];
    resetReports();
    renderURLs([]);
    renderOverview(null);
    setConnection('idle', 'در انتظار دریافت داده');
    closeModal(editModal);
    showView('auth');
    switchTab('login');
    if (message) toast(message, type);
  }

  // خطا را به عنصر فرم نشان می‌دهد؛ 401 در مسیرهای محافظت‌شده خروج اجباری است
  function handleError(err, errorEl, context) {
    if (err && err.status === 401 && context !== 'login' && context !== 'register') {
      forceLogout(errorMessage(err), 'error');
      return;
    }
    const msg = errorMessage(err, context);
    if (errorEl) showError(errorEl, msg);
    else toast(msg, 'error');
  }

  // ---------- تب‌های ورود / ثبت‌نام ----------
  const tabLogin = $('#tab-login');
  const tabRegister = $('#tab-register');
  const loginForm = $('#login-form');
  const registerForm = $('#register-form');

  function switchTab(which) {
    const isLogin = which === 'login';
    $('#auth-title').textContent = isLogin ? 'ورود به مرکز پایش' : 'ساخت حساب کاربری';
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    tabLogin.classList.toggle('active', isLogin);
    tabRegister.classList.toggle('active', !isLogin);
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
    showError($('#login-error'), null);
    showError($('#login-success'), null);
    showError($('#register-error'), null);
  }
  tabLogin.addEventListener('click', function () {
    switchTab('login');
  });
  tabRegister.addEventListener('click', function () {
    switchTab('register');
  });

  // ---------- ورود ----------
  loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (tabLogin.disabled) return;
    const errorEl = $('#login-error');
    showError(errorEl, null);
    showError($('#login-success'), null);

    const username = $('#login-username').value.trim();
    const password = $('#login-password').value;

    const invalid = V.validateUsername(username) || V.validatePassword(password);
    if (invalid) {
      showError(errorEl, invalid);
      return;
    }

    await withBusy(loginForm.querySelector('button[type="submit"]'), async function () {
      try {
        const data = await Api.login(username, password);
        if (!data || !data.access_token) throw { message: 'توکن معتبر از سرور دریافت نشد.' };
        sessionVersion++;
        Api.setToken(data.access_token, username, data.expires_in);
        loginForm.reset();
        showView('dashboard');
        toast('با موفقیت وارد شدید.', 'success');
        await loadURLs();
      } catch (err) {
        handleError(err, errorEl, 'login');
      }
    });
  });

  // ---------- ثبت‌نام ----------
  registerForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (tabRegister.disabled) return;
    const errorEl = $('#register-error');
    showError(errorEl, null);

    const username = $('#register-username').value.trim();
    const password = $('#register-password').value;
    const confirm = $('#register-password2').value;

    const invalid =
      V.validateUsername(username) ||
      V.validatePassword(password) ||
      V.validatePasswordMatch(password, confirm);
    if (invalid) {
      showError(errorEl, invalid);
      return;
    }

    await withBusy(registerForm.querySelector('button[type="submit"]'), async function () {
      try {
        const user = await Api.register(username, password);
        registerForm.reset();
        $('#login-username').value = user.username || username;
        switchTab('login');
        // نتیجهٔ ثبت‌نام (دریافت‌شده از سرور) به کاربر نمایش داده می‌شود
        const okEl = $('#login-success');
        okEl.textContent =
          'ثبت‌نام انجام شد: کاربر «' +
          (user.username || username) +
          '» با شناسهٔ ' +
          toFa(user.id) +
          ' ساخته شد. اکنون وارد شوید.';
        okEl.hidden = false;
      } catch (err) {
        handleError(err, errorEl, 'register');
      }
    });
  });

  // ---------- خروج ----------
  $('#logout-btn').addEventListener('click', function () {
    forceLogout('از حساب خود خارج شدید.');
  });

  // ---------- پنل نتیجهٔ ثبت/ویرایش ----------
  const resultPanel = $('#result-panel');
  // Prism ممکن است تغییرات را ذخیره نکند؛ نتیجهٔ POST/PATCH را مستقل از فهرست نشان می‌دهیم.
  function showResult(title, item) {
    $('#result-title').textContent = title;
    const body = $('#result-body');
    body.textContent = '';
    const rows = [
      ['شناسه', toFa(item.id)],
      ['آدرس', item.url],
      ['وضعیت', STATUS_LABEL[item.status] || item.status],
      ['بازهٔ پایش', toFa(item.interval_seconds) + ' ثانیه'],
      ['آستانهٔ خطا', toFa(item.failure_threshold)]
    ];
    rows.forEach(function (row) {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = row[0];
      const dd = document.createElement('dd');
      dd.textContent = row[1];
      if (row[0] === 'آدرس') dd.dir = 'ltr';
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      body.appendChild(wrap);
    });
    resultPanel.hidden = false;
  }
  $('#result-close').addEventListener('click', function () {
    resultPanel.hidden = true;
  });

  // ---------- فهرست آدرس‌ها ----------
  const urlsTbody = $('#urls-tbody');
  const STATUS_LABEL = { up: 'برقرار (up)', down: 'قطع (down)', pending: 'در انتظار (pending)' };
  // وضعیت فعلی فهرست، تنها از GET /urls تغییر می‌کند.
  let currentURLs = [];
  // با ورود/خروج تغییر می‌کند تا پاسخ نشست قبلی داده کاربر بعدی را تغییر ندهد.
  let sessionVersion = 0;
  // هر درخواست فهرست شماره مستقل دارد؛ تنها تازه‌ترین پاسخ نمایش داده می‌شود.
  let urlsSeq = 0;

  function textCell(text, className) {
    const td = document.createElement('td');
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  function actionButton(label, handler) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-sm';
    btn.textContent = label;
    btn.addEventListener('click', handler);
    return btn;
  }

  // شمارنده‌ها و توزیع وضعیت فقط از پاسخ GET /urls محاسبه می‌شوند.
  function setConnection(state, label) {
    $('#connection-dot').dataset.state = state;
    $('#connection-label').textContent = label;
  }

  function renderOverview(urls) {
    const statuses = ['up', 'down', 'pending'];
    $('#kpi-total').textContent = urls === null ? '—' : toFa(urls.length);
    statuses.forEach(function (status) {
      const count =
        urls === null
          ? 0
          : urls.filter(function (item) {
              return item.status === status;
            }).length;
      $('#kpi-' + status).textContent = urls === null ? '—' : toFa(count);
      $('#distribution-' + status).style.width =
        urls && urls.length ? (count / urls.length) * 100 + '%' : '0%';
    });
    $('#status-summary').hidden = !urls || urls.length === 0;
    if (urls && urls.length) {
      $('#status-summary-count').textContent = toFa(urls.length) + ' آدرس';
      $('#distribution-track').setAttribute(
        'aria-label',
        statuses
          .map(function (status) {
            return STATUS_LABEL[status] + ': ' + $('#kpi-' + status).textContent;
          })
          .join('، ')
      );
    }
  }

  function renderURLs(urls) {
    renderOverview(urls);
    urlsTbody.textContent = '';
    $('#urls-empty').hidden = urls.length > 0;
    $('#urls-table').hidden = urls.length === 0;
    $('#urls-count').textContent = '(' + toFa(urls.length) + ' از ' + toFa(MAX_URLS) + ')';

    urls.forEach(function (item) {
      const tr = document.createElement('tr');
      const notChecked = !item.last_checked_at;

      const urlCell = textCell(item.url, 'url-cell');
      urlCell.title = item.url;

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = 'badge badge-' + item.status;
      badge.textContent = STATUS_LABEL[item.status] || item.status;
      tdStatus.appendChild(badge);

      // اگر هنوز بررسی‌ای انجام نشده، صریحاً نمایش داده می‌شود
      const checkedCell = textCell(
        notChecked ? 'هنوز بررسی نشده' : formatDateTime(item.last_checked_at),
        notChecked ? 'not-checked' : 'ltr-cell'
      );
      if (!notChecked) checkedCell.title = formatJalali(item.last_checked_at);
      const codeCell = textCell(
        item.last_status_code === null || item.last_status_code === undefined
          ? '—'
          : toFa(item.last_status_code)
      );

      const tdActions = document.createElement('td');
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      actions.appendChild(
        actionButton('ویرایش', function () {
          openEditModal(item);
        })
      );
      actions.appendChild(
        actionButton('آمار', function () {
          selectForReports(item.id);
          fetchStats();
        })
      );
      actions.appendChild(
        actionButton('هشدارها', function () {
          selectForReports(item.id);
          fetchAlerts();
        })
      );
      tdActions.appendChild(actions);

      tr.appendChild(textCell(toFa(item.id)));
      tr.appendChild(urlCell);
      tr.appendChild(tdStatus);
      tr.appendChild(textCell(toFa(item.interval_seconds)));
      tr.appendChild(textCell(toFa(item.failure_threshold)));
      tr.appendChild(checkedCell);
      tr.appendChild(codeCell);
      tr.appendChild(textCell(toFa(item.consecutive_failures)));
      tr.appendChild(tdActions);
      const labels = [
        'شناسه',
        'آدرس',
        'وضعیت',
        'بازهٔ پایش',
        'آستانهٔ خطا',
        'آخرین بررسی',
        'کد وضعیت',
        'خطاهای متوالی',
        'عملیات'
      ];
      Array.from(tr.cells).forEach(function (cell, index) {
        cell.dataset.label = labels[index];
      });
      urlsTbody.appendChild(tr);
    });

    syncReportSelect();
    updateQuota();
  }

  // سقف قرارداد را در کلاینت اعمال می‌کنیم؛ پاسخ 409 سرور نیز مستقل مدیریت می‌شود.
  function updateQuota() {
    const full = currentURLs.length >= MAX_URLS;
    $('#add-url-btn').disabled = full || $('#add-url-btn').hasAttribute('aria-busy');
    if (full) {
      showError(
        $('#add-url-message'),
        'سقف ' + toFa(MAX_URLS) + ' آدرس پر شده است؛ ثبت آدرس جدید مجاز نیست.'
      );
    } else if (
      $('#add-url-message').textContent ===
      'سقف ' + toFa(MAX_URLS) + ' آدرس پر شده است؛ ثبت آدرس جدید مجاز نیست.'
    ) {
      showError($('#add-url-message'), null);
    }
  }

  async function loadURLs() {
    const seq = ++urlsSeq;
    const session = sessionVersion;
    setConnection('loading', 'در حال دریافت فهرست…');
    setHidden($('#urls-loading'), false);
    showError($('#urls-error'), null);
    $('#refresh-btn').disabled = true;
    try {
      const urls = await Api.listURLs();
      if (seq !== urlsSeq) return;
      urls.sort(function (a, b) {
        return a.id - b.id;
      });
      currentURLs = urls;
      renderURLs(urls);
      setConnection('ok', 'پاسخ سرور دریافت شد');
    } catch (err) {
      // حتی پاسخ 401 درخواست قبلی در همین نشست باید باعث خروج شود.
      if (session === sessionVersion && (seq === urlsSeq || err.status === 401)) {
        setConnection('error', 'دریافت فهرست ناموفق');
        handleError(err, $('#urls-error'));
        if (err.status !== 401 && currentURLs.length) {
          $('#urls-error').textContent += ' اطلاعات فعلی مربوط به آخرین پاسخ موفق سرور است.';
        }
      }
    } finally {
      if (seq === urlsSeq) {
        setHidden($('#urls-loading'), true);
        $('#refresh-btn').disabled = false;
      }
    }
  }
  $('#refresh-btn').addEventListener('click', loadURLs);

  // ---------- افزودن آدرس ----------
  $('#add-url-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    if ($('#add-url-btn').disabled || currentURLs.length >= MAX_URLS) return;
    const msgEl = $('#add-url-message');
    showError(msgEl, null);

    const url = $('#add-url').value.trim();
    const interval = $('#add-interval').value.trim();
    const threshold = $('#add-threshold').value.trim();

    const invalid =
      V.validateUrl(url) || V.validateInterval(interval) || V.validateThreshold(threshold);
    if (invalid) {
      showError(msgEl, invalid);
      return;
    }

    await withBusy($('#add-url-btn'), async function () {
      const session = sessionVersion;
      try {
        const created = await Api.createURL(url, Number(interval), Number(threshold));
        if (session !== sessionVersion) return;
        event.target.reset();
        $('#add-interval').value = 30;
        $('#add-threshold').value = 3;
        showResult('آدرس جدید ثبت شد', created);
        toast('آدرس جدید ثبت شد.', 'success');
        await loadURLs();
      } catch (err) {
        if (session === sessionVersion) handleError(err, msgEl);
      }
    });
    // وضعیت دکمه پس از بارگذاری فهرست طبق سهمیه تنظیم می‌شود
    updateQuota();
  });

  // ---------- مودال‌ها ----------
  function openModal(modalEl) {
    modalEl.hidden = false;
    const first = modalEl.querySelector('input');
    if (first) first.focus();
  }
  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  document.querySelectorAll('.modal-overlay').forEach(function (modalEl) {
    modalEl.addEventListener('click', function (event) {
      if (
        !$('#edit-save').disabled &&
        (event.target === modalEl || event.target.hasAttribute('data-close'))
      )
        closeModal(modalEl);
    });
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !$('#edit-save').disabled)
      document.querySelectorAll('.modal-overlay').forEach(closeModal);
  });

  // ---------- ویرایش (فقط بازه و آستانه) ----------
  const editModal = $('#edit-modal');
  let editingItem = null;

  function openEditModal(item) {
    editingItem = item;
    $('#edit-url-label').textContent = item.url;
    $('#edit-interval').value = item.interval_seconds;
    $('#edit-threshold').value = item.failure_threshold;
    showError($('#edit-error'), null);
    openModal(editModal);
  }

  $('#edit-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    const errorEl = $('#edit-error');
    showError(errorEl, null);

    const intervalRaw = $('#edit-interval').value.trim();
    const thresholdRaw = $('#edit-threshold').value.trim();

    const invalid = V.validateInterval(intervalRaw) || V.validateThreshold(thresholdRaw);
    if (invalid) {
      showError(errorEl, invalid);
      return;
    }

    // فقط فیلدهای تغییرکرده ارسال می‌شوند (PATCH)
    const patch = {};
    if (Number(intervalRaw) !== editingItem.interval_seconds)
      patch.interval_seconds = Number(intervalRaw);
    if (Number(thresholdRaw) !== editingItem.failure_threshold)
      patch.failure_threshold = Number(thresholdRaw);
    if (Object.keys(patch).length === 0) {
      showError(errorEl, 'هیچ مقداری تغییر نکرده است.');
      return;
    }

    await withBusy($('#edit-save'), async function () {
      const session = sessionVersion;
      try {
        const updated = await Api.updateURL(editingItem.id, patch);
        if (session !== sessionVersion) return;
        closeModal(editModal);
        showResult('تنظیمات به‌روزرسانی شد', updated);
        toast('تنظیمات به‌روزرسانی شد.', 'success');
        await loadURLs();
      } catch (err) {
        if (session === sessionVersion) handleError(err, errorEl);
      }
    });
  });

  // ---------- آمار روزانه و هشدارها ----------
  const reportUrl = $('#report-url');
  const reportDate = $('#report-date');
  reportDate.value = todayUTC();
  // شمارهٔ درخواست‌ها مستقل است تا آمار و هشدار هم‌زمان قابل دریافت باشند.
  // با تغییر آدرس/تاریخ، پاسخ‌های قدیمی دیگر نمایش داده نمی‌شوند.
  let statsSeq = 0;
  let alertsSeq = 0;

  function syncReportSelect() {
    const previous = reportUrl.value;
    reportUrl.textContent = '';
    if (currentURLs.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'ابتدا یک آدرس ثبت کنید';
      reportUrl.appendChild(opt);
    }
    currentURLs.forEach(function (item) {
      const opt = document.createElement('option');
      opt.value = String(item.id);
      opt.textContent = '#' + toFa(item.id) + ' — ' + item.url;
      reportUrl.appendChild(opt);
    });
    if (
      previous &&
      currentURLs.some(function (u) {
        return String(u.id) === previous;
      })
    ) {
      reportUrl.value = previous;
    }
    if (previous !== reportUrl.value) resetReports();
    const noUrls = currentURLs.length === 0;
    $('#stats-btn').disabled = noUrls || !$('#stats-loading').hidden;
    $('#alerts-btn').disabled = noUrls || !$('#alerts-loading').hidden;
  }

  function selectForReports(id) {
    if (reportUrl.value !== String(id)) resetReports();
    reportUrl.value = String(id);
    $('#reports-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetReports() {
    statsSeq++;
    alertsSeq++;
    [
      '#stats-result',
      '#stats-empty',
      '#stats-error',
      '#stats-loading',
      '#alerts-empty',
      '#alerts-error',
      '#alerts-loading'
    ].forEach(function (s) {
      $(s).hidden = true;
    });
    $('#stats-placeholder').hidden = false;
    $('#alerts-placeholder').hidden = false;
    $('#alerts-list').textContent = '';
    $('#stats-btn').disabled = currentURLs.length === 0;
    $('#alerts-btn').disabled = currentURLs.length === 0;
  }

  function percent(part, total) {
    return total === 0 ? 0 : Math.round((part / total) * 1000) / 10;
  }

  // نمودار CSS از دادهٔ پاسخ محاسبه می‌شود، نه از مقادیر نمونهٔ ثابت.
  function renderBars(stats) {
    const okPct = percent(stats.successful_checks, stats.total_checks);
    const failPct = percent(stats.failed_checks, stats.total_checks);
    $('#success-ring').style.setProperty('--success', okPct + '%');
    $('#success-rate').textContent = toFa(okPct) + '٪';
    $('#success-ring').setAttribute('aria-label', 'نرخ موفقیت: ' + toFa(okPct) + ' درصد');
    $('#bar-ok').style.width = okPct + '%';
    $('#bar-fail').style.width = failPct + '%';
    $('#bar-ok-text').textContent = toFa(stats.successful_checks) + ' (' + toFa(okPct) + '٪)';
    $('#bar-fail-text').textContent = toFa(stats.failed_checks) + ' (' + toFa(failPct) + '٪)';
    $('#stats-chart').setAttribute(
      'aria-label',
      'موفق: ' +
        toFa(stats.successful_checks) +
        ' بررسی، ناموفق: ' +
        toFa(stats.failed_checks) +
        ' بررسی'
    );
  }

  async function fetchStats() {
    const id = reportUrl.value;
    const date = reportDate.value;
    $('#stats-placeholder').hidden = true;
    ['#stats-result', '#stats-empty'].forEach(function (s) {
      $(s).hidden = true;
    });
    showError($('#stats-error'), null);

    if (!id) {
      showError($('#stats-error'), 'ابتدا یک آدرس انتخاب کنید.');
      return;
    }
    const invalid = V.validateDate(date);
    if (invalid) {
      showError($('#stats-error'), invalid);
      return;
    }

    const seq = ++statsSeq;
    const session = sessionVersion;
    $('#stats-loading').hidden = false;
    $('#stats-btn').disabled = true;
    try {
      const stats = await Api.getStatistics(id, date);
      if (seq !== statsSeq) return; // پاسخ کهنه (درخواست جدیدتری ارسال شده)
      if (stats.total_checks === 0) {
        $('#stats-empty').textContent =
          'در تاریخ ' +
          stats.date +
          ' (UTC)، برای آدرس شمارهٔ ' +
          toFa(stats.url_id) +
          ' هیچ بررسی‌ای انجام نشده است.' +
          (stats.date !== date || String(stats.url_id) !== id
            ? ' — پاسخ سرور با انتخاب شما متفاوت است.'
            : '');
        $('#stats-empty').hidden = false;
      } else {
        $('#stats-caption').textContent =
          'آمار آدرس شمارهٔ ' +
          toFa(stats.url_id) +
          ' در تاریخ \u2066' +
          stats.date +
          '\u2069 (به وقت UTC)' +
          (stats.date !== date || String(stats.url_id) !== id
            ? ' — پاسخ نمونهٔ سرور با انتخاب شما متفاوت است.'
            : '');
        $('#stat-total').textContent = toFa(stats.total_checks);
        $('#stat-ok').textContent = toFa(stats.successful_checks);
        $('#stat-fail').textContent = toFa(stats.failed_checks);
        renderBars(stats);
        $('#stats-result').hidden = false;
      }
    } catch (err) {
      if (session === sessionVersion && (seq === statsSeq || err.status === 401))
        handleError(err, $('#stats-error'));
    } finally {
      if (seq === statsSeq) {
        $('#stats-loading').hidden = true;
        $('#stats-btn').disabled = currentURLs.length === 0;
      }
    }
  }

  // هشدارها را سرور تولید می‌کند؛ رابط تنها دادهٔ دریافتی را نمایش می‌دهد.
  function renderAlerts(alerts, selectedId) {
    const listEl = $('#alerts-list');
    listEl.textContent = '';
    alerts.forEach(function (alert) {
      const li = document.createElement('li');
      const title = document.createElement('div');
      title.textContent =
        'تعداد خطاها: ' +
        toFa(alert.failure_count) +
        ' | آستانهٔ خطا در زمان ایجاد: ' +
        toFa(alert.failure_threshold);
      const meta = document.createElement('div');
      meta.className = 'alert-meta';
      meta.textContent =
        'زمان ایجاد: \u2066' +
        formatDateTime(alert.created_at) +
        '\u2069' +
        ' — شناسهٔ هشدار: ' +
        toFa(alert.id);
      meta.title = formatJalali(alert.created_at);
      if (String(alert.url_id) !== selectedId) {
        const note = document.createElement('div');
        note.className = 'alert-meta';
        note.textContent =
          'این پاسخ سرور متعلق به آدرس شمارهٔ ' + toFa(alert.url_id) + ' است، نه آدرس انتخاب‌شده.';
        li.appendChild(note);
      }
      li.appendChild(title);
      li.appendChild(meta);
      listEl.appendChild(li);
    });
  }

  async function fetchAlerts() {
    const id = reportUrl.value;
    $('#alerts-placeholder').hidden = true;
    $('#alerts-empty').hidden = true;
    $('#alerts-list').textContent = '';
    showError($('#alerts-error'), null);

    if (!id) {
      showError($('#alerts-error'), 'ابتدا یک آدرس انتخاب کنید.');
      return;
    }

    const seq = ++alertsSeq;
    const session = sessionVersion;
    $('#alerts-loading').hidden = false;
    $('#alerts-btn').disabled = true;
    try {
      const alerts = await Api.listAlerts(id);
      if (seq !== alertsSeq) return;
      if (!alerts.length) $('#alerts-empty').hidden = false;
      else renderAlerts(alerts, id);
    } catch (err) {
      if (session === sessionVersion && (seq === alertsSeq || err.status === 401))
        handleError(err, $('#alerts-error'));
    } finally {
      if (seq === alertsSeq) {
        $('#alerts-loading').hidden = true;
        $('#alerts-btn').disabled = currentURLs.length === 0;
      }
    }
  }

  reportUrl.addEventListener('change', resetReports);
  reportDate.addEventListener('change', resetReports);
  $('#stats-btn').addEventListener('click', fetchStats);
  $('#alerts-btn').addEventListener('click', fetchAlerts);

  // ---------- شروع برنامه ----------
  $('#urls-table').hidden = true;
  syncReportSelect();
  if (Api.getToken()) {
    showView('dashboard');
    loadURLs();
  } else {
    showView('auth');
    switchTab('login');
  }
})();
