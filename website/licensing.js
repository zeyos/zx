/*
 * The Enterprise licence request.
 *
 * The form on licensing.html is a plain HTML form that Netlify's form handling stores: without this
 * script it posts and the host answers with its own confirmation page. This sends the same fields
 * in the background instead, so the reader stays on the page, sees the request confirmed where
 * they sent it, and keeps what they typed if it could not be sent.
 */

const form = /** @type {HTMLFormElement | null} */ (document.querySelector('[data-licence-form]'));
const status = document.querySelector('[data-licence-status]');
const sent = /** @type {HTMLElement | null} */ (document.querySelector('[data-licence-sent]'));

if (form && status && sent) {
  const submit = /** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]'));

  // A development server answers any post with the page itself, which would read as success.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
    || /\.(localhost|test)$/.test(window.location.hostname);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (local) {
      status.textContent = 'Local preview: requests are stored only on the deployed site.';
      return;
    }
    submit.disabled = true;
    status.textContent = 'Sending…';
    try {
      // The host reads a form post to the page that carries the form, URL-encoded, with the
      // form's name among the fields.
      const response = await fetch(window.location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(/** @type {any} */ (new FormData(form))).toString()
      });
      if (!response.ok) throw new Error(`The server answered ${response.status}.`);
      form.hidden = true;
      sent.hidden = false;
      status.textContent = '';
      sent.querySelector('h3')?.focus();
    } catch {
      status.textContent = 'The request could not be sent. Check your connection and send it again.';
      submit.disabled = false;
    }
  });
}
