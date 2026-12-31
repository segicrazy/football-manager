import { TOUCH } from './Keypad';

interface Props {
  value: number | null;
  label: string;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  compact?: boolean;
  /** Черга всередині картки матчу для власної клавіатури. */
  order?: number;
}

export function ScoreInput({ value, label, onChange, disabled, compact, order }: Props) {
  return (
    <input
      type="text"
      inputMode={TOUCH ? 'none' : 'numeric'}
      data-score=""
      data-order={order}
      // Лише для читання: системна клавіатура не зможе відкритися поверх нашої.
      readOnly={TOUCH}
      pattern="[0-9]*"
      autoComplete="off"
      enterKeyHint="done"
      aria-label={label}
      placeholder="–"
      disabled={disabled}
      value={value ?? ''}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(-2);
        onChange(digits === '' ? null : Number(digits));
      }}
      className={`field shrink-0 !p-0 text-center font-bold tabular-nums disabled:opacity-50 ${compact ? '!min-h-8 h-8 w-9 text-base' : 'size-12 text-xl'}`}
    />
  );
}
