// Shared navigation only: neither audience's registration code is loaded here.
(() => {
  const header = document.querySelector('[data-site-header]');
  const toggle = header?.querySelector('[data-nav-toggle]');
  const navigation = header?.querySelector('[data-site-nav]');
  if (!toggle || !navigation) return;

  const compact = window.matchMedia('(max-width: 1000px)');
  const setExpanded = expanded => {
    toggle.setAttribute('aria-expanded', String(expanded));
    navigation.hidden = compact.matches && !expanded;
  };
  const sync = () => {
    toggle.hidden = !compact.matches;
    setExpanded(false);
  };
  toggle.addEventListener('click', () => {
    setExpanded(toggle.getAttribute('aria-expanded') !== 'true');
  });
  header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compact.matches && toggle.getAttribute('aria-expanded') === 'true') {
      setExpanded(false);
      toggle.focus();
    }
  });
  navigation.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a')) {
      setExpanded(false);
      toggle.focus({preventScroll: true});
    }
  });
  document.addEventListener('click', event => {
    if (compact.matches && !header.contains(event.target)) setExpanded(false);
  });
  compact.addEventListener('change', sync);
  sync();
})();
