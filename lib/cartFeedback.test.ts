import { describe, expect, it, vi } from "vitest";
import { addedMessage, confirmCartChange } from "./cartFeedback";

function fakeToast() {
  return { success: vi.fn(), error: vi.fn(), info: vi.fn() };
}

describe("confirmCartChange", () => {
  it("confirms a successful change", () => {
    const toast = fakeToast();
    confirmCartChange(toast, { ok: true }, "Lighter added to your cart.");
    expect(toast.success).toHaveBeenCalledWith("Lighter added to your cart.");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("shows server notices that came with a successful change", () => {
    const toast = fakeToast();
    confirmCartChange(toast, { ok: true, notices: ["Lighter: quantity limited to 4."] }, "Lighter added to your cart.");
    expect(toast.info).toHaveBeenCalledWith("Lighter: quantity limited to 4.");
  });

  it("reports the server's reason instead of a success when the change failed", () => {
    const toast = fakeToast();
    confirmCartChange(toast, { ok: false, message: "This product is out of stock." }, "Lighter added to your cart.");
    expect(toast.error).toHaveBeenCalledWith("This product is out of stock.");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("falls back to a neutral message when the failure has no reason", () => {
    const toast = fakeToast();
    confirmCartChange(toast, { ok: false }, "x");
    expect(toast.error).toHaveBeenCalledWith("Your cart could not be updated. Please try again.");
  });
});

describe("addedMessage", () => {
  it("names a single product and counts several", () => {
    expect(addedMessage(["Lighter"])).toBe("Lighter added to your cart.");
    expect(addedMessage(["A", "B", "C"])).toBe("3 products added to your cart.");
  });
});
