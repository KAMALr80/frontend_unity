import type { Address, NewAddress } from "@/hooks/useAddresses";
import { countryName, isCountry, regionLabel, regionName, regionsFor } from "./regions";

/**
 * Logic shared by the checkout and account address forms (client reports #32, #33): starting values, changing
 * the country, checking a form before it is sent, and turning an API failure into messages under the fields.
 */

export type AddressFieldName =
  | "label" | "first_name" | "last_name" | "company" | "address_1" | "address_2"
  | "city" | "state" | "postcode" | "country" | "phone";

export type FieldErrors = Partial<Record<AddressFieldName, string>>;

const FIELDS: readonly AddressFieldName[] = ["label", "first_name", "last_name", "company", "address_1", "address_2", "city", "state", "postcode", "country", "phone"];

/** The business is in the US, so a new address starts there. */
export const DEFAULT_COUNTRY = "US";

/** Form values for a new address, or for editing a saved one (a US/Canadian state code becomes its full name). */
export function toFormValues(address?: Address | null): NewAddress {
  if (!address) {
    return { label: "", first_name: "", last_name: "", company: "", address_1: "", address_2: "", city: "", state: "", postcode: "", country: DEFAULT_COUNTRY, phone: "" };
  }
  const country = (address.country ?? "").trim().toUpperCase();
  return {
    label: address.label ?? "",
    first_name: address.first_name,
    last_name: address.last_name,
    company: address.company ?? "",
    address_1: address.address_1,
    address_2: address.address_2 ?? "",
    city: address.city,
    // A saved value that isn't on the list is kept, so the form can say what was saved and ask for a choice.
    state: regionName(country, address.state) ?? address.state ?? "",
    postcode: address.postcode,
    country,
    phone: address.phone ?? "",
    is_default: address.is_default,
  };
}

/** Changes the country: a state that doesn't belong to the new country is cleared. */
export function withCountry(form: NewAddress, country: string): NewAddress {
  const before = regionsFor(form.country);
  const after = regionsFor(country);
  let state = form.state ?? "";
  if (after) state = regionName(country, state) ?? "";
  else if (before) state = ""; // a US state or Canadian province means nothing for another country
  return { ...form, country, state };
}

/** Warnings to show as soon as a saved address is opened (a saved state that isn't on the list). */
export function savedValueWarnings(form: NewAddress): FieldErrors {
  const errors: FieldErrors = {};
  if (form.country && !isCountry(form.country)) errors.country = `“${form.country}” is not a country we recognise. Choose one from the list.`;
  if (regionsFor(form.country) && form.state && !regionName(form.country, form.state)) {
    errors.state = `“${form.state}” is not a ${form.country === "CA" ? "Canadian province or territory" : "US state"}. Choose one from the list.`;
  }
  return errors;
}

const REQUIRED: [AddressFieldName, string][] = [
  ["first_name", "Enter a first name."],
  ["last_name", "Enter a last name."],
  ["address_1", "Enter the street address."],
  ["city", "Enter a city."],
  ["postcode", "Enter a ZIP / postcode."],
];

/** Checks a form before sending it; the API applies the same rules (StoreAddressRequest / UpdateAddressRequest). */
export function validateAddress(form: NewAddress, { phoneRequired = false } = {}): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, message] of REQUIRED) if (!String(form[field] ?? "").trim()) errors[field] = message;
  if (!isCountry(form.country)) errors.country = "Choose a country from the list.";
  else if (regionsFor(form.country)) {
    if (!(form.state ?? "").trim()) errors.state = form.country === "CA" ? "Choose a province or territory." : "Choose a state.";
    else if (!regionName(form.country, form.state)) errors.state = `Choose a ${regionLabel(form.country).toLowerCase()} from the list.`;
  }
  if (phoneRequired && !(form.phone ?? "").trim()) errors.phone = "Enter a phone number (needed for billing).";
  if ((form.phone ?? "").length > 20) errors.phone = "The phone number can be up to 20 characters.";
  if ((form.postcode ?? "").length > 20) errors.postcode = "The ZIP / postcode can be up to 20 characters.";
  return errors;
}

export const NETWORK_ERROR = "We couldn't reach the server. Check your connection and try again; your details are still here.";
export const SERVER_ERROR = "Something went wrong on our side and the address was not saved. Please try again; your details are still here.";

/**
 * Splits a failed save into messages for the fields the API rejected (422 `errors.<field>`) and one general
 * message, used only when no field message applies (or for network / server failures).
 */
export function saveErrors(error: unknown): { fields: FieldErrors; general: string | null } {
  const e = error as { response?: { status?: number; data?: { message?: string; errors?: Record<string, string[] | string> } }; request?: unknown } | null;
  const response = e?.response;
  if (!response) return { fields: {}, general: NETWORK_ERROR };
  if (response.status === 422) {
    const fields: FieldErrors = {};
    for (const [key, value] of Object.entries(response.data?.errors ?? {})) {
      const message = Array.isArray(value) ? value[0] : value;
      if ((FIELDS as readonly string[]).includes(key) && message) fields[key as AddressFieldName] = message;
    }
    if (Object.keys(fields).length > 0) return { fields, general: null };
    return { fields, general: response.data?.message || "Please check the address details." };
  }
  if (response.status === 429) return { fields: {}, general: "Too many changes at once. Please wait a moment and try again." };
  if (response.status === 401) return { fields: {}, general: "Your session has ended. Please sign in again." };
  return { fields: {}, general: SERVER_ERROR };
}

/** "Canada" for the address card. */
export function countryLabel(code: string): string {
  return isCountry(code) ? countryName(code) : code;
}
