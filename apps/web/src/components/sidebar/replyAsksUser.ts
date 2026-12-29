/** Only the end of a reply counts: a question asked and answered further up is not for the user. */
const TAIL_PARAGRAPHS = 3;

/** Agents append this reminder to unrelated chats, so it says nothing about the chat itself. */
const STANDING_REMINDER =
  /(?:brain|cerveau|origin\/main).*(?:sync|fusion|merge|github)|(?:sync|fusion|merge).*(?:brain|cerveau|origin\/main)/iu;

const any = (...patterns: RegExp[]) =>
  new RegExp(patterns.map((pattern) => pattern.source).join("|"), "iu");

/** "À faire de ton côté : rien", "Nothing needed from you". */
const NOTHING_TO_DO = any(
  /(?:côté|à toi|(?:dois|reste à) faire)[\s*_:]*(?:rien|aucune)/u,
  /rien à faire|rien de ton côté/u,
  /nothing (?:else )?(?:is )?(?:needed|required|left|to do|for you)|no action (?:is )?(?:needed|required)/u,
);

// JavaScript's \b ignores accented letters, so French endings use an explicit lookahead.
const QUESTION = any(
  // A question, unless it only quotes one: « On y va ? ».
  /\?[*_]*(?:\s*$|\s+(?![\s»"”]))/u,
  // French: a direct request for an answer. « Dis-moi quand c'est mergé » is for later.
  /(?:^|[^\p{L}])(?:dis|confirme|réponds)-(?:le-)?moi(?!\p{L}|[\s*_]+(?:quand|dès|une fois|lorsque?)(?!\p{L}))/u,
  /(?:^|[^\p{L}])(?:dis|réponds|tape|écris) [*_]*[«"“]/u,
  /(?:j['’]attends|il me (?:manque|faut)|j['’]ai besoin de) (?:toujours |encore |juste )?(?:ton|ta|tes) (?:ok|go|accord|feu vert|aval|avis|validation|confirmation|réponses?|choix|décisions?|arbitrages?|retours?)(?!\p{L})/u,
  // English.
  /(?:(?:let me know|tell me)(?! (?:when|once|as soon as)(?!\p{L}))|waiting (?:for|on) you|up to you|i need your|needs? your|your (?:call|turn|go-ahead))(?!\p{L})/u,
  /(?:^|[^\p{L}])(?:reply|say|answer)(?: with)? [*_]*[«"“]/u,
);

/** Something for the user to do, with no question to answer: « Colle-moi ensuite les liens ». */
const ACTION = any(
  /(?:^|[\s*#])à (?:toi|faire de ton côté|toi de jouer)[\s*_]*(?::|de )/u,
  /ce (?:que tu dois|qu['’]il te (?:reste à|faut)) faire/u,
  /il (?:ne )?te reste (?:juste |encore |plus qu['’])?à /u,
  /(?:^|[^\p{L}])(?:donne|écris|envoie|montre|colle)-(?:le-)?moi(?!\p{L})/u,
  // Not « j'attends ton signal », which only says the agent is idle.
  /(?:j['’]attends que tu|(?:il me (?:manque|faut)|j['’]ai besoin (?:de|que)) (?:toujours |encore |juste )?(?:ton|ta|tes|tu))(?!\p{L})/u,
);

export type ReplyRequest = "question" | "action";

/** What a finished reply ends by asking of the user: an answer, something to do, or nothing. */
export function replyRequest(reply: string): ReplyRequest | null {
  const tail = reply
    .replace(/```[\s\S]*?```/gu, "")
    .split(/\n\s*\n/u)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .filter((line) => !STANDING_REMINDER.test(line))
        .join(" ")
        .trim(),
    )
    .filter((paragraph) => paragraph !== "")
    .slice(-TAIL_PARAGRAPHS);
  if (NOTHING_TO_DO.test(tail.join("\n"))) return null;
  if (tail.some((line) => QUESTION.test(line))) return "question";
  return tail.some((line) => ACTION.test(line)) ? "action" : null;
}
