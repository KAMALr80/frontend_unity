import { describe, expect, it } from "vitest";
import { NEWSLETTER_ERROR, checkNewsletterEmail, createSubmitGuard, newsletterReducer, subscribeToNewsletter, type NewsletterState } from "./newsletter";

describe("checkNewsletterEmail", () => {
  it("accepts a normal address and trims it", () => {
    expect(checkNewsletterEmail("  buyer@shop.example.com ")).toEqual({ ok: true, email: "buyer@shop.example.com" });
  });

  it("explains an empty or malformed address", () => {
    expect(checkNewsletterEmail("   ")).toEqual({ ok: false, error: "Enter your email address." });
    for (const bad of ["buyer", "buyer@", "@shop.com", "buyer@shop", "buyer@shop.", "buy er@shop.com", "a@b@c.com", `${"a".repeat(250)}@x.com`]) {
      expect(checkNewsletterEmail(bad)).toEqual({ ok: false, error: "Enter a valid email address, like name@example.com." });
    }
  });
});

describe("subscribeToNewsletter", () => {
  it("posts the address and reports success only when the server confirms it", async () => {
    const calls: unknown[] = [];
    const ok = async (url: string, body: { email: string }) => {
      calls.push([url, body]);
      return { data: { status: "subscribed" } };
    };
    expect(await subscribeToNewsletter("buyer@shop.com", ok)).toEqual({ status: "subscribed" });
    expect(calls).toEqual([["/newsletter/subscribe", { email: "buyer@shop.com" }]]);
    expect(await subscribeToNewsletter("buyer@shop.com", async () => ({ data: {} }))).toEqual({ status: "error", message: NEWSLETTER_ERROR });
  });

  it("shows the server's message for a rejected address or a storage failure, and neutral text otherwise", async () => {
    const failWith = (error: unknown) => async () => {
      throw error;
    };
    const invalid = { response: { status: 422, data: { message: "Enter a valid email address, like name@example.com." } } };
    const storage = { response: { status: 503, data: { message: "We couldn't save your email address just now. Please try again in a moment." } } };
    expect(await subscribeToNewsletter("x@y.co", failWith(invalid))).toEqual({ status: "error", message: invalid.response.data.message });
    expect(await subscribeToNewsletter("x@y.co", failWith(storage))).toEqual({ status: "error", message: storage.response.data.message });
    expect(await subscribeToNewsletter("x@y.co", failWith({ response: { status: 429 } }))).toEqual({
      status: "error",
      message: "Too many requests at once. Please wait a moment and try again.",
    });
    expect(await subscribeToNewsletter("x@y.co", failWith({ request: {} }))).toEqual({
      status: "error",
      message: "We couldn't reach the server. Check your connection and try again.",
    });
    expect(await subscribeToNewsletter("x@y.co", failWith({ response: { status: 500, data: { message: "SQLSTATE[HY000] secret" } } }))).toEqual({
      status: "error",
      message: NEWSLETTER_ERROR,
    });
  });
});

describe("newsletterReducer", () => {
  const idle: NewsletterState = { status: "idle" };

  it("goes submitting → the server's answer", () => {
    const submitting = newsletterReducer(idle, { type: "submit" });
    expect(submitting).toEqual({ status: "submitting" });
    expect(newsletterReducer(submitting, { type: "result", result: { status: "subscribed" } })).toEqual({ status: "subscribed" });
    expect(newsletterReducer(submitting, { type: "result", result: { status: "error", message: "Try again." } })).toEqual({ status: "error", message: "Try again." });
  });

  it("never shows success unless a request was in flight", () => {
    expect(newsletterReducer(idle, { type: "result", result: { status: "subscribed" } })).toBe(idle);
    const invalid: NewsletterState = { status: "invalid", error: "x" };
    expect(newsletterReducer(invalid, { type: "result", result: { status: "subscribed" } })).toBe(invalid);
  });

  it("shows a field error, cleared by typing; keeps a result message while typing", () => {
    const invalid = newsletterReducer(idle, { type: "invalid", error: "Enter your email address." });
    expect(invalid).toEqual({ status: "invalid", error: "Enter your email address." });
    expect(newsletterReducer(invalid, { type: "edit" })).toEqual(idle);
    const subscribed: NewsletterState = { status: "subscribed" };
    expect(newsletterReducer(subscribed, { type: "edit" })).toBe(subscribed);
  });
});

describe("createSubmitGuard", () => {
  it("drops a second submit while the first is in flight", async () => {
    const guard = createSubmitGuard();
    let calls = 0;
    let finish!: () => void;
    const first = guard.run(() => new Promise<string>((resolve) => { calls += 1; finish = () => resolve("done"); }));
    const second = await guard.run(async () => { calls += 1; return "second"; });

    expect(second).toBeUndefined();
    expect(guard.busy).toBe(true);
    finish();
    expect(await first).toBe("done");
    expect(guard.busy).toBe(false);
    expect(await guard.run(async () => { calls += 1; return "third"; })).toBe("third");
    expect(calls).toBe(2);
  });
});
