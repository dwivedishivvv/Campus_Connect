/* Contact page: sends the message to /api/contact */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contact-form');
  const alertBox = document.getElementById('contact-alert');
  const message = document.getElementById('c-message');
  const count = document.getElementById('c-count');

  const topic = new URLSearchParams(location.search).get('topic');
  if (topic) form.topic.value = topic;

  message.addEventListener('input', () => { count.textContent = message.value.length; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    CC.showAlert(alertBox, '');
    if (!form.checkValidity()) {
      CC.showAlert(alertBox, 'Please fill in your name, a valid email and a message of at least 10 characters.');
      form.reportValidity();
      return;
    }
    const btn = form.querySelector('[type="submit"]');
    CC.setBusy(btn, true, 'Sending…');
    try {
      await CC.api('/api/contact', { method: 'POST', body: CC.formData(form), auth: false });
      form.reset();
      count.textContent = '0';
      CC.showAlert(alertBox, 'Thank you! Your message has been sent. We will reply to you by email soon.', 'success');
    } catch (err) {
      CC.showAlert(alertBox, err.message);
    } finally {
      CC.setBusy(btn, false);
    }
  });
});
