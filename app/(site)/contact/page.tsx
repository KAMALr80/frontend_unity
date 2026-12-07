import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { StaticContentPage } from "@/components/shared/StaticContentPage";
import { getSiteSettings } from "@/lib/site";
import { formatPhone } from "@/lib/phone";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings();
  return {
    title: "Contact Us",
    description: `Contact ${site.site_name ?? "us"}: phone, email, address and business hours.`,
    alternates: { canonical: "/contact" },
  };
}

/** Splits "MONDAY: 09:00AM – 07:00PM" into day and time (same format as the footer). */
function splitHours(value: string) {
  const separator = value.indexOf(":");
  return separator === -1 ? { day: value, time: "" } : { day: value.slice(0, separator), time: value.slice(separator + 1).trim() };
}

/** Contact details from the CMS site settings (admin → Homepage → Site), the same values as the footer. */
export default async function ContactPage() {
  const site = await getSiteSettings();
  const phone = formatPhone(site.phone, site.address);
  const hours = site.business_hours ?? [];
  const directions = site.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.address.replace(/\s+/g, " "))}` : null;

  return (
    <StaticContentPage eyebrow="Contact us" title={`Contact ${site.site_name ?? "us"}`}>
      <p>Questions about products, availability, your account or an order? Reach our wholesale team through any of the options below.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        {phone && (
          <section className="border border-border p-5">
            <h2 className="flex items-center gap-2"><Phone size={18} className="text-primary" aria-hidden="true" /> Phone</h2>
            <p className="mt-2"><a href={phone.href}>{phone.display}</a></p>
          </section>
        )}
        {site.email && (
          <section className="border border-border p-5">
            <h2 className="flex items-center gap-2"><Mail size={18} className="text-primary" aria-hidden="true" /> Email</h2>
            <p className="mt-2 break-all"><a href={`mailto:${site.email}`}>{site.email}</a></p>
          </section>
        )}
        {site.address && (
          <section className="border border-border p-5">
            <h2 className="flex items-center gap-2"><MapPin size={18} className="text-primary" aria-hidden="true" /> Address</h2>
            <address className="mt-2 whitespace-pre-line not-italic">{site.address}</address>
            {directions && <p className="mt-2"><a href={directions} target="_blank" rel="noopener noreferrer">Get directions</a></p>}
          </section>
        )}
        {hours.length > 0 && (
          <section className="border border-border p-5">
            <h2 className="flex items-center gap-2"><Clock size={18} className="text-primary" aria-hidden="true" /> {site.business_hours_title || "Business hours"}</h2>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {hours.map((item) => {
                const row = splitHours(item);
                return (
                  <div key={item} className="contents">
                    <dt className="capitalize">{row.day.toLowerCase()}</dt>
                    <dd className="text-foreground">{row.time}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        )}
      </div>

      <p>
        Want to buy wholesale? <Link href="/register">Apply for a buyer account</Link>. Already a buyer?{" "}
        <Link href="/orders">See your orders</Link>.
      </p>
    </StaticContentPage>
  );
}
