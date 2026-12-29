import { describe, expect, it } from "vite-plus/test";

import { buildForwardedReply } from "./sendToThread";

describe("buildForwardedReply", () => {
  it("puts the note before the quoted reply", () => {
    expect(
      buildForwardedReply({
        note: " Check it. ",
        heading: "From A:",
        reply: "One\r\n\n```\nx\n```\n",
      }),
    ).toBe("Check it.\n\nFrom A:\n\n> One\n>\n> ```\n> x\n> ```");
  });

  it("sends the reply alone without a note", () => {
    expect(buildForwardedReply({ note: " ", heading: "From A:", reply: "One" })).toBe(
      "From A:\n\n> One",
    );
  });
});
