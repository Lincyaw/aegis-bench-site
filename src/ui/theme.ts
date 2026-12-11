import { useSyncExternalStore } from 'react';

/** Where the reader's theme choice is kept; index.html reads the same key before the first paint. */
export const THEME_STORAGE_KEY = import.meta.env.VITE_THEME_STORAGE_KEY;

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_STORAGE_KEY, next);
}

export type Theme = 'light' | 'dark';

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function onThemeChange(change: () => void): () => void {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The page's theme, followed as the reader switches it, for what draws itself apart from the page's styles, such as a frame. */
export function useTheme(): Theme {
  return useSyncExternalStore(onThemeChange, currentTheme);
}
