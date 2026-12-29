import { describe, expect, it } from "vite-plus/test";

import { replyRequest } from "./replyAsksUser";

describe("replyRequest", () => {
  it.each([
    "All tests pass.\n\nShould I push it?",
    "**Do I apply the same colors to the long video?** They were shot in the same room.",
    "The build is ready. Let me know which version you prefer.",
    'It is ready locally. Reply "Go" and I publish it.',
    "C'est prêt.\n\n**À toi :** compare les deux, puis dis-moi laquelle on garde.",
    "**Ce que tu dois faire**\n1. Regarde la page.\n2. Réponds « Go ».",
    "Pour lancer, il me manque toujours ton OK sur le budget.",
    "Les deux versions sont prêtes. J'attends ton choix.",
    "Dis-moi si je fusionne.",
  ])("sees a question in %j", (reply) => {
    expect(replyRequest(reply)).toBe("question");
  });

  it.each([
    "**À faire de ton côté :** clique sur la prochaine notification.",
    "Écris-moi « fait » et je vérifierai qu'il ne reste rien.",
    "Le reste me convient.\n\nColle-moi ensuite les liens. Je relirai les tickets.",
    "**Reste à faire de ton côté** : faire contrôler IA-680, puis me donner le feu vert.",
    "Il te reste à regarder cette maquette dans son fil.",
    "J'attends que tu ouvres la PR.",
  ])("sees something to do, not a question, in %j", (reply) => {
    expect(replyRequest(reply)).toBe("action");
  });

  it.each([
    "Pushed to main. All 12 tests pass.",
    "Everything is live. Nothing needed from you.",
    "C'est en ligne.\n\n**À faire de ton côté :** rien.",
    "Installé et vérifié. Tu n’as rien à faire.",
    "J'attends ton signal. Reviens me voir à l'un de ces moments :\n\n- **IA-681 :** la PR est ouverte.",
    "Dis-moi quand la PR est ouverte et je lance l'analyse complète.",
    "The analysis is ready to run. Let me know when the PR is open.",
    "I renamed the section « Ready to start? » to « Pricing ».",
    "See https://example.com/a?b=c for the log.",
    "Done.\n\n```ts\nconst ok = ready ? 1 : 2;\n```",
    "Should I use Redis?\n\nI checked: no.\n\nThe cache stays in memory.\n\nTests pass.\n\nDone.",
    "C'est en ligne.\n\nTon brain n'est plus synchronisé avec GitHub : dis-moi si je fusionne.",
  ])("sees no request in %j", (reply) => {
    expect(replyRequest(reply)).toBeNull();
  });
});
