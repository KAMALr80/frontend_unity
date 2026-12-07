import { describe, expect, it } from "vitest";
import {
  MAX_BRANDS,
  brandIdsFrom,
  clearFiltersQuery,
  hrefFor,
  readFilters,
  setParamQuery,
  toggleBrandQuery,
  toggleCategoryQuery,
} from "./browseFilters";

const q = (s: string) => new URLSearchParams(s);

describe("readFilters", () => {
  it("reads every filter from the URL", () => {
    expect(readFilters(q("page=3&in_stock=true&brand_id=7&brand_id=3&cat=93&sub_cat=5&search=%20raw%20"))).toEqual({
      page: 3, inStock: true, brandIds: [3, 7], catId: 93, subCatId: 5, search: "raw",
    });
  });
  it("ignores bad values instead of sending them on", () => {
    expect(readFilters(q("page=-2&brand_id=abc&brand_id=0&cat=x&sub_cat=1.5"))).toEqual({
      page: 1, inStock: false, brandIds: [], catId: undefined, subCatId: undefined, search: "",
    });
  });
  it("accepts brands repeated or as a comma list, once each, sorted", () => {
    expect(brandIdsFrom(q("brand_id=9,2&brand_id=2&brand_id=5"))).toEqual([2, 5, 9]);
  });
  it("keeps at most the API's number of brands", () => {
    const many = Array.from({ length: 60 }, (_, i) => `brand_id=${i + 1}`).join("&");
    expect(brandIdsFrom(q(many))).toHaveLength(MAX_BRANDS);
  });
});

describe("changing filters", () => {
  it("adds and removes a brand and goes back to page 1", () => {
    expect(toggleBrandQuery(q("brand_id=7&page=4&sort=newest"), 3)).toBe("sort=newest&brand_id=3&brand_id=7");
    expect(toggleBrandQuery(q("brand_id=3&brand_id=7&page=4"), 3)).toBe("brand_id=7");
  });
  it("choosing another category clears its sub-category and brands", () => {
    expect(toggleCategoryQuery(q("cat=1&sub_cat=2&brand_id=5&in_stock=true&page=2"), 9)).toBe("cat=9&in_stock=true");
    expect(toggleCategoryQuery(q("cat=9&brand_id=5"), 9)).toBe("");
  });
  it("a filter change resets the page, a page change keeps the rest", () => {
    expect(setParamQuery(q("page=3&brand_id=1"), "in_stock", "true")).toBe("brand_id=1&in_stock=true");
    expect(setParamQuery(q("brand_id=1"), "page", "2")).toBe("brand_id=1&page=2");
    expect(setParamQuery(q("sub_cat=4&page=2"), "sub_cat", null)).toBe("");
  });
  it("clear all keeps the search and the sort order", () => {
    expect(clearFiltersQuery(q("search=raw&sort=newest&brand_id=1&cat=2&sub_cat=3&in_stock=true&page=5"))).toBe("search=raw&sort=newest");
  });
  it("builds a link without a dangling ?", () => {
    expect(hrefFor("/shop", "")).toBe("/shop");
    expect(hrefFor("/shop", "cat=2")).toBe("/shop?cat=2");
  });
});
