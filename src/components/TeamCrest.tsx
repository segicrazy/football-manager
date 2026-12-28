import { useId, useState } from 'react';
import type { CrestPattern, CrestShape, Team } from '../domain/types';

const SHAPES: Record<CrestShape, string> = {
  shield: 'M5 4h30v18c0 9-7 13.500-15 16.500C12 35.500 5 31 5 22z',
  swiss: 'M4 8c5 0 8-2 9-4 2 2 5 2.500 7 2.500S25 6 27 4c1 2 4 4 9 4-2 4-2 7-1 11 2 9-5 16-15 20C10 35 3 28 5 19c1-4 1-7-1-11z',
  circle: 'M20 2a18 18 0 1 1 0 36 18 18 0 1 1 0-36z',
  hexagon: 'M20 2l16 9v18l-16 9-16-9V11z',
  diamond: 'M20 1.500L37 14l-4 17-13 7.500L7 31 3 14z',
};

function Pattern({ pattern, color }: { pattern: CrestPattern; color: string }) {
  switch (pattern) {
    case 'halves':
      return <path d="M20 0h20v40H20z" fill={color} />;
    case 'stripes':
      return <path d="M9 0h6v40H9zM25 0h6v40h-6z" fill={color} />;
    case 'hoops':
      return <path d="M0 9h40v6H0zM0 25h40v6H0z" fill={color} />;
    case 'sash':
      return <path d="M28 0h14L12 40H-2z" fill={color} />;
    case 'chief':
      return <path d="M0 0h40v14H0z" fill={color} />;
  }
}

/** Команди без заданої емблеми отримують різні форми й візерунки, стабільні для кожної. */
function defaultCrest(id: string): { shape: CrestShape; pattern: CrestPattern } {
  const hash = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const shapes = Object.keys(SHAPES) as CrestShape[];
  const patterns: CrestPattern[] = ['halves', 'stripes', 'hoops', 'sash', 'chief'];
  return { shape: shapes[hash % shapes.length], pattern: patterns[(hash >>> 8) % patterns.length] };
}

export function TeamCrest({ team, size = 32 }: { team: Team; size?: number }) {
  const clip = useId();
  // Файлу логотипа може не бути — тоді малюємо емблему з кольорів клубу.
  const [missing, setMissing] = useState(false);
  if (team.flag) {
    // Прапор 4:3 тієї ж ширини, що й емблема: назви в таблицях лишаються на одній лінії.
    return (
      <span className="flex shrink-0 items-center" style={{ width: size, height: size }}>
        <img
          src={`${import.meta.env.BASE_URL}${team.flag}`}
          alt=""
          width={size}
          height={(size * 3) / 4}
          className="rounded-[2px] ring-1 ring-white/15"
        />
      </span>
    );
  }
  if (team.logo && !missing) {
    return <img loading="lazy" src={`${import.meta.env.BASE_URL}${team.logo}`} alt="" width={size} height={size} onError={() => setMissing(true)} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  }
  const [primary, secondary] = team.colors;
  const { shape, pattern } = team.crest ?? defaultCrest(team.id);
  const path = SHAPES[shape];

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 drop-shadow-[0_2px_3px_rgb(0_0_0/0.5)]">
      <clipPath id={clip}>
        <path d={path} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="40" height="40" fill={primary} />
        <Pattern pattern={pattern} color={secondary} />
      </g>
      <path d={path} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.600" />
      {/* У списках абревіатура більша, щоб читалася; на зовсім малих лишаємо тільки кольори. */}
      {size >= 18 && (
        <text x="20" y={size >= 28 ? 24.5 : 26} textAnchor="middle" fontSize={size >= 28 ? 11.5 : 15} fontWeight="800" fill="#fff" stroke="#00141e" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">
          {team.code}
        </text>
      )}
    </svg>
  );
}
