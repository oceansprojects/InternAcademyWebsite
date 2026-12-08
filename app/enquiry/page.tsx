import SiteHeader from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { EnquiryExperience } from "@/components/enquiry/EnquiryExperience";

export default function EnquiryPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">
        <EnquiryExperience />
      </main>
      <SiteFooter />
    </div>
  );
}
