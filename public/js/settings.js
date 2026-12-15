/* Profile & password forms shared by both dashboards.
   CCSettings.init({ base: '/api/institutions' | '/api/vendors', onSaved(user) }) */
window.CCSettings = {
  init({ base, onSaved }) {
    const profile = document.getElementById('profile-form');
    const password = document.getElementById('password-form');
    const profileAlert = document.getElementById('profile-alert');
    const passwordAlert = document.getElementById('password-alert');

    const fill = (user) => {
      [...profile.elements].forEach((el) => {
        if (el.name && user[el.name] !== undefined) el.value = (el.name === 'phone' ? String(user.phone || '').replace(/^(\+?91|0)/, '') : user[el.name]) || '';
      });
      document.getElementById('p-email').value = user.email || '';
    };

    CC.api(`${base}/me`).then(({ user }) => fill(user)).catch(() => {});

    profile.addEventListener('submit', async (e) => {
      e.preventDefault();
      CC.showAlert(profileAlert, '');
      if (!profile.checkValidity()) {
        profile.reportValidity();
        return;
      }
      const btn = profile.querySelector('[type="submit"]');
      CC.setBusy(btn, true, 'Saving…');
      try {
        const res = await CC.api(`${base}/me`, { method: 'PATCH', body: CC.formData(profile) });
        CC.session.set(res.token, res.user);
        fill(res.user);
        CC.toast('Profile saved.');
        onSaved?.(res.user);
      } catch (err) {
        CC.showAlert(profileAlert, err.message);
      } finally {
        CC.setBusy(btn, false);
      }
    });

    password.addEventListener('submit', async (e) => {
      e.preventDefault();
      CC.showAlert(passwordAlert, '');
      const data = CC.formData(password);
      if (!data.currentPassword || !data.newPassword) return CC.showAlert(passwordAlert, 'Please fill in all password fields.');
      if (data.newPassword.length < 8) return CC.showAlert(passwordAlert, 'New password must be at least 8 characters.');
      if (data.newPassword !== data.confirm) return CC.showAlert(passwordAlert, 'New passwords do not match.');
      const btn = password.querySelector('[type="submit"]');
      CC.setBusy(btn, true, 'Updating…');
      try {
        await CC.api(`${base}/password`, { method: 'POST', body: { currentPassword: data.currentPassword, newPassword: data.newPassword } });
        password.reset();
        CC.showAlert(passwordAlert, 'Password updated. Use your new password next time you sign in.', 'success');
      } catch (err) {
        CC.showAlert(passwordAlert, err.message);
      } finally {
        CC.setBusy(btn, false);
      }
    });
  }
};
