import { describe, expect, it } from "vitest";
import { negotiateLocale, isLocale } from "../config";

describe("negotiateLocale", () => {
  it("picks Kannada for a Kannada browser", () => expect(negotiateLocale("kn-IN,kn;q=0.9,en;q=0.8")).toBe("kn"));
  it("respects quality order", () => expect(negotiateLocale("en;q=0.5,hi;q=0.9")).toBe("hi"));
  it("falls back to English for unsupported languages", () => expect(negotiateLocale("ta-IN,ta")).toBe("en"));
  it("handles a missing header", () => expect(negotiateLocale(null)).toBe("en"));
  it("ignores q=0", () => expect(negotiateLocale("hi;q=0,kn;q=0.1")).toBe("kn"));
});

describe("isLocale", () => {
  it("accepts supported locales only", () => {
    expect(isLocale("kn")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
