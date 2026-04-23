import { Home } from "lucide-react";
import { cn } from "@honeydew/ui";
import { homeAccountSection } from "@/data/marketing";

const MEMBER_TONE: Record<
  (typeof homeAccountSection.members)[number]["tone"],
  string
> = {
  sage: "bg-primary/20 text-primary",
  amber: "bg-warning/20 text-warning",
  ochre: "bg-accent text-accent-foreground",
};

interface HomeAccountSectionProps {
  readonly className?: string;
}

export function HomeAccountSection({ className }: HomeAccountSectionProps) {
  return (
    <section
      id="story"
      className={cn("bg-secondary/40 py-32", className)}
    >
      <div className="mx-auto max-w-4xl px-6 text-center">
        <h2 className="mb-20 font-serif text-5xl font-semibold text-foreground md:text-6xl">
          {homeAccountSection.headline}
        </h2>

        <div className="relative mx-auto h-80 w-80">
          {/* Dashed ring */}
          <div
            aria-hidden
            className="absolute inset-0 rounded-full border border-dashed border-border"
          />

          {/* Center home node */}
          <div className="absolute top-1/2 left-1/2 z-20 flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-card shadow-md">
            <Home className="h-10 w-10 text-primary" />
          </div>

          {/* Members on ring perimeter */}
          {homeAccountSection.members.map((member) => {
            const radians = (member.angle - 90) * (Math.PI / 180);
            const left = 50 + 50 * Math.cos(radians);
            const top = 50 + 50 * Math.sin(radians);
            return (
              <div
                key={member.initials}
                className="absolute"
                style={{
                  top: `${top}%`,
                  left: `${left}%`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full border border-border shadow-sm",
                    MEMBER_TONE[member.tone],
                  )}
                >
                  <span className="text-xs font-medium">{member.initials}</span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mx-auto mt-20 max-w-xl font-sans text-lg leading-relaxed text-muted-foreground">
          {homeAccountSection.body}
        </p>
      </div>
    </section>
  );
}
