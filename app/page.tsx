import SiteHeader from "@/components/site-header";
import { Hero } from "@/components/hero"
import { MarqueeBar } from "@/components/marquee-bar"
import { Programs } from "@/components/programs"
import { HowItWorks } from "@/components/how-it-works"
import { OurGoal } from "@/components/our-goal"
import { TrustedPartners } from "@/components/trusted-partners"
import { TestimonialsSection } from "@/components/testimonials-section"
import { SuccessStoriesCarousel } from "@/components/success-stories-carousel"
import { InternBotCta } from "@/components/internbot-cta"
import { FinalCta } from "@/components/final-cta"
import { SiteFooter } from "@/components/site-footer"
import { InternBotWidget } from "@/components/internbot-widget"
import { getPublishedSuccessStories } from "@/services/success-story.service"

export const dynamic = "force-dynamic";

export default async function Page() {
  let successStories: Awaited<ReturnType<typeof getPublishedSuccessStories>> = [];
  try {
    successStories = await getPublishedSuccessStories();
  } catch {
    successStories = [];
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <Hero />
        <MarqueeBar />
        <Programs />
        <HowItWorks />
        <OurGoal />
        <TrustedPartners />
        <TestimonialsSection />
        {successStories.length > 0 && (
          <SuccessStoriesCarousel initialStories={successStories} />
        )}
        <InternBotCta />
        <FinalCta />
      </main>
      <SiteFooter />
      <InternBotWidget />
    </div>
  )
}
