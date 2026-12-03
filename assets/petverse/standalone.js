if (window.parent === window) {
  document.body.classList.add('pv-standalone');
  const returnLink = document.createElement('a');
  returnLink.className = 'pv-button pv-return-to-arcade';
  returnLink.href = new URL('../../#games', import.meta.url).href;
  returnLink.textContent = 'Arcade';
  returnLink.setAttribute('aria-label', 'Back to arcade games');

  const headerActions = document.querySelector('.pv-header-actions');
  if (headerActions) headerActions.append(returnLink);
  else document.body.prepend(returnLink);
}
