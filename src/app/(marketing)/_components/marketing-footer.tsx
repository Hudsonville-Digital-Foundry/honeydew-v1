import Image from "next/image"
import Link from "next/link"
import { CopyrightYear } from "./copyright-year"

const productLinks = [
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
]

const companyLinks = [
  { label: "About", href: "/about" },
]

export function MarketingFooter() {
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-3">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/">
              <Image src="/logo.png" alt="Honeydew" width={120} height={28} />
            </Link>
            <p className="mt-2 text-xs text-muted-foreground">
              Get it Honey Done.
            </p>
          </div>

          {/* Product */}
          <div>
            <h2 className="text-xs font-medium mb-3">Product</h2>
            <ul className="flex flex-col gap-2">
              {productLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h2 className="text-xs font-medium mb-3">Company</h2>
            <ul className="flex flex-col gap-2">
              {companyLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t pt-6 text-center text-xs text-muted-foreground">
          &copy; <CopyrightYear /> Honeydew. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
