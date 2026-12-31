// Жест «назад»: кожен відкритий шар (розділ, вікно, клавіатура) має свій запис в історії браузера.
import { useEffect, useRef } from 'react';

interface Layer {
  close: () => void;
}

const layers: Layer[] = [];
/** Скільки записів зараз додано в історію. */
let pushed = 0;
let rewinding = false;
let scheduled = false;

/** Історія вирівнюється під кількість шарів після всіх змін такту: закрити одне вікно й одразу відкрити інше безпечно. */
function sync() {
  scheduled = false;
  if (rewinding) return;
  while (pushed < layers.length) history.pushState({ layer: ++pushed }, '');
  if (pushed > layers.length) {
    const extra = pushed - layers.length;
    pushed = layers.length;
    rewinding = true;
    history.go(-extra);
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(sync, 0);
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (rewinding) {
      rewinding = false;
      schedule();
      return;
    }
    if (pushed === 0) return;
    pushed--;
    layers.pop()?.close();
  });
}

/** Поки open, жест «назад» викликає close замість виходу із застосунку. */
export function useBack(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const layer: Layer = { close: () => latest.current() };
    layers.push(layer);
    schedule();
    return () => {
      const at = layers.indexOf(layer);
      if (at >= 0) layers.splice(at, 1);
      schedule();
    };
  }, [open]);
}
