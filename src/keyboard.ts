import { useEffect } from 'react';

const scoreField = (el: unknown): el is HTMLInputElement =>
  el instanceof HTMLInputElement && el.inputMode === 'numeric' && el.closest('#scroller') !== null;

/**
 * Екранна клавіатура під час вводу рахунків: вміст стискається над нею, нижня панель ховається,
 * а поле з курсором підтягується в середину видимої частини.
 */
export function useKeyboard() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let timer = 0;
    let leaving = 0;
    const center = () => {
      window.clearTimeout(timer);
      // Клавіатура виїжджає не миттєво.
      timer = window.setTimeout(() => {
        if (scoreField(document.activeElement)) document.activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    };
    const resize = () => {
      // Там, де клавіатура не стискає сторінку (iPhone), її висоту рахуємо самі.
      const hidden = viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      root.style.setProperty('--keyboard', `${root.classList.contains('typing') ? hidden : 0}px`);
      if (root.classList.contains('typing')) center();
    };
    const focusIn = (e: FocusEvent) => {
      if (!scoreField(e.target)) return;
      window.clearTimeout(leaving);
      root.classList.add('typing');
      resize();
    };
    const focusOut = () => {
      // Перехід на наступне поле не повинен смикати сторінку.
      leaving = window.setTimeout(() => {
        if (scoreField(document.activeElement)) return;
        root.classList.remove('typing');
        resize();
      }, 200);
    };
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(leaving);
      document.removeEventListener('focusin', focusIn);
      document.removeEventListener('focusout', focusOut);
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, []);
}
