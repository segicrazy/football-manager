import { useState } from 'react';

const PAGE = 32;

/** Великі турніри показуємо порціями, щоб телефон не малював сотні карток одразу. */
export function usePaged<T>(items: readonly T[], resetKey: unknown) {
  const [page, setPage] = useState({ key: resetKey, count: PAGE });
  const count = page.key === resetKey ? page.count : PAGE;
  const rest = items.length - count;
  return {
    visible: items.slice(0, count),
    more: rest > 0 && (
      <button type="button" className="btn w-full" onClick={() => setPage({ key: resetKey, count: count + PAGE })}>
        Показати ще {Math.min(PAGE, rest)} з {rest}
      </button>
    ),
  };
}
