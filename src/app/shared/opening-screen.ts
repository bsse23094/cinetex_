/** The HTML shell paints before JavaScript; release it once the first view settles. */
export function finishOpeningScreen(): void {
  const screen = document.getElementById('opening-screen');
  if (!screen) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    screen.classList.add('is-leaving');
    screen.setAttribute('aria-hidden', 'true');
    const root = document.querySelector('app-root');
    root?.removeAttribute('inert');
    root?.removeAttribute('aria-busy');
    document.body.classList.remove('cinetex-starting');
    const remove = () => screen.remove();
    screen.addEventListener('transitionend', remove, { once: true });
    setTimeout(remove, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
  }));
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
