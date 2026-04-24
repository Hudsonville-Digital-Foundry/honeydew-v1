type Props = {
  name: string;
  className?: string;
  size?: number;
  fill?: 0 | 1;
  weight?: number;
};

export function MSym({ name, className = "", size = 20, fill = 0, weight = 300 }: Props) {
  return (
    <span
      aria-hidden
      className={`msym ${className}`}
      style={{
        fontSize: size,
        fontVariationSettings: `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {name}
    </span>
  );
}
