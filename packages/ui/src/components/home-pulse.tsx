import { cn } from "../lib/utils";

interface HomePulseProps {
  readonly className?: string;
}

export function HomePulse({ className }: HomePulseProps) {
  return <span aria-hidden className={cn("home-pulse", className)} />;
}
