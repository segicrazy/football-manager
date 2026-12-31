import type { HonourKind } from '../domain/honours';

const GOLD = '#f5c542';
const SILVER = '#cbd5e1';
const BRONZE = '#d08a4e';

/** Власні спрощені малюнки кубків: у кожного турніру своя форма. */
const SHAPES: Record<HonourKind, { color: string; path: string }> = {
  league: { color: GOLD, path: 'M32 6a18 18 0 1 1 0 36a18 18 0 1 1 0-36zm0 7l3.4 7.2 7.8 1-5.7 5.4 1.5 7.7-7-3.9-7 3.9 1.5-7.7-5.7-5.4 7.8-1zM26 42h12l3 12H23z' },
  cup: { color: SILVER, path: 'M18 8h28v12c0 9-6 16-14 16s-14-7-14-16zM18 12H9c0 9 4 13 11 14l-1-5c-4-1-5-3-5-5h4zm28 0h9c0 9-4 13-11 14l1-5c4-1 5-3 5-5h-4zM29 36h6v12h8v6H21v-6h8z' },
  supercup: { color: BRONZE, path: 'M20 12h24l-4 20c-1 5-4 8-8 8s-7-3-8-8zM29 40h6v9h9v5H20v-5h9z' },
  ucl: { color: SILVER, path: 'M22 6h20l-2 20c-1 8-4 12-8 12s-7-4-8-12zM22 9C8 6 4 20 12 28c4 4 9 5 13 4l-2-5c-7 2-13-4-12-10 1-4 5-5 11-3zm20 0c14-3 18 11 10 19-4 4-9 5-13 4l2-5c7 2 13-4 12-10-1-4-5-5-11-3zM29 38h6v10h9v6H20v-6h9z' },
  uel: { color: '#fb923c', path: 'M20 8h24l-6 24v14h6l2 8H18l2-8h6V32zm8 6l4 14 4-14z' },
  uecl: { color: '#4ade80', path: 'M24 6h16l4 10-6 20v10h8v8H18v-8h8V36L20 16zm2 10l4 14h4l4-14z' },
  usc: { color: GOLD, path: 'M14 14h36c0 12-8 20-18 20S14 26 14 14zM28 34h8v12h10v8H18v-8h10zM32 2l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z' },
  'world-cup': { color: GOLD, path: 'M32 4a13 13 0 1 1 0 26a13 13 0 1 1 0-26zM22 26c6 8 14 8 20 0l-5 18 4 10H23l4-10z' },
  continental: { color: SILVER, path: 'M22 6h20v6c6 4 8 12 2 20l-7 9v7h7v8H20v-8h7v-7l-7-9c-6-8-4-16 2-20z' },
  nations: { color: '#93c5fd', path: 'M32 4l20 8v16c0 13-8 21-20 26-12-5-20-13-20-26V12zm0 10l-4 9-10 1 8 7-3 10 9-6 9 6-3-10 8-7-10-1z' },
};

export function TrophyIcon({ kind, size = 56, label }: { kind: HonourKind; size?: number; label: string }) {
  const { color, path } = SHAPES[kind];
  return (
    <svg viewBox="0 0 64 60" width={size} height={size} role="img" aria-label={label}>
      <path d={path} fill={color} fillRule="evenodd" stroke="#00000055" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
