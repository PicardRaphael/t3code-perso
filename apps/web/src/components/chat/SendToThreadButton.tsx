import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useGT } from "gt-react";
import { ForwardIcon } from "lucide-react";

import { openSendToThreadDialog } from "../SendToThreadDialog";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

/** Under an agent's reply: hands the whole reply to the agent of another thread. */
export function SendToThreadButton(props: { source: ScopedThreadRef; reply: string }) {
  const gt = useGT();
  const label = gt`Send to another thread`;
  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size="xs"
          variant="ghost-muted"
          aria-label={label}
          onClick={() => openSendToThreadDialog(props)}
        />
      }
      label={label}
    >
      <ForwardIcon className="size-3" />
    </SharedTooltipTrigger>
  );
}
