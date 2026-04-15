import { cn } from "@honeydew/ui";

interface MaterialIconProps {
  readonly name: string;
  readonly className?: string;
  readonly filled?: boolean;
}

export function MaterialIcon({ name, className, filled = false }: MaterialIconProps) {
  return (
    <span
      aria-hidden
      className={cn("material-symbols-outlined", className)}
      style={{
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 300, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {name}
    </span>
  );
}
