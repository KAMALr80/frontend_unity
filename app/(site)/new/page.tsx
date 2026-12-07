"use client";

import { Suspense } from "react";
import { BrowseLayout } from "@/components/browse/BrowseLayout";
import { PageHeader } from "@/components/shared/PageHeader";

/**
 * Newest products first. Categories and brands are filtered from the sidebar (as on the shop page); the page used to
 * pass every top-level category as "sub-category" pills, which rendered a wall of ~130 buttons above the list.
 */
export default function NewArrivalsPage() {
  return (
    <Suspense fallback={<PageHeader crumbs={[{ label: "New Arrivals" }]} title="New Arrivals" />}>
      <BrowseLayout crumbs={[{ label: "New Arrivals" }]} title="New Arrivals" defaultSort="newest" />
    </Suspense>
  );
}
