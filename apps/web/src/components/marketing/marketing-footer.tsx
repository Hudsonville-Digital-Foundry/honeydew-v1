import { footer } from "@/data/marketing";

interface MarketingFooterProps {
  readonly className?: string;
}

export function MarketingFooter({ className }: MarketingFooterProps) {
  return (
    <footer className={`pb-12 pt-24 ${className ?? ""}`}>
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-12 px-8 text-xs font-light tracking-wide md:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
          <div className="text-base font-normal tracking-tight text-aether-text">
            {footer.brand}
          </div>
          <p className="max-w-[200px] text-aether-text-muted">{footer.tagline}</p>
        </div>

        {footer.columns.map((column) => (
          <div key={column.title} className="flex flex-col gap-3">
            <span className="mb-2 font-medium text-aether-text">{column.title}</span>
            {column.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-aether-text-muted transition-colors hover:text-aether-forest"
              >
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </div>
      <div className="mx-auto mt-24 max-w-7xl px-8">
        <p className="text-[10px] tracking-widest text-aether-text-muted uppercase">
          {footer.copyright}
        </p>
      </div>
    </footer>
  );
}
