import { describe, expect, it } from "vite-plus/test";

import { claudeProjectFolder, parseAgentColor, parseAgentName } from "./claudeAgentFiles";

describe("claude agent files", () => {
  it("names the project folder as Claude Code does", () => {
    expect(claudeProjectFolder("C:\\Users\\a.b_c\\neot-v2\\neo_ia")).toBe(
      "C--Users-a-b-c-neot-v2-neo-ia",
    );
  });

  it("reads the agent's name, and nothing from a file still being written", () => {
    expect(parseAgentName('{"agentType":"architect-deep","description":"Plan"}')).toBe(
      "architect-deep",
    );
    expect(parseAgentName('{"agentTy')).toBeNull();
    expect(parseAgentName('{"description":"Plan"}')).toBeNull();
  });

  it("reads the color from the front matter only", () => {
    expect(parseAgentColor("---\r\nname: dev\r\ncolor: green\r\n---\r\nBody")).toBe("green");
    expect(parseAgentColor('---\nname: dev\ncolor: "Orange"\n---\n')).toBe("orange");
    expect(parseAgentColor("---\nname: dev\n---\ncolor: red")).toBeNull();
    expect(parseAgentColor("---\ncolor: teal\n---\n")).toBeNull();
  });
});
