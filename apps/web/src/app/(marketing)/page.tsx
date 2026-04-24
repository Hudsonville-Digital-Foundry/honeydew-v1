import { EntityLinking } from "@/components/marketing/entity-linking";
import { FeatureTriad } from "@/components/marketing/feature-triad";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HomeAccountSection } from "@/components/marketing/home-account-section";
import { KnowledgeTease } from "@/components/marketing/knowledge-tease";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { Pricing } from "@/components/marketing/pricing";

export default function MarketingHomePage() {
  return (
    <>
      <MarketingNav />
      <Hero />
      <FeatureTriad />
      <EntityLinking />
      <HomeAccountSection />
      <KnowledgeTease />
      <Pricing />
      <FinalCta />
      <MarketingFooter />
    </>
  );
}
