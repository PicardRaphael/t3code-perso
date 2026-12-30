import { use, type ReactNode } from "react";

import { SendToThreadSourceContext } from "./sendToThreadSource";
import { TimelineRowCtx } from "./timelineRowContext";

/** Lets the code blocks of an agent's reply be sent alone to another thread. */
export function CodeBlockSendSource({ children }: { children: ReactNode }) {
  const ctx = use(TimelineRowCtx);
  // Absent in the guest view, like the send button under the reply.
  return (
    <SendToThreadSourceContext value={ctx.onForkFromRun ? ctx.threadRef : null}>
      {children}
    </SendToThreadSourceContext>
  );
}
