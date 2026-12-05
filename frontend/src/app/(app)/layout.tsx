import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { OciRetryBanner } from "@/features/system/components/oci-retry-banner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <Topbar />
        <OciRetryBanner />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
