import { FeatureTriad } from "@/components/marketing/feature-triad";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HomeAccountSection } from "@/components/marketing/home-account-section";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { Pricing } from "@/components/marketing/pricing";
import { ProductStory } from "@/components/marketing/product-story";
import { productStories } from "@/data/marketing";

export default function MarketingHomePage() {
  return (
    <>
      <MarketingNav />
      <Hero />
      <FeatureTriad />

      <section className="py-24">
        {productStories.map((story, idx) => (
          <ProductStory
            key={story.title}
            {...story}
            className={idx < productStories.length - 1 ? "mb-64" : "mb-32"}
          />
        ))}
      </section>

      <HomeAccountSection />
      <Pricing />
      <FinalCta />
      <MarketingFooter />
    </>
  );
}
