import { describe, expect, it } from "vite-plus/test";

import { buildForwardedReply, buildPastedBlock } from "./sendToThread";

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

describe("buildPastedBlock", () => {
  it("sends the block as it is, after the note", () => {
    expect(buildPastedBlock({ note: "", block: "  Yes.\n- One\n" })).toBe("  Yes.\n- One");
    expect(buildPastedBlock({ note: " Now. ", block: "Yes.\n" })).toBe("Now.\n\nYes.");
  });
});
