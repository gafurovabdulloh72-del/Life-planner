/* Dastur ichidagi kirish ekrani. Tarmoqqa chiqmaydi — asosiy jarayon bilan
   IPC orqali gaplashadi (window.desktop.auth). */
(function () {
  const $ = (id) => document.getElementById(id);
  let mode = 'login';

  function setMode(m) {
    mode = m;
    const reg = m === 'reg';
    $('tab-login').classList.toggle('on', !reg);
    $('tab-reg').classList.toggle('on', reg);
    $('name-row').classList.toggle('hide', !reg);
    $('lead').textContent = reg ? 'Hisob yarating' : 'Xush kelibsiz';
    $('sub').textContent = reg ? 'Bir daqiqada boshlang.' : 'Davom etish uchun tizimga kiring.';
    $('go').textContent = reg ? 'Ro‘yxatdan o‘tish' : 'Kirish';
    $('fine').textContent = reg
      ? 'Hisobingiz bormi? Yuqoridan «Kirish»ni tanlang.'
      : 'Hisobingiz yo‘qmi? Yuqoridan «Ro‘yxatdan o‘tish»ni tanlang.';
    hideMsg();
  }
  $('tab-login').onclick = () => setMode('login');
  $('tab-reg').onclick = () => setMode('reg');

  // Parolni ko'rsatish / yashirish
  const pw = $('password');
  const toggle = $('pw-toggle');
  if (pw && toggle) {
    toggle.onclick = () => {
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      toggle.querySelector('.eye').classList.toggle('hide', show);
      toggle.querySelector('.eye-off').classList.toggle('hide', !show);
      toggle.setAttribute('aria-label', show ? 'Parolni yashirish' : "Parolni ko'rsatish");
    };
  }

  function showErr(text) { const el = $('msg'); el.textContent = text; el.className = 'msg err'; }
  function hideMsg() { $('msg').className = 'msg'; }

  $('auth').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMsg();
    const email = $('email').value.trim();
    const password = $('password').value;
    const name = $('name').value.trim();
    const btn = $('go');
    const prev = btn.textContent;
    btn.disabled = true; btn.textContent = '...';
    try {
      const auth = window.desktop && window.desktop.auth;
      if (!auth) { showErr('Ichki xatolik: auth mavjud emas.'); return; }
      const res = mode === 'reg'
        ? await auth.register({ email, password, name })
        : await auth.login({ email, password });
      if (!res || !res.ok) { showErr((res && res.error) || 'Kirib bo‘lmadi.'); return; }
      // Muvaffaqiyat — asosiy jarayon oynani ilovaga o'tkazadi.
      await auth.enter();
    } catch (err) {
      showErr('Kutilmagan xatolik.');
    } finally {
      btn.disabled = false; btn.textContent = prev;
    }
  });
})();
