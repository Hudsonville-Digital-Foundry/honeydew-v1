import { cn } from "@honeydew/ui";

type Props = { size?: "sm" | "md" | "lg"; className?: string };

export function Wordmark({ size = "md", className = "" }: Props) {
  const sizes = { sm: "text-base", md: "text-lg", lg: "text-2xl" };
  return (
    <span
      className={cn(
        "inline-flex items-center font-serif font-medium text-foreground",
        sizes[size],
        className,
      )}
    >
      <span>h</span>
      <span
        className="honey-mark inline-block rounded-full align-middle mx-[1px]"
        style={{
          width: "0.62em",
          height: "0.62em",
          boxShadow:
            "inset 1px 1px 0 var(--paper-2), 1px 1px 0 color-mix(in srgb, var(--forest) 18%, transparent)",
        }}
      />
      <span>neydew</span>
    </span>
  );
}
