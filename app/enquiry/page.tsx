import SiteHeader from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { EnquiryExperience } from "@/components/enquiry/EnquiryExperience";

export default function EnquiryPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#101D38]">
      <SiteHeader />
      <main className="min-w-0 w-full flex-1">
        <EnquiryExperience />
      </main>
      <SiteFooter />
    </div>
  );
}
