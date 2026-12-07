import { type ReactNode } from "react";
import { UtilityBar } from "./UtilityBar";
import { NavBar } from "./NavBar";
import { Footer } from "./Footer";
import { BackToTop } from "@/components/shared/BackToTop";

const PAGE_TOP_ID = "page-top";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    // Focusable (not in the Tab order) so "Back to top" can move keyboard focus to the start of the page.
    <div id={PAGE_TOP_ID} tabIndex={-1} className="flex min-h-screen flex-col bg-background text-foreground outline-none">
      <UtilityBar />
      <NavBar />
      {/* At least one screen tall: pages that load their content on the client would otherwise show the footer
          first and then push it down (layout shift). */}
      <main className="min-h-svh flex-1">{children}</main>
      <Footer />
      <BackToTop targetId={PAGE_TOP_ID} />
    </div>
  );
}
