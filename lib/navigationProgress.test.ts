import { describe, expect, it } from "vitest";
import { isInternalNavigation } from "./navigationProgress";

const here = "https://shop.example/shop?page=2";
const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
const link = (href: string, extra: Partial<{ target: string | null; download: boolean }> = {}) => ({ href, target: null, download: false, ...extra });

describe("isInternalNavigation", () => {
  it("starts for another page or another query on this site", () => {
    expect(isInternalNavigation(click, link("https://shop.example/product/41"), here)).toBe(true);
    expect(isInternalNavigation(click, link("https://shop.example/shop?page=3"), here)).toBe(true);
    expect(isInternalNavigation(click, link("https://shop.example/shop"), here)).toBe(true);
  });

  it("ignores the same page and #links on it", () => {
    expect(isInternalNavigation(click, link("https://shop.example/shop?page=2"), here)).toBe(false);
    expect(isInternalNavigation(click, link("https://shop.example/shop?page=2#reviews"), here)).toBe(false);
  });

  it("ignores other sites, mailto and tel", () => {
    expect(isInternalNavigation(click, link("https://maps.google.com/?q=x"), here)).toBe(false);
    expect(isInternalNavigation(click, link("mailto:a@b.test"), here)).toBe(false);
    expect(isInternalNavigation(click, link("tel:+14783095330"), here)).toBe(false);
  });

  it("ignores new tabs, downloads and modified or non-primary clicks", () => {
    expect(isInternalNavigation(click, link("https://shop.example/x", { target: "_blank" }), here)).toBe(false);
    expect(isInternalNavigation(click, link("https://shop.example/x", { download: true }), here)).toBe(false);
    expect(isInternalNavigation({ ...click, ctrlKey: true }, link("https://shop.example/x"), here)).toBe(false);
    expect(isInternalNavigation({ ...click, metaKey: true }, link("https://shop.example/x"), here)).toBe(false);
    expect(isInternalNavigation({ ...click, button: 1 }, link("https://shop.example/x"), here)).toBe(false);
    expect(isInternalNavigation(click, link("https://shop.example/x", { target: "_self" }), here)).toBe(true);
  });
});
