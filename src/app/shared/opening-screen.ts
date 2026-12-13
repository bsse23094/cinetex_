export function finishOpeningScreen(): void {
  document.getElementById('opening-screen')?.remove();
  document.body.classList.remove('cinetex-starting');
}

export function showOpeningError(): void {
  const screen = document.getElementById('opening-screen');
  if (!screen) return;
  screen.dataset['state'] = 'error';
  screen.setAttribute('role', 'alert');
  screen.setAttribute('aria-label', 'Cinetex could not start');
  const message = document.getElementById('opening-message');
  if (message) message.textContent = 'Unable to open Cinetex. Please try again.';
}
