import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });

  it.each([
    ["just before midday, GMT", "2027-01-11T11:59:59.999Z", "2027-01-11"],
    ["exactly midday, GMT", "2027-01-11T12:00:00Z", "2027-01-12"],
    ["just before midday, BST", "2027-07-12T10:59:59.999Z", "2027-07-12"],
    ["exactly midday, BST", "2027-07-12T11:00:00Z", "2027-07-13"],
    ["UTC evening that is already the next UK day", "2027-07-01T23:30:00Z", "2027-07-02"],
    ["weekend when clocks go forward", "2027-03-27T12:00:00Z", "2027-03-29"],
    ["weekend when clocks go back", "2026-10-24T12:00:00Z", "2026-10-26"],
  ])("%s", (_name, approvedAt, expected) => {
    expect(nextDispatchDate(new Date(approvedAt))).toBe(expected);
  });

  it("does not dispatch on a closed day, even before midday", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"), ["2027-01-11"])).toBe("2027-01-12");
  });
  it("skips a Monday closure after Friday's cut-off", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"), ["2027-01-18"])).toBe("2027-01-19");
  });
});
