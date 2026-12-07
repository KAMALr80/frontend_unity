import { describe, expect, it } from "vitest";
import { brandFilterParams } from "./brandFilter";

describe("brandFilterParams", () => {
  it("asks for every brand when nothing limits the listing", () => {
    expect(brandFilterParams({})).toBeUndefined();
    expect(brandFilterParams({ featured: false, best_seller: false, on_sale: false })).toBeUndefined();
  });

  it("limits the brands to a category and sub-category", () => {
    expect(brandFilterParams({ category_id: 69, sub_category_id: 127 })).toEqual({ category_id: 69, sub_category_id: 127 });
  });

  it("limits the brands to the Featured, Best Sellers and Sale pages", () => {
    expect(brandFilterParams({ featured: true })).toEqual({ featured: 1 });
    expect(brandFilterParams({ best_seller: true })).toEqual({ best_seller: 1 });
    expect(brandFilterParams({ on_sale: true })).toEqual({ on_sale: 1 });
    expect(brandFilterParams({ on_sale: true, category_id: 5 })).toEqual({ category_id: 5, on_sale: 1 });
  });
});
