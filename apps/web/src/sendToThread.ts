import { PROVIDER_SEND_TURN_MAX_INPUT_CHARS } from "@t3tools/contracts/chatAttachment";

/**
 * The message another thread's agent receives: the user's note first, as the instruction, then the
 * reply quoted under `heading`, so the agent does not read the reply as the user's own words.
 */
export function buildForwardedReply(input: {
  readonly note: string;
  readonly heading: string;
  readonly reply: string;
}): string {
  const quoted = input.reply
    .trim()
    .split(/\r?\n/u)
    .map((line) => (line === "" ? ">" : `> ${line}`))
    .join("\n");
  const forwarded = `${input.heading}\n\n${quoted}`;
  const note = input.note.trim();
  return note === "" ? forwarded : `${note}\n\n${forwarded}`;
}

/** A block meant for pasting is the user's message itself, so it goes without heading or quote. */
export function buildPastedBlock(input: { readonly note: string; readonly block: string }): string {
  const block = input.block.trimEnd();
  const note = input.note.trim();
  return note === "" ? block : `${note}\n\n${block}`;
}

export function isForwardedReplyTooLong(text: string): boolean {
  return text.length > PROVIDER_SEND_TURN_MAX_INPUT_CHARS;
}
