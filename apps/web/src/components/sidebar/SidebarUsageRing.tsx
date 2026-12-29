import { useAtomValue } from "@effect/atom-react";
import { refreshUsageLimits } from "@t3tools/client-runtime/state/usage";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type {
  ServerProviderUsageWindow,
  UsageLimitsReport,
  UsageLimitSourceSnapshots,
} from "@t3tools/contracts/providerUsageLimits";
import { collectProviderUsageLimits } from "@t3tools/shared/usageLimits";
import { useNavigate, useParams } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { ArrowRightIcon } from "lucide-react";
import { useState } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { usePrimarySettings } from "../../hooks/useSettings";
import { useFormattingLocale } from "../../i18n/I18nProvider";
import { cn } from "../../lib/utils";
import { useQuietThreadShellSelector } from "../../state/entities";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { environmentPresentations } from "../../state/presentation";
import { providersIgnoringCheckedAtAtom, serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { resolveThreadRouteRef } from "../../threadRoutes";
import { resolveHour12 } from "../../timestampFormat";
import { isModelWindow, ringAccount, ringPercent, usageTone, usedPercentAt } from "../../usageRing";
import { providerClients } from "../settings/providerDriverMeta";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { SidebarMenuButton, SidebarMenuItem, useSidebarMobile } from "../ui/sidebar";

type Account = UsageLimitsReport["accounts"][number];

const NO_SOURCES: UsageLimitSourceSnapshots = [];
const RADIUS = 6.5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const STROKE = {
  normal: "stroke-info",
  warning: "stroke-warning",
  critical: "stroke-destructive",
} as const;
const FILL = { normal: "bg-info", warning: "bg-warning", critical: "bg-destructive" } as const;

/** How much of the plan is used, beside Settings. Opens the detail of each limit. */
export function SidebarUsageRing() {
  const threadRef = useParams({ strict: false, select: (params) => resolveThreadRouteRef(params) });
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const environmentId = threadRef?.environmentId ?? primaryEnvironmentId;
  const instanceId = useQuietThreadShellSelector(
    threadRef,
    (thread) => thread?.providerInstanceId ?? null,
  );
  return environmentId === null ? null : (
    <UsageRing environmentId={environmentId} instanceId={instanceId} />
  );
}

function UsageRing(props: { environmentId: EnvironmentId; instanceId: string | null }) {
  const { environmentId, instanceId } = props;
  const gt = useGT();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const [open, setOpen] = useState(false);
  const now = Date.parse(useNowMinute());
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(environmentId));
  const sources = useAtomValue(
    environmentPresentations.presentationAtom(environmentId),
    (presentation) => presentation?.serverConfig?.usageLimitSources ?? NO_SOURCES,
  );
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    reportFailure: false,
  });

  // A thread on a provider without limits still shows the first plan that has some.
  const candidates = [
    ...providers.filter((provider) => provider.instanceId === instanceId),
    ...providers.filter((provider) => provider.enabled && provider.instanceId !== instanceId),
  ];
  let accounts: ReadonlyArray<Account> = [];
  for (const { instanceId: candidate } of candidates) {
    const report = collectProviderUsageLimits(candidate, providers, sources, now);
    accounts = report?.accounts.filter((account) => account.limits.windows.length > 0) ?? [];
    if (accounts.length > 0) break;
  }
  const shown = ringAccount(accounts, instanceId);
  if (shown === null) return null;

  const percent = ringPercent(shown.limits.windows, now);
  const label = gt`Usage limits: ${{ percent }}% used`;
  const ordered = [shown, ...accounts.filter((account) => account.id !== shown.id)];

  return (
    <SidebarMenuItem className="min-w-0 *:max-w-full">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) return;
          void refreshUsageLimits(
            environmentId,
            () => refreshProviders({ environmentId, input: { limitsOnly: true, fresh: false } }),
            true,
          );
        }}
      >
        <SharedTooltipTrigger
          render={
            <PopoverTrigger
              render={
                <SidebarMenuButton
                  aria-label={label}
                  data-testid="sidebar-usage-ring"
                  size="icon"
                />
              }
            />
          }
          label={label}
        >
          <svg aria-hidden viewBox="0 0 16 16" fill="none" className="-rotate-90">
            <circle cx="8" cy="8" r={RADIUS} strokeWidth="2.5" className="stroke-foreground/15" />
            {percent > 0 ? (
              <circle
                cx="8"
                cy="8"
                r={RADIUS}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={`${(CIRCUMFERENCE * percent) / 100} ${CIRCUMFERENCE}`}
                className={STROKE[usageTone(percent)]}
              />
            ) : null}
          </svg>
        </SharedTooltipTrigger>
        <PopoverPopup side="top" align="start" width="lg">
          <div className="flex flex-col gap-4">
            {ordered.map((account, index) => (
              <section key={account.id} className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 truncate text-muted-foreground">
                    {index === 0 ? gt`Your usage limits` : null}
                    {index === 0 ? " · " : null}
                    {accountName(account, ordered.length > 1)}
                  </span>
                  {index === 0 ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      className="ms-auto shrink-0"
                      onClick={() => {
                        setOpen(false);
                        if (isMobile) setOpenMobile(false);
                        void navigate({ to: "/usage" });
                      }}
                    >
                      <T>See all</T>
                      <ArrowRightIcon />
                    </Button>
                  ) : null}
                </div>
                {account.limits.windows.map((window) => (
                  <UsageWindow key={window.id} window={window} now={now} />
                ))}
              </section>
            ))}
          </div>
        </PopoverPopup>
      </Popover>
    </SidebarMenuItem>
  );
}

/** The plan alone for one account. Several need their name, or two rows would look the same. */
function accountName(account: Account, several: boolean): string {
  const name =
    account.displayName?.trim() ||
    (account.instanceId === undefined
      ? account.label
      : (providerClients.get(account.driver)?.label ?? String(account.driver)));
  // Claude spells the plan out, as in "Claude Team Subscription".
  const plan = account.plan?.replace(/^claude\s+|\s+subscription$/gi, "");
  if (!plan) return name;
  return several ? `${name} · ${plan}` : plan;
}

/** The time alone today, else the day too, short enough to share a line with the limit's name. */
function formatReset(at: Date, now: Date, locale: string | undefined, hour12: boolean): string {
  return new Intl.DateTimeFormat(locale, {
    ...(at.toDateString() === now.toDateString() ? {} : { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
    hour12,
  }).format(at);
}

function UsageWindow({ window, now }: { window: ServerProviderUsageWindow; now: number }) {
  const gt = useGT();
  const locale = useFormattingLocale();
  const timestampFormat = usePrimarySettings((settings) => settings.timestampFormat);
  const percent = usedPercentAt(window, now);
  const resetsAt =
    window.resetsAt !== undefined && Date.parse(window.resetsAt) > now
      ? formatReset(
          new Date(window.resetsAt),
          new Date(now),
          locale,
          resolveHour12(timestampFormat),
        )
      : null;
  const label =
    window.kind === "session" && window.windowDurationMins === 300
      ? gt`5-hour limit`
      : window.kind !== "weekly"
        ? window.label
        : isModelWindow(window)
          ? gt`Weekly · ${{ model: window.label }}`
          : gt`Weekly · all models`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="ms-auto text-muted-foreground tabular-nums">
          {resetsAt === null ? null : gt`Resets ${{ resetsAt }}`}
          <span className="ms-2">{gt`${{ percent }}%`}</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 overflow-hidden rounded-full bg-foreground/10"
      >
        <div
          className={cn("h-full rounded-full", FILL[usageTone(percent)])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
