import Link from "next/link";
import { Check } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, cn } from "@honeydew/ui";
import { pricing } from "@/data/marketing";

interface PricingProps {
  readonly className?: string;
}

export function Pricing({ className }: PricingProps) {
  return (
    <section
      id="pricing"
      className={cn("py-32", className)}
    >
      <div className="mx-auto max-w-5xl px-6">
        <div className="mb-20 text-center">
          <h2 className="mb-4 font-serif text-4xl font-semibold text-foreground">
            {pricing.headline}
          </h2>
          <p className="font-sans text-muted-foreground">{pricing.subhead}</p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {pricing.tiers.map((tier) => (
            <Card
              key={tier.name}
              className={cn(
                "relative flex flex-col p-8",
                tier.recommended && "border-primary ring-1 ring-primary",
              )}
            >
              <CardHeader className="p-0 pb-6">
                {tier.recommended && (
                  <Badge variant="secondary" className="mb-3 w-fit">
                    Recommended
                  </Badge>
                )}
                <CardTitle className="font-serif text-2xl font-semibold text-foreground">
                  {tier.name}
                </CardTitle>
                <p className="font-sans text-sm text-muted-foreground">{tier.tagline}</p>
              </CardHeader>

              <CardContent className="flex flex-grow flex-col p-0">
                <div className="mb-8 font-sans text-4xl font-semibold text-foreground">
                  {tier.price}
                  {"priceSuffix" in tier && tier.priceSuffix && (
                    <span className="text-lg font-normal text-muted-foreground">
                      {tier.priceSuffix}
                    </span>
                  )}
                </div>

                <ul className="mb-10 flex flex-grow flex-col gap-3">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-3 font-sans text-sm text-foreground"
                    >
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  variant={tier.cta.variant === "filled" ? "default" : "outline"}
                  className="w-full"
                >
                  <Link href={tier.cta.href}>{tier.cta.label}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
