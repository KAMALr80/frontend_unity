import { describe, expect, it } from "vitest";
import { otherBrandProducts } from "./relatedProducts";
import type { Product } from "@/hooks/useProducts";

const p = (id: number): Product => ({ id, name: `P${id}` } as Product);

describe("otherBrandProducts", () => {
  it("leaves out the product on the page and repeats", () => {
    expect(otherBrandProducts([p(1), p(2), p(2), p(3)], { id: 2, parent_id: null }).map((x) => x.id)).toEqual([1, 3]);
  });
  it("leaves out the group of a variation too", () => {
    expect(otherBrandProducts([p(10), p(11), p(12)], { id: 99, parent_id: 10 }).map((x) => x.id)).toEqual([11, 12]);
  });
  it("keeps at most the limit, and is empty when the brand has nothing else", () => {
    expect(otherBrandProducts([1, 2, 3, 4, 5].map(p), { id: 9 }, 3)).toHaveLength(3);
    expect(otherBrandProducts([p(5)], { id: 5 })).toEqual([]);
  });
});
