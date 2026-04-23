import { cn } from "@honeydew/ui";
import { footer } from "@/data/marketing";

interface MarketingFooterProps {
  readonly className?: string;
}

export function MarketingFooter({ className }: MarketingFooterProps) {
  return (
    <footer className={cn("pb-12 pt-24", className)}>
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-12 px-8 text-xs md:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
          <div className="font-serif text-base font-semibold text-foreground">
            {footer.brand}
          </div>
          <p className="max-w-[200px] font-sans text-muted-foreground">
            {footer.tagline}
          </p>
        </div>

        {footer.columns.map((column) => (
          <div key={column.title} className="flex flex-col gap-3">
            <span className="mb-2 font-sans font-semibold text-foreground">
              {column.title}
            </span>
            {column.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="font-sans text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </div>

      <div className="mx-auto mt-16 max-w-7xl border-t border-border px-8 pt-8">
        <p className="font-sans text-xs text-muted-foreground">
          {footer.copyright}
        </p>
      </div>
    </footer>
  );
}
