import { CA_PROVINCES, COUNTRY_CODES, US_STATES } from "./regions.data";

/**
 * Countries and states for address forms (client report #32). Mirrors the API (app/Support/Regions.php): the
 * country is sent as an ISO-2 code; for the US and Canada the state/province comes from a list and is sent by
 * full name, which the ERP expects; other countries keep a free-text region.
 */

/** Listed first: where nearly every Unity customer is. */
const PRIORITY = ["US", "CA"] as const;

let names: Intl.DisplayNames | null = null;

/** Readable name for an ISO-2 code ("CA" → "Canada"); the code itself if the browser has no name for it. */
export function countryName(code: string): string {
  try {
    names ??= new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

export function isCountry(code: string | null | undefined): boolean {
  return !!code && COUNTRY_CODES.includes(code);
}

let options: { code: string; name: string }[] | null = null;

/** US and Canada first, then every other country by name. */
export function countryOptions(): { code: string; name: string }[] {
  if (!options) {
    const rest = COUNTRY_CODES.filter((code) => !(PRIORITY as readonly string[]).includes(code))
      .map((code) => ({ code, name: countryName(code) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    options = [...PRIORITY.map((code) => ({ code, name: countryName(code) })), ...rest];
  }
  return options;
}

/** [code, full name] pairs for countries with a fixed list (US, Canada); null for free text. */
export function regionsFor(country: string | null | undefined): readonly (readonly [string, string])[] | null {
  if (country === "US") return US_STATES;
  if (country === "CA") return CA_PROVINCES;
  return null;
}

/** The full name for a state/province given by code or name in any case ("ga" → "Georgia"), or null. */
export function regionName(country: string | null | undefined, value: string | null | undefined): string | null {
  const list = regionsFor(country);
  const wanted = (value ?? "").trim().toLowerCase();
  if (!list || !wanted) return null;
  return list.find(([code, name]) => code.toLowerCase() === wanted || name.toLowerCase() === wanted)?.[1] ?? null;
}

/** Label for the region field of a country. */
export function regionLabel(country: string | null | undefined): string {
  if (country === "US") return "State";
  if (country === "CA") return "Province / territory";
  return "State / region";
}
