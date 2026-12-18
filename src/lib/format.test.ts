import { describe, expect, it } from "vitest";

import {
  formatCount,
  formatDuration,
  formatTotalDuration,
  formatVideoDuration,
  parseIsoDuration,
  pluralize,
} from "./format";

describe("parseIsoDuration", () => {
  it("parses hours, minutes and seconds", () => {
    expect(parseIsoDuration("PT1H2M3S")).toBe(3723);
    expect(parseIsoDuration("PT8M15S")).toBe(495);
    expect(parseIsoDuration("P1DT2H")).toBe(93_600);
  });

  it("handles missing or malformed values safely", () => {
    expect(parseIsoDuration(undefined)).toBe(0);
    expect(parseIsoDuration("")).toBe(0);
    expect(parseIsoDuration("not-a-duration")).toBe(0);
  });
});

describe("duration formatters", () => {
  it("formats mm:ss and h:mm:ss", () => {
    expect(formatDuration(95)).toBe("1:35");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(formatDuration(-10)).toBe("0:00");
  });

  it("formats video durations and hides unknown ones", () => {
    expect(formatVideoDuration("PT12M")).toBe("12:00");
    expect(formatVideoDuration("")).toBe("");
  });

  it("formats human totals", () => {
    expect(formatTotalDuration(0)).toBe("—");
    expect(formatTotalDuration(48 * 60)).toBe("48 min");
    expect(formatTotalDuration(2 * 3600)).toBe("2 h");
    expect(formatTotalDuration(2 * 3600 + 34 * 60)).toBe("2 h 34 min");
  });
});

describe("misc formatters", () => {
  it("formats compact counts", () => {
    expect(formatCount(31823)).toContain("31");
  });

  it("pluralizes in Spanish", () => {
    expect(pluralize(1, "vídeo", "vídeos")).toBe("1 vídeo");
    expect(pluralize(2, "vídeo", "vídeos")).toBe("2 vídeos");
  });
});
