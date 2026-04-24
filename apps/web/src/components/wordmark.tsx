import { cn } from "@honeydew/ui";

type Props = { size?: "sm" | "md" | "lg"; className?: string };

export function Wordmark({ size = "md", className = "" }: Props) {
  const sizes = { sm: "text-base", md: "text-lg", lg: "text-2xl" };
  return (
    <span
      className={cn(
        "font-serif font-medium tracking-tight text-foreground inline-flex items-center",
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
          boxShadow: "inset 1px 1px 0 oklch(0.98 0.01 88), 1px 1px 0 hsl(88 22% 35% / 0.18)",
        }}
      />
      <span>neydew</span>
    </span>
  );
}
