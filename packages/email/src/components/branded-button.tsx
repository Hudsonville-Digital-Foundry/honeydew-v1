import { Button } from "@react-email/components";
import type { ReactNode } from "react";
import { brand, fontStack } from "../theme";

type BrandedButtonProps = {
  href: string;
  children: ReactNode;
};

export function BrandedButton({ href, children }: BrandedButtonProps) {
  return (
    <Button
      href={href}
      style={{
        display: "inline-block",
        backgroundColor: brand.primary,
        color: brand.primaryForeground,
        textDecoration: "none",
        fontSize: 14,
        fontWeight: 600,
        padding: "12px 28px",
        borderRadius: 9999,
        fontFamily: fontStack,
      }}
    >
      {children}
    </Button>
  );
}
