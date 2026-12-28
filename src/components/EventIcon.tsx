/** Єврокубки мають справжні емблеми на білій плитці, решта турнірів — значок. */
const EMBLEMS = new Set(['ucl', 'uel', 'uecl']);

export function EventIcon({ id, icon, size = 28 }: { id: string; icon: string; size?: number }) {
  if (!EMBLEMS.has(id)) {
    return (
      <span aria-hidden="true" className="leading-none" style={{ fontSize: size * 0.8 }}>
        {icon}
      </span>
    );
  }
  return (
    <img
      src={`${import.meta.env.BASE_URL}logos/${id}.webp`}
      alt=""
      width={size}
      height={size}
      className="inline-block shrink-0 rounded-md bg-white align-middle"
      style={{ width: size, height: size }}
    />
  );
}
