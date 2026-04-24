import { Card, CardContent, cn } from "@honeydew/ui";
import { Check } from "lucide-react";

interface ProductStoryProps {
  readonly title: string;
  readonly headline: string;
  readonly body: string;
  readonly bullets?: readonly string[];
  readonly imagePosition: "left" | "right";
  readonly className?: string;
}

export function ProductStory({
  title,
  headline,
  body,
  bullets,
  imagePosition,
  className,
}: ProductStoryProps) {
  const textOnLeft = imagePosition === "right";

  return (
    <div
      className={cn(
        "mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 md:grid-cols-2",
        className,
      )}
    >
      <div className={cn("flex flex-col gap-6", textOnLeft ? "order-2 md:order-1" : "order-2")}>
        <span className="font-serif text-sm font-semibold uppercase tracking-widest text-primary">
          {title}
        </span>
        <h2 className="font-serif text-4xl font-semibold leading-tight text-foreground">
          {headline}
        </h2>
        <p className="font-sans text-lg leading-relaxed text-muted-foreground">{body}</p>
        {bullets && (
          <ul className="flex flex-col gap-3">
            {bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-center gap-3 font-sans text-sm text-foreground"
              >
                <Check className="h-4 w-4 shrink-0 text-primary" />
                {bullet}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={cn("relative", textOnLeft ? "order-1 md:order-2" : "order-1")}>
        <Card className="overflow-hidden">
          <CardContent className="flex flex-col gap-3 p-8">
            <div className="h-3 w-2/3 rounded-full bg-primary/25" />
            <div className="h-3 w-1/2 rounded-full bg-primary/15" />
            <div className="mt-2 h-2 w-full rounded-full bg-muted-foreground/15" />
            <div className="h-2 w-5/6 rounded-full bg-muted-foreground/15" />
            <div className="h-2 w-3/4 rounded-full bg-muted-foreground/10" />
            <div className="mt-4 flex gap-2">
              <div className="h-6 w-20 rounded-full bg-primary/20" />
              <div className="h-6 w-16 rounded-full bg-accent/40" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
