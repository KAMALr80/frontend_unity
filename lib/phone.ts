/**
 * Business phone numbers come from the CMS without a country code ("478-309-5330"). The country is taken from the
 * CMS address (its last line ends with the ISO country, e.g. "Centerville, GA, US 31028"), never assumed.
 * Only North American (NANP, +1) numbers get a code added; anything else is shown as entered.
 */

const NANP_COUNTRIES = new Set(["US", "USA", "UNITED STATES", "CA", "CANADA"]);

/** The country named in the address, as written (upper-cased), or null. */
export function addressCountry(address: string | null | undefined): string | null {
  if (!address) return null;
  const tokens = address
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean)
    .filter((token) => !/^\d[\d-]*$/.test(token)); // drop ZIP codes
  const last = tokens.at(-1) ?? null;
  if (last && NANP_COUNTRIES.has(last)) return last;
  if (/\bUNITED STATES\b/.test(address.toUpperCase())) return "UNITED STATES";
  return null;
}

export interface FormattedPhone {
  /** For display, e.g. "+1 478-309-5330". */
  display: string;
  /** For tel: links, e.g. "tel:+14783095330". */
  href: string;
}

export function formatPhone(phone: string | null | undefined, address?: string | null): FormattedPhone | null {
  const raw = phone?.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (raw.startsWith("+")) return { display: raw, href: `tel:+${digits}` };

  const country = addressCountry(address);
  if (country && NANP_COUNTRIES.has(country)) {
    if (digits.length === 10) return { display: `+1 ${raw}`, href: `tel:+1${digits}` };
    if (digits.length === 11 && digits.startsWith("1")) return { display: `+1 ${raw.replace(/^1[\s.-]*/, "")}`, href: `tel:+${digits}` };
  }

  // Unknown country: keep the number as entered.
  return { display: raw, href: `tel:${digits}` };
}
