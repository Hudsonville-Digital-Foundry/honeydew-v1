import { homeAccountSection } from "@/data/marketing";
import { HomePulse } from "./home-pulse";
import { MaterialIcon } from "./material-icon";

interface HomeAccountSectionProps {
  readonly className?: string;
}

const memberToneClass: Record<
  (typeof homeAccountSection.members)[number]["tone"],
  string
> = {
  mint: "bg-aether-mesh-mint text-aether-forest",
  peach: "bg-aether-mesh-peach text-aether-text",
  sky: "bg-aether-mesh-sky text-aether-text",
};

export function HomeAccountSection({ className }: HomeAccountSectionProps) {
  return (
    <section
      id="story"
      className={`bg-aether-linen/50 py-48 ${className ?? ""}`}
    >
      <div className="mx-auto max-w-4xl px-6 text-center">
        <h2 className="mb-24 text-5xl font-light text-aether-text tight-tracking md:text-7xl">
          {homeAccountSection.headline}
        </h2>

        <div className="relative mx-auto h-80 w-80">
          {/* Static dashed ring */}
          <div
            aria-hidden
            className="absolute inset-0 rounded-full border border-dashed border-aether-outline/40"
          />

          {/* Center home node */}
          <div className="absolute top-1/2 left-1/2 z-20 flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 glass-surface soft-float">
            <MaterialIcon name="home" className="text-4xl text-aether-mint" />
            <span className="absolute -bottom-1 -right-1">
              <HomePulse />
            </span>
          </div>

          {/* Members positioned on the ring perimeter */}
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
                  className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-white soft-float ${memberToneClass[member.tone]}`}
                >
                  <span className="text-xs font-medium">{member.initials}</span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mx-auto mt-24 max-w-xl text-lg font-light text-aether-text-muted">
          {homeAccountSection.body}
        </p>
      </div>
    </section>
  );
}
