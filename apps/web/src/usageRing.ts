import type {
  ServerProviderUsageWindow,
  UsageLimitsReport,
} from "@t3tools/contracts/providerUsageLimits";

type Account = UsageLimitsReport["accounts"][number];

/** Used percent now: a window whose reset has passed is empty until the next reading. */
export function usedPercentAt(
  window: Pick<ServerProviderUsageWindow, "usedPercent" | "resetsAt">,
  now: number,
): number {
  if (window.resetsAt !== undefined && Date.parse(window.resetsAt) <= now) return 0;
  return Math.round(Math.max(0, Math.min(100, window.usedPercent)));
}

/** The open thread's own account, or the first one that has readings. */
export function ringAccount(
  accounts: ReadonlyArray<Account>,
  instanceId: string | null,
): Account | null {
  const readable = accounts.filter((account) => account.limits.windows.length > 0);
  return readable.find((account) => account.instanceId === instanceId) ?? readable[0] ?? null;
}

/** How full the ring is: the limit closest to blocking. One model's own limit does not count. */
export function ringPercent(
  windows: ReadonlyArray<ServerProviderUsageWindow>,
  now: number,
): number {
  const shared = windows.filter((window) => !isModelWindow(window));
  return Math.max(
    0,
    ...(shared.length > 0 ? shared : windows).map((window) => usedPercentAt(window, now)),
  );
}

/** Claude names a model's own weekly limit after the model and gives it no plain weekly id. */
export function isModelWindow(window: ServerProviderUsageWindow): boolean {
  return (
    (window.modelIds?.length ?? 0) > 0 ||
    (window.id.startsWith("seven_day_") && window.kind === "weekly")
  );
}

export function usageTone(percent: number): "normal" | "warning" | "critical" {
  return percent >= 90 ? "critical" : percent >= 75 ? "warning" : "normal";
}
