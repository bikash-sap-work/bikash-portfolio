const root = document.documentElement;

function applyTheme(light) {
  root.classList.toggle('light', light);
  const themeButton = document.querySelector('.theme');
  if (themeButton) {
    themeButton.textContent = light ? '☾' : '☀';
    themeButton.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  }
  const phone = document.querySelector('#phone');
  if (phone) {
    const name = light ? 'Google Pixel 11 Pro' : 'Apple iPhone';
    phone.setAttribute('aria-label', `3D ${name}. Drag or use the arrow keys to turn it. Drag around the edges or hold Shift with the arrow keys to roll.`);
    phone.closest('.stage').setAttribute('aria-label', `Interactive 3D ${name}`);
  }
}
applyTheme(localStorage.getItem('portfolio-theme') === 'light');
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('.theme')) return;
    const button = document.querySelector('.theme');
    applyTheme(root.classList.contains('light'));
    button.addEventListener('click', () => {
      const light = !root.classList.contains('light');
      applyTheme(light);
      localStorage.setItem('portfolio-theme', light ? 'light' : 'dark');
    });
  }, { once: true });
}
