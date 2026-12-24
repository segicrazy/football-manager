export interface Choice {
  label: string;
  run: () => void;
}

/** Підтвердження: одна дія (кнопка «Так») або кілька варіантів. */
export type Ask = (message: string, action: (() => void) | Choice[]) => void;
