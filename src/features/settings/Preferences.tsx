import { useState } from 'react';
import { prefs, setPrefs, type Prefs } from '../../state/prefs';

function Choice<K extends keyof Prefs>({ label, name, options, value, onPick }: { label: string; name: K; options: [Prefs[K], string][]; value: Prefs; onPick: (change: Partial<Prefs>) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs text-slate-400">{label}</p>
      <div className="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="group" aria-label={label}>
        {options.map(([option, text]) => (
          <button key={String(option)} type="button" aria-pressed={value[name] === option} onClick={() => onPick({ [name]: option } as Partial<Prefs>)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Preferences() {
  const [value, setValue] = useState(prefs);
  const pick = (change: Partial<Prefs>) => setValue(setPrefs(change));
  return (
    <section className="space-y-2" aria-label="Вигляд і гра">
      <Choice label="Тема" name="theme" value={value} onPick={pick} options={[['dark', 'Темна'], ['light', 'Світла'], ['system', 'Як телефон']]} />
      <Choice label="Шрифт" name="bigText" value={value} onPick={pick} options={[[false, 'Звичайний'], [true, 'Великий']]} />
      <Choice label="Жеребкування, конфеті й анімації" name="noAnimations" value={value} onPick={pick} options={[[false, 'Увімкнені'], [true, 'Вимкнені']]} />
      <Choice label="Симуляція матчів" name="simulation" value={value} onPick={pick} options={[['real', 'Реалістична'], ['wild', 'Більше сенсацій']]} />
      <Choice label="Стартовий екран" name="start" value={value} onPick={pick} options={[['home', 'Головна'], ['league', 'Моя ліга'], ['calendar', 'Календар']]} />
    </section>
  );
}
