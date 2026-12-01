const storageKey = 'david-site-theme';
const root = document.documentElement;
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

function updateTheme(theme: 'light' | 'dark') {
  const isDark = theme === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = theme;
  if (themeColor) themeColor.content = isDark ? '#080a0d' : '#f7f8f6';

  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    const label = button.querySelector<HTMLElement>('[data-theme-label]');
    if (label)
      label.textContent = isDark
        ? button.dataset.themeToggle === 'admin'
          ? 'Light mode'
          : 'Light'
        : button.dataset.themeToggle === 'admin'
          ? 'Dark mode'
          : 'Dark';
    button.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
    button.setAttribute('aria-pressed', String(isDark));
  });
}

const initialTheme = localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light';
updateTheme(initialTheme);

document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    const nextTheme = root.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem(storageKey, nextTheme);
    updateTheme(nextTheme);
  });
});
