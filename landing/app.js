(() => {
  // Existing English campaign links keep their audience, query and attribution.
  const englishAnchors = new Set(['#how', '#lessons', '#waitlist', '#faq', '#activity', '#waitlist-form']);
  const redirectEnglishAnchor = () => {
    if (!englishAnchors.has(window.location.hash)) return false;
    const destination = new URL('./english/', window.location.href);
    destination.search = window.location.search;
    destination.hash = window.location.hash;
    window.location.replace(destination.href);
    return true;
  };
  if (redirectEnglishAnchor()) return;
  window.addEventListener('hashchange', redirectEnglishAnchor);

  const status = document.querySelector('#educator-registration-status');
  // The prepared form lives in an inert template. Fail closed even if other code
  // inserts it or changes the public flag. A later ticket owns actual activation.
  const lockForm = form => {
    form.reset();
    form.querySelectorAll('fieldset, input, select, textarea, button').forEach(control => {
      control.disabled = true;
    });
    form.setAttribute('aria-disabled', 'true');
    form.hidden = true;
    if (status) status.textContent = 'Registration will open when the pilot is ready.';
  };
  document.addEventListener('submit', event => {
    if (!event.target.matches('[data-educator-form]')) return;
    event.preventDefault();
    lockForm(event.target);
  }, true);
  const lockActiveForms = () => document.querySelectorAll('[data-educator-form]').forEach(lockForm);
  window.addEventListener('pageshow', lockActiveForms);
  lockActiveForms();

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
