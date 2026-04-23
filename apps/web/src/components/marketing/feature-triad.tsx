import { ClipboardList, BookOpen, Home, type LucideIcon } from "lucide-react";
import { Card, CardContent, cn } from "@honeydew/ui";
import { featureTriad } from "@/data/marketing";

const ICONS: Record<string, LucideIcon> = {
  ClipboardList,
  BookOpen,
  Home,
};

interface FeatureTriadProps {
  readonly className?: string;
}

export function FeatureTriad({ className }: FeatureTriadProps) {
  return (
    <section
      id="features"
      className={cn("mx-auto max-w-6xl px-6 py-24", className)}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {featureTriad.map((feature) => {
          const Icon = ICONS[feature.icon];
          return (
            <Card key={feature.title} className="flex flex-col gap-2 p-6">
              <CardContent className="flex flex-col gap-4 p-0">
                {Icon && <Icon className="h-6 w-6 text-primary" />}
                <h3 className="font-sans text-xl font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="font-sans text-sm leading-relaxed text-muted-foreground">
                  {feature.body}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
