import { featureTriad } from "@/data/marketing";
import { MaterialIcon } from "./material-icon";

interface FeatureTriadProps {
  readonly className?: string;
}

export function FeatureTriad({ className }: FeatureTriadProps) {
  return (
    <section
      id="features"
      className={`mx-auto max-w-6xl px-6 py-32 ${className ?? ""}`}
    >
      <div className="grid grid-cols-1 gap-16 md:grid-cols-3 md:gap-24">
        {featureTriad.map((feature) => (
          <div key={feature.title} className="flex flex-col gap-4">
            <MaterialIcon name={feature.icon} className="text-2xl text-aether-mint" />
            <h3 className="text-xl font-light text-aether-text tight-tracking">
              {feature.title}
            </h3>
            <p className="text-sm leading-relaxed font-light text-aether-text-muted">
              {feature.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
