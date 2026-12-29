import { useGT } from "gt-react";
import { ShieldCheckIcon } from "lucide-react";

import { useResetAllRuntimeModes } from "../hooks/useResetRuntimeMode";
import { ITEM_ICON_CLASS, type CommandPaletteActionItem } from "./CommandPalette.logic";

/** Puts every thread above its project's default permission mode back in it. */
export function useRuntimeModeResetPaletteItem(): CommandPaletteActionItem {
  const gt = useGT();
  const resetAll = useResetAllRuntimeModes();
  return {
    kind: "action",
    value: "action:reset-runtime-modes",
    searchTerms: ["permission", "mode", "full access", "auto", "bypass", "reset", "default"],
    title: gt`Reset threads to their default permission mode`,
    icon: <ShieldCheckIcon className={ITEM_ICON_CLASS} />,
    run: resetAll,
  };
}
