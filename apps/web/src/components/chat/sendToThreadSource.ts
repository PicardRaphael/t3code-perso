import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { createContext } from "react";

/** The thread whose agent wrote the reply around a code block; null where nothing can be sent. */
export const SendToThreadSourceContext = createContext<ScopedThreadRef | null>(null);
