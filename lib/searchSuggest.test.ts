import { describe, expect, it } from "vitest";
import { MAX_SUGGEST_LENGTH, moveActive, narrowSuggestions, searchHref, suggestTerm, type Suggestion } from "./searchSuggest";

describe("suggestTerm", () => {
  it("asks only from two characters, with spaces tidied", () => {
    expect(suggestTerm("")).toBeNull();
    expect(suggestTerm(" r ")).toBeNull();
    expect(suggestTerm("  raw   cones ")).toBe("raw cones");
    expect(suggestTerm("ra")).toBe("ra");
  });
  it("never sends more than the API accepts", () => {
    expect(suggestTerm("a".repeat(150))).toHaveLength(MAX_SUGGEST_LENGTH);
  });
});

describe("moveActive", () => {
  it("moves down and up through the options and wraps", () => {
    expect(moveActive(-1, 3, "ArrowDown")).toBe(0);
    expect(moveActive(2, 3, "ArrowDown")).toBe(0);
    expect(moveActive(-1, 3, "ArrowUp")).toBe(2);
    expect(moveActive(0, 3, "ArrowUp")).toBe(2);
    expect(moveActive(1, 3, "ArrowUp")).toBe(0);
  });
  it("has nothing to highlight without options", () => {
    expect(moveActive(0, 0, "ArrowDown")).toBe(-1);
  });
});

describe("searchHref", () => {
  it("keeps the existing /shop?search= link", () => {
    expect(searchHref(" raw & co ")).toBe("/shop?search=raw%20%26%20co");
  });
});

describe("narrowSuggestions", () => {
  const item = (id: number, name: string, sku: string | null = null, brand: string | null = null): Suggestion => ({ id, name, sku, brand, image: null });
  const raw = [item(1, "RAW CLASSIC CONES 1 1/4", "RW100", "RAW"), item(2, "RAW BLACK PAPERS", "RW200", "RAW"), item(3, "ZIG ZAG RAW STYLE", "ZZ1", "ZIG ZAG")];

  it("narrows the earlier list as the text gets longer", () => {
    expect(narrowSuggestions(raw, "raw cones").map((s) => s.id)).toEqual([1]);
    expect(narrowSuggestions(raw, "raw").map((s) => s.id)).toEqual([1, 2, 3]);
  });

  it("matches the SKU and the brand too, ignoring case", () => {
    expect(narrowSuggestions(raw, "rw200").map((s) => s.id)).toEqual([2]);
    expect(narrowSuggestions(raw, "zig").map((s) => s.id)).toEqual([3]);
  });

  it("keeps nothing from an earlier, different search", () => {
    expect(narrowSuggestions(raw, "bic")).toEqual([]);
    expect(narrowSuggestions([], "raw")).toEqual([]);
    expect(narrowSuggestions(raw, "")).toEqual([]);
  });
});
