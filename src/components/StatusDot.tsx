import type { Status } from '../domain/status';

/** Сірий — не розпочато, синій — триває, кубок — завершено. */
export function StatusDot({ status, text = true }: { status: Status; text?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[11px] leading-tight font-medium text-slate-400">
      {status.phase === 'done' ? (
        <span aria-label="Завершено" className="text-xs leading-none">🏆</span>
      ) : (
        <span aria-label={status.phase === 'live' ? 'Триває' : 'Не розпочато'} className={`size-2 shrink-0 rounded-full ${status.phase === 'live' ? 'bg-sky-400' : 'bg-slate-600'}`} />
      )}
      {text && <span className={`truncate ${status.phase === 'done' ? 'text-amber-300' : status.phase === 'live' ? 'text-sky-300' : ''}`}>{status.text}</span>}
    </span>
  );
}
