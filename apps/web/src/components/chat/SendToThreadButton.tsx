import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useGT } from "gt-react";
import { ForwardIcon } from "lucide-react";

import { openSendToThreadDialog } from "../SendToThreadDialog";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

/** Hands a whole reply, or with `block` one of its code blocks, to the agent of another thread. */
export function SendToThreadButton({
  source,
  reply,
  block = false,
}: {
  source: ScopedThreadRef;
  reply: string;
  block?: boolean;
}) {
  const gt = useGT();
  const label = block ? gt`Send only this block to another thread` : gt`Send to another thread`;
  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size={block ? "icon-xs" : "xs"}
          variant="ghost-muted"
          aria-label={label}
          onClick={() => openSendToThreadDialog({ source, reply, block })}
        />
      }
      label={label}
    >
      <ForwardIcon className="size-3" />
    </SharedTooltipTrigger>
  );
}
