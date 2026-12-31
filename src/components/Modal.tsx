import { useEffect, useRef, type ReactNode } from 'react';
import { useBack } from './useBack';

/** Нативний <dialog>: фокус і Esc працюють самі. На телефоні — шторка знизу. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useBack(true, onClose);

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl border border-slate-700 bg-slate-900 p-0 text-slate-100 backdrop:bg-black/70 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="max-h-[85dvh] space-y-4 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" className="btn size-11 !p-0 text-xl" onClick={onClose} aria-label="Закрити">
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
