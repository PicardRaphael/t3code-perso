import type { ServerProviderUsageWindow } from "@t3tools/contracts/providerUsageLimits";
import { expect, it } from "vite-plus/test";

import { ringPercent, usedPercentAt } from "./usageRing";

const now = Date.parse("2026-12-29T11:00:00.000Z");
const window = (
  id: string,
  usedPercent: number,
  resetsAt = "2026-12-29T12:00:00.000Z",
): ServerProviderUsageWindow => ({
  id,
  kind: id === "five_hour" ? "session" : "weekly",
  label: id,
  usedPercent,
  resetsAt,
});

it("follows the limit closest to blocking, without one model's own limit", () => {
  expect(ringPercent([window("five_hour", 14), window("seven_day", 3)], now)).toBe(14);
  expect(ringPercent([window("five_hour", 14), window("seven_day", 80)], now)).toBe(80);
  expect(ringPercent([window("five_hour", 14), window("seven_day_fable", 100)], now)).toBe(14);
});

it("empties a window once its reset has passed", () => {
  expect(usedPercentAt(window("five_hour", 90, "2026-12-29T10:59:00.000Z"), now)).toBe(0);
});
