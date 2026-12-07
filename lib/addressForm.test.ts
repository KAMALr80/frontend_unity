import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, SERVER_ERROR, saveErrors, savedValueWarnings, toFormValues, validateAddress, withCountry } from "./addressForm";
import { countryOptions, regionName } from "./regions";
import type { Address } from "@/hooks/useAddresses";

const saved = (over: Partial<Address> = {}): Address => ({
  id: 1, first_name: "Jane", last_name: "Doe", address_1: "939 Carl Vinson Pkwy", city: "Centerville",
  state: "GA", postcode: "31028", country: "US", phone: "4783095330", ...over,
});

describe("regions", () => {
  it("lists the US and Canada first and every country once", () => {
    const list = countryOptions();
    expect(list.slice(0, 2).map((c) => c.code)).toEqual(["US", "CA"]);
    expect(list).toHaveLength(249);
    expect(new Set(list.map((c) => c.code)).size).toBe(249);
  });
  it("matches a state by code or name in any case", () => {
    expect(regionName("US", "ga")).toBe("Georgia");
    expect(regionName("US", " Georgia ")).toBe("Georgia");
    expect(regionName("CA", "on")).toBe("Ontario");
    expect(regionName("CA", "Georgia")).toBeNull();
    expect(regionName("GB", "London")).toBeNull();
  });
});

describe("address form values", () => {
  it("opens a saved address with the full state name and keeps unknown values to explain them", () => {
    expect(toFormValues(saved()).state).toBe("Georgia");
    const legacy = toFormValues(saved({ state: "test" }));
    expect(legacy.state).toBe("test");
    expect(savedValueWarnings(legacy).state).toMatch(/“test” is not a US state/);
    expect(savedValueWarnings(toFormValues(saved())).state).toBeUndefined();
  });
  it("starts a new address in the US", () => {
    expect(toFormValues().country).toBe("US");
  });
  it("clears a state that doesn't belong to the new country", () => {
    const us = toFormValues(saved());
    expect(withCountry(us, "CA").state).toBe("");
    expect(withCountry(us, "GB").state).toBe("");
    expect(withCountry({ ...us, country: "GB", state: "Kent" }, "IE").state).toBe("Kent");
    expect(withCountry({ ...us, country: "GB", state: "ontario" }, "CA").state).toBe("Ontario");
  });
});

describe("validateAddress", () => {
  it("accepts a complete US or Canadian address", () => {
    expect(validateAddress(toFormValues(saved()), { phoneRequired: true })).toEqual({});
    expect(validateAddress({ ...toFormValues(saved()), country: "CA", state: "Ontario" })).toEqual({});
  });
  it("names each missing field", () => {
    const errors = validateAddress({ ...toFormValues(saved()), address_1: " ", city: "", state: "", postcode: "", phone: "" }, { phoneRequired: true });
    expect(Object.keys(errors).sort()).toEqual(["address_1", "city", "phone", "postcode", "state"]);
  });
  it("rejects a country name and a state from another country", () => {
    expect(validateAddress({ ...toFormValues(saved()), country: "CANADA" }).country).toBe("Choose a country from the list.");
    expect(validateAddress({ ...toFormValues(saved()), country: "CA", state: "Georgia" }).state).toMatch(/province/);
  });
  it("lets other countries have any region or none", () => {
    expect(validateAddress({ ...toFormValues(saved()), country: "GB", state: "" })).toEqual({});
  });
});

describe("saveErrors", () => {
  it("puts each 422 field error under its field and shows no general message", () => {
    const error = { response: { status: 422, data: { message: "The city field is required. (and 1 more error)", errors: { city: ["The city field is required."], postcode: ["Too long."] } } } };
    expect(saveErrors(error)).toEqual({ fields: { city: "The city field is required.", postcode: "Too long." }, general: null });
  });
  it("falls back to the server message when no field matches", () => {
    expect(saveErrors({ response: { status: 422, data: { message: "Address limit reached." } } })).toEqual({ fields: {}, general: "Address limit reached." });
  });
  it("tells a lost connection from a server failure", () => {
    expect(saveErrors({ request: {} }).general).toBe(NETWORK_ERROR);
    expect(saveErrors({ response: { status: 500, data: {} } }).general).toBe(SERVER_ERROR);
  });
});
