import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { settlePromise, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import { ArrowUpRightIcon, CalendarClockIcon, ShapesIcon } from "lucide-react";

import { ensureLocalApi } from "../../localApi";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebarMobile } from "../ui/sidebar";

// Only claude.ai can list them: it needs the browser's own sign-in.
const ARTIFACTS_URL = "https://claude.ai/artifacts";

/** Shortcuts under the search field: Claude artifacts and scheduled tasks. */
export function SidebarQuickLinks() {
  const gt = useGT();
  const resolveMessage = useMessages();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const openArtifacts = async () => {
    const result = await settlePromise(() => ensureLocalApi().shell.openExternal(ARTIFACTS_URL));
    if (result._tag !== "Failure") return;
    toastManager.add(
      stackedThreadToast({
        type: "error",
        title: gt`Unable to open link.`,
        description: thrownErrorMessage(squashAtomCommandFailure(result), resolveMessage),
      }),
    );
  };
  return (
    <SidebarMenu className="mt-1">
      <SidebarMenuItem>
        <SidebarMenuButton
          data-testid="sidebar-artifacts"
          onClick={() => void openArtifacts()}
          className="group/artifacts"
        >
          <ShapesIcon />
          <span className="min-w-0 flex-1 truncate">
            <T>Artifacts</T>
          </span>
          <ArrowUpRightIcon
            aria-hidden
            className="opacity-0 group-hover/artifacts:opacity-60 group-focus-visible/artifacts:opacity-60"
          />
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton
          data-testid="sidebar-scheduled-tasks"
          onClick={() => {
            if (isMobile) setOpenMobile(false);
            void navigate({ to: "/settings/scheduled-tasks" });
          }}
        >
          <CalendarClockIcon />
          <span className="min-w-0 flex-1 truncate">
            <T>Scheduled tasks</T>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
