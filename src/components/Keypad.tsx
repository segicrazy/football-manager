import { useEffect, useRef, useState } from 'react';

/** Власна клавіатура замість системної — лише на сенсорних екранах. */
export const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const scoreField = (el: unknown): el is HTMLInputElement => el instanceof HTMLInputElement && el.dataset.score !== undefined;

const fields = (from: HTMLInputElement) =>
  [...(from.closest('dialog') ?? document).querySelectorAll<HTMLInputElement>('input[data-score]:not(:disabled)')].filter((x) => x.offsetParent !== null);

/** Записує значення так, щоб React побачив звичайний ввід. */
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Кнопки 0–9 для рахунків: цифра одразу записується, курсор переходить на наступне поле,
 * а вміст стискається так, щоб поле лишалося над клавіатурою.
 */
export function Keypad() {
  const [target, setTarget] = useState<HTMLInputElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!TOUCH) return;
    let leaving = 0;
    const focusIn = (e: FocusEvent) => {
      window.clearTimeout(leaving);
      setTarget(scoreField(e.target) ? e.target : null);
    };
    const focusOut = () => {
      leaving = window.setTimeout(() => {
        if (!scoreField(document.activeElement)) setTarget(null);
      }, 150);
    };
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
    return () => {
      window.clearTimeout(leaving);
      document.removeEventListener('focusin', focusIn);
      document.removeEventListener('focusout', focusOut);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('typing', target !== null);
    if (!target) return;
    root.style.setProperty('--keyboard', `${panel.current!.offsetHeight}px`);
    // Вікно з рахунком (діалог) лежить вище за сторінку, тому клавіатура переїжджає в нього.
    const dialog = target.closest('dialog');
    const home = panel.current!.parentElement!;
    const node = panel.current!;
    if (dialog) dialog.append(node);
    const timer = setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => {
      clearTimeout(timer);
      if (dialog) home.append(node);
    };
  }, [target]);

  const step = (by: number) => {
    if (!target) return;
    const list = fields(target);
    const next = list[list.indexOf(target) + by];
    if (next) next.focus();
    else target.blur();
  };

  const key = (label: string, run: () => void, name = label, extra = '') => (
    <button
      type="button"
      aria-label={name}
      // Фокус лишається в полі рахунку.
      onPointerDown={(e) => e.preventDefault()}
      onClick={run}
      className={`min-h-12 rounded-lg bg-slate-800 text-xl font-bold active:bg-emerald-700 ${extra}`}
    >
      {label}
    </button>
  );
  const digit = (n: number) =>
    key(String(n), () => {
      if (!target) return;
      type(target, String(n));
      step(1);
    });

  return (
    <div>
      <div ref={panel} hidden={!target} className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-700 bg-slate-950 p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
        {/* Цифри стоять так само, як на телефонній клавіатурі; службові кнопки — праворуч і по боках нуля. */}
        <div className="mx-auto grid max-w-md grid-cols-[1fr_1fr_1fr_0.8fr] gap-1">
          {digit(1)}
          {digit(2)}
          {digit(3)}
          {key('⌫', () => target && type(target, ''), 'Стерти')}
          {digit(4)}
          {digit(5)}
          {digit(6)}
          {key('+1', () => target && type(target, String(Math.min(99, Number(target.value || 0) + 1))), 'Ще один гол')}
          {digit(7)}
          {digit(8)}
          {digit(9)}
          {key('✓', () => target?.blur(), 'Готово', 'row-span-2 !bg-emerald-700')}
          {key('‹', () => step(-1), 'Попереднє поле')}
          {digit(0)}
          {key('›', () => step(1), 'Наступне поле')}
        </div>
      </div>
    </div>
  );
}
