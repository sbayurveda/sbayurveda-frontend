import { describe, it, expect } from "vitest";
import { activeSeasonal } from "./seasonalBanners";

describe("seasonal banners", () => {
  it("shows the New Year banner from 1 to 4 January IST", () => {
    expect(activeSeasonal(new Date("2027-01-01T00:00:00+05:30"))).toHaveLength(1);
    expect(activeSeasonal(new Date("2027-01-04T23:59:00+05:30"))).toHaveLength(1);
  });
  it("is gone before and after that", () => {
    expect(activeSeasonal(new Date("2026-12-31T23:59:00+05:30"))).toHaveLength(0);
    expect(activeSeasonal(new Date("2027-01-05T00:00:00+05:30"))).toHaveLength(0);
  });
});
