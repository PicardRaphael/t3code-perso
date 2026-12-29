import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useGT, useMessages } from "gt-react";

import { useResetThreadRuntimeMode } from "../../hooks/useResetRuntimeMode";
import {
  canResetRuntimeMode,
  isRuntimeModeResetBlocked,
  resolveRuntimeModeReset,
} from "../../runtimeModeReset";
import { providersIgnoringCheckedAtAtom, serverEnvironment } from "../../state/server";
import type { SidebarThreadSummary } from "../../types";
import { runtimeModeConfig } from "../chat/runtimeModeConfig";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

/** Marks a thread whose permission mode is above its project's default, and puts it back. */
export function ThreadRuntimeModeBadge(props: {
  thread: SidebarThreadSummary;
  canOperate: boolean;
}) {
  const { thread } = props;
  const gt = useGT();
  const resolveMessage = useMessages();
  const reset = useResetThreadRuntimeMode();
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(thread.environmentId));
  const target = useAtomValue(
    serverEnvironment.settingsValueAtom(thread.environmentId),
    (settings) => resolveRuntimeModeReset(thread, settings, providers),
  );
  if (target === null || !canResetRuntimeMode(thread.source)) return null;

  const mode = resolveMessage(runtimeModeConfig[thread.runtimeMode].label);
  const defaultMode = resolveMessage(runtimeModeConfig[target].label);
  const label = gt`${{ mode }}, above the project's default (${{ defaultMode }})`;
  const Icon = runtimeModeConfig[thread.runtimeMode].icon;
  const icon = <Icon aria-hidden className="size-3 shrink-0" />;
  const testId = `sidebar-runtime-mode-${thread.id}`;

  if (!props.canOperate || isRuntimeModeResetBlocked(thread)) {
    return (
      <SharedTooltipTrigger
        render={
          <span
            role="img"
            aria-label={label}
            data-testid={testId}
            className="inline-flex shrink-0 items-center text-warning-foreground/70"
          />
        }
        label={label}
      >
        {icon}
      </SharedTooltipTrigger>
    );
  }
  return (
    <Menu>
      <SharedTooltipTrigger
        render={
          <MenuTrigger
            render={
              <button
                type="button"
                aria-label={label}
                data-testid={testId}
                onClick={(event) => event.stopPropagation()}
                onDoubleClick={(event) => event.stopPropagation()}
                className="inline-flex shrink-0 cursor-pointer items-center rounded-sm text-warning-foreground/70 outline-none transition-colors hover:text-warning-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              />
            }
          />
        }
        label={label}
      >
        {icon}
      </SharedTooltipTrigger>
      <MenuPopup side="bottom" align="end">
        <MenuItem
          onClick={(event) => {
            event.stopPropagation();
            void reset({ ref: scopeThreadRef(thread.environmentId, thread.id), mode: target });
          }}
        >
          {gt`Reset to ${{ defaultMode }}`}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
