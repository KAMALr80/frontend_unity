import { describe, expect, it } from "vitest";
import { parseList, toggleInList } from "./compare";
import { loginUrlFor, readIntent } from "./authIntent";

describe("compare list", () => {
  it("adds, removes and never duplicates", () => {
    expect(toggleInList([], 5)).toEqual({ list: [5], result: "added" });
    expect(toggleInList([5, 6], 5)).toEqual({ list: [6], result: "removed" });
  });
  it("refuses a fifth product and leaves the list unchanged", () => {
    expect(toggleInList([1, 2, 3, 4], 9)).toEqual({ list: [1, 2, 3, 4], result: "full" });
    expect(toggleInList([1, 2, 3, 4], 2).result).toBe("removed");
  });
  it("reads only valid stored ids", () => {
    expect(parseList('[3,3,"x",-1,4.5,7,8,9,10]')).toEqual([3, 7, 8, 9]);
    expect(parseList("not json")).toEqual([]);
    expect(parseList(null)).toEqual([]);
  });
});

describe("sign-in intent", () => {
  it("returns to the same page with the action to finish", () => {
    expect(loginUrlFor("/product/41", "wishlist")).toBe(`/login?returnTo=${encodeURIComponent("/product/41?intent=wishlist")}`);
    expect(decodeURIComponent(loginUrlFor("/product/41?x=1", "compare").split("returnTo=")[1])).toBe("/product/41?x=1&intent=compare");
  });
  it("only accepts known actions", () => {
    expect(readIntent("?intent=compare")).toBe("compare");
    expect(readIntent("?intent=delete-account")).toBeNull();
    expect(readIntent("")).toBeNull();
  });
});
