import { describe, expect, it } from "vitest";
import { addressCountry, formatPhone } from "./phone";

const US_ADDRESS = "939 Carl Vinson Pkwy\r\nCenterville, GA, US 31028";

describe("addressCountry", () => {
  it("reads the country from the end of the CMS address, ignoring the ZIP", () => {
    expect(addressCountry(US_ADDRESS)).toBe("US");
    expect(addressCountry("1 Main St, Toronto, ON, CANADA")).toBe("CANADA");
    expect(addressCountry("10 High St, Leeds, UK")).toBeNull();
    expect(addressCountry(null)).toBeNull();
  });
});

describe("formatPhone", () => {
  it("adds +1 to a 10-digit number when the business address is in the US", () => {
    expect(formatPhone("478-309-5330", US_ADDRESS)).toEqual({ display: "+1 478-309-5330", href: "tel:+14783095330" });
  });

  it("does not add a second code to an 11-digit number starting with 1", () => {
    expect(formatPhone("1-478-309-5330", US_ADDRESS)).toEqual({ display: "+1 478-309-5330", href: "tel:+14783095330" });
  });

  it("keeps a number that already has a country code", () => {
    expect(formatPhone("+44 20 7946 0958", US_ADDRESS)).toEqual({ display: "+44 20 7946 0958", href: "tel:+442079460958" });
  });

  it("does not guess a code when the country is unknown", () => {
    expect(formatPhone("478-309-5330", "Somewhere")).toEqual({ display: "478-309-5330", href: "tel:4783095330" });
    expect(formatPhone("478-309-5330")).toEqual({ display: "478-309-5330", href: "tel:4783095330" });
  });

  it("returns null for an empty value", () => {
    expect(formatPhone("", US_ADDRESS)).toBeNull();
    expect(formatPhone(undefined)).toBeNull();
  });
});
