import { secondTick } from "@t3tools/client-runtime/clock";

import { cn } from "~/lib/utils";
import { visibleClock } from "~/lib/visibleClock";

const DEGREES_PER_SECOND = 45;

/** Advances with the shared second tick instead of a running animation, since a wait can last hours. */
function turnEverySecond(ring: SVGSVGElement | null) {
  if (!ring) return;
  let turns = 0;
  return visibleClock(secondTick, ring.ownerDocument.defaultView ?? window).subscribe(() => {
    turns += 1;
    ring.style.rotate = `${turns * DEGREES_PER_SECOND}deg`;
  });
}

/** Says that something runs, never how far it is: background work reports no progress. */
export function WaitRing({ tone }: { readonly tone: "ci" | "neutral" }) {
  return (
    <svg
      ref={turnEverySecond}
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      strokeWidth={2}
      className="transition-[rotate] duration-300 ease-out motion-reduce:transition-none"
    >
      <circle cx={8} cy={8} r={6.5} className="stroke-border" />
      <path
        d="M8 1.5A6.5 6.5 0 0 1 14.5 8"
        strokeLinecap="round"
        className={cn(tone === "ci" ? "stroke-info" : "stroke-muted-foreground")}
      />
    </svg>
  );
}
