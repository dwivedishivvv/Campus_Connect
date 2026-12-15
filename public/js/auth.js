/* ==========================================================================
   Sign-in and sign-up pages
   URL parameters:  ?role=college|sponsor   ?next=page.html   ?expired=1
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search);
  const alertBox = document.getElementById('auth-alert');
  const signinForm = document.getElementById('signin-form');
  const signupForm = document.getElementById('signup-form');
  const form = signinForm || signupForm;
  // Role comes from the URL first (survives refresh), then the role picked in the welcome popup.
  const urlRole = params.get('role');
  const savedRole = CC.roleChoice.get();
  let role = urlRole === 'sponsor' || urlRole === 'college' ? urlRole : savedRole === 'sponsor' ? 'sponsor' : 'college';

  const API = { college: '/api/institutions', sponsor: '/api/vendors' };
  const DASHBOARD = { college: 'college-dashboard.html', sponsor: 'sponsor-dashboard.html' };

  // Already signed in? Go straight to the dashboard.
  const existing = CC.session.get();
  if (existing) {
    window.location.replace(CC.ROLE[existing.role].dashboard);
    return;
  }

  if (params.get('expired')) CC.showAlert(alertBox, 'Your session has expired. Please sign in again.', 'info');

  const demo = document.getElementById('demo-box');
  if (demo && ['localhost', '127.0.0.1'].includes(location.hostname)) demo.hidden = false;

  /* ---------- Role switch ---------- */
  const applyRole = (next) => {
    role = next;
    document.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.role === role)));
    document.querySelectorAll(`[data-label-${role}]`).forEach((el) => {
      const text = el.dataset[`label${role === 'college' ? 'College' : 'Sponsor'}`];
      const req = el.querySelector('.req');
      el.textContent = text;
      if (req) el.append(req);
    });
    document.querySelectorAll('[data-fields]').forEach((fs) => {
      const on = fs.dataset.fields === role;
      fs.hidden = !on;
      fs.disabled = !on;
    });
    document.querySelectorAll('[data-show]').forEach((el) => { el.hidden = el.dataset.show !== role; });
    document.querySelectorAll('[data-role-link]').forEach((a) => { a.href = `${a.dataset.roleLink}?role=${role}`; });
    const url = new URL(location.href);
    url.searchParams.set('role', role);
    history.replaceState(null, '', url);
    CC.roleChoice.set(role);
    CC.showAlert(alertBox, '');
    clearErrors();
  };

  document.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => applyRole(b.dataset.role)));

  /* ---------- Show / hide password ---------- */
  document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePass);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  /* ---------- Field-level validation ---------- */
  const fieldError = (input, message) => {
    const field = input.closest('.field');
    if (!field) return;
    field.classList.toggle('has-error', Boolean(message));
    let el = field.querySelector('.field-error');
    if (message) {
      if (!el) {
        el = document.createElement('p');
        el.className = 'field-error';
        el.id = `${input.id}-error`;
        field.append(el);
      }
      el.textContent = message;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', el.id);
    } else {
      el?.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  };

  function clearErrors() {
    form.querySelectorAll('.input, .select').forEach((i) => fieldError(i, ''));
  }

  const messageFor = (input) => {
    const v = input.validity;
    const label = input.closest('.field')?.querySelector('label')?.childNodes[0]?.textContent?.trim() || 'This field';
    if (v.valueMissing) return `${label} is required.`;
    if (v.typeMismatch && input.type === 'email') return 'Enter a valid email address, like name@example.com.';
    if (v.typeMismatch && input.type === 'url') return 'Enter a full web address starting with https://';
    if (v.patternMismatch && input.name === 'phone') return 'Enter a 10-digit Indian mobile number.';
    if (v.tooShort) return `Must be at least ${input.minLength} characters.`;
    if (input.name === 'confirm' && input.value !== form.password.value) return 'Passwords do not match.';
    return '';
  };

  const validate = () => {
    let first = null;
    form.querySelectorAll('.input, .select').forEach((input) => {
      if (input.disabled || input.closest('fieldset:disabled')) return;
      const msg = messageFor(input);
      fieldError(input, msg);
      if (msg && !first) first = input;
    });
    const terms = form.querySelector('[name="terms"]');
    if (terms && !terms.checked && !first) {
      CC.showAlert(alertBox, 'Please confirm that the details are accurate.');
      first = terms;
    }
    if (first) first.focus();
    return !first;
  };

  form.querySelectorAll('.input').forEach((input) => {
    input.addEventListener('blur', () => { if (input.value) fieldError(input, messageFor(input)); });
    input.addEventListener('input', () => { if (input.closest('.has-error')) fieldError(input, messageFor(input)); });
  });

  /* ---------- Submit ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    CC.showAlert(alertBox, '');
    if (!validate()) return;

    const data = CC.formData(form);
    delete data.confirm;
    delete data.terms;
    Object.keys(data).forEach((k) => { if (data[k] === '') delete data[k]; });

    const btn = form.querySelector('[type="submit"]');
    CC.setBusy(btn, true, signinForm ? 'Signing in…' : 'Creating account…');
    try {
      const endpoint = `${API[role]}/${signinForm ? 'signin' : 'signup'}`;
      const res = await CC.api(endpoint, { method: 'POST', body: data, auth: false });
      CC.session.set(res.token, res.user);
      const next = params.get('next');
      const safeNext = next && /^[a-z0-9-]+\.html$/.test(next) && next === DASHBOARD[role] ? next : DASHBOARD[role];
      window.location.href = signupForm ? `${safeNext}?welcome=1` : safeNext;
    } catch (err) {
      const other = role === 'college' ? 'sponsor' : 'college';
      const hint = signinForm && /incorrect email or password/i.test(err.message)
        ? ` If you registered as a ${other}, switch to ${other === 'college' ? 'College' : 'Sponsor'} above.`
        : '';
      CC.showAlert(alertBox, err.message + hint);
      CC.setBusy(btn, false);
    }
  });

  // "Change role" reopens the welcome popup, with the current role highlighted.
  document.querySelectorAll('[data-change-role]').forEach((b) => b.addEventListener('click', () => CC.openRoleGate({ current: role })));

  applyRole(role);
});
