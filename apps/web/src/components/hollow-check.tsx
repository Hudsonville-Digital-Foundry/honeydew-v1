type Tone = "muted" | "overdue" | "done";

type Props = {
  checked: boolean;
  onClick?: () => void;
  tone?: Exclude<Tone, "done">;
  size?: number;
};

export function HollowCheck({ checked, onClick, tone = "muted", size = 16 }: Props) {
  const toneClasses: Record<Tone, string> = {
    muted: "text-muted-foreground hover:text-primary",
    overdue: "text-destructive hover:text-primary",
    done: "text-primary",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 transition-colors ${toneClasses[checked ? "done" : tone]}`}
      aria-pressed={checked}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        role="img"
        aria-label={checked ? "Checked" : "Unchecked"}
      >
        <circle cx="8" cy="8" r="6.5" />
        {checked && (
          <polyline
            points="4.5,8.3 7,10.7 11.5,5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="tick-draw"
          />
        )}
      </svg>
    </button>
  );
}
