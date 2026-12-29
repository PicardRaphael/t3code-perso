---
name: t3-dev
description: Apprendre, modifier ou optimiser le code de T3 Code Raphael dans ce dépôt. À utiliser pour « explique-moi cette partie de T3 Code », « ajoute » ou « change » quelque chose dans l'interface, « c'est lent », « optimise ». Pas pour passer à une nouvelle version de T3 Code, voir maj-t3.
---

# Développer T3 Code Raphael

`AGENTS.md` donne les règles du dépôt, et sa table « Internal docs by area » indique le fichier de `docs/internals` à lire pour chaque zone. Lis-les au lieu de deviner. Les règles ci-dessous passent avant, car cette version est personnelle.

## Règles de cette version

- **Peu de conflits.** Mets notre code dans de nouveaux fichiers. Dans un fichier d'upstream, ajoute seulement le branchement nécessaire, sans renommer, déplacer ni reformater.
- **Web et bureau Windows seulement.** Ignore les demandes de parité mobile d'`AGENTS.md`.
- **Ce qui arrive dans l'app.** L'installateur remplace seulement l'interface (`apps/web` et les `packages` qu'elle utilise). Le serveur et Electron restent ceux de l'app officielle. Si une demande exige de changer `apps/server` ou `apps/desktop`, dis-le avant de coder.
- **Textes.** Traduis au moins en anglais et en français, selon `docs/internals/14_i18n.md`. Génère les catalogues avec la commande ci-dessous, puis traduis dans `fr.json`. Ne lance jamais `gt generate` sans le formatage : il réécrit 370 000 lignes.
- **Données de test.** N'utilise jamais `~/.t3` ni `~/.t3-personal`, même en copie. Ce dépôt est un clone simple : sans `--home-dir`, le serveur de dev écrit dans `~/.t3/dev`.
- **Suivi.** Note chaque ajout dans `perso/README.md`, section « Ce qui change ».
- Ne commite et ne pousse que si je le demande.

## Apprendre

Ne modifie rien. Explique simplement : à quoi sert cette partie, le trajet d'une action concrète de bout en bout, les fichiers concernés avec leurs lignes, puis un piège à connaître. Vérifie dans le code avant d'affirmer.

## Modifier

1. Lis la doc interne de la zone et cherche si la fonction existe déjà.
2. Propose un plan court : fichiers créés, fichiers d'upstream touchés, risque de conflit. Attends mon accord.
3. Code.
4. Lance le typecheck et les tests touchés, avec les commandes ci-dessous. Corrige jusqu'à ce que tout passe.
5. Vérifie l'interface avec le skill `test-t3-app`, sur le serveur de dev isolé. Il a besoin du panneau Browser, donc d'une session ouverte dans T3 Code. S'il est absent, dis-le et donne-moi la liste de ce que je dois regarder.
6. Propose l'installation et attends mon accord. Compile avec `melvyn/build-web.sh`, demande-moi de fermer T3 Code Raphael, puis lance `node perso/installer.mjs --local "$(cygpath -w "$PWD")"`.

## Optimiser

1. Mesure d'abord, avec le cas lent réel. Les outils sont dans `docs/internals/16_performance-regressions.md`. Note la commande, les chiffres et leur variation sur plusieurs essais.
2. Change une seule chose.
3. Mesure à nouveau, avec la même commande et dans les mêmes conditions.
4. Si le gain ne dépasse pas la variation entre essais, annule ce changement et dis-le. Sinon, donne les chiffres avant et après, puis reprends à l'étape 4 de « Modifier ».

## Commandes

Git Bash, à la racine. `vp` n'est pas installé globalement et le Node global ne convient pas.

```bash
NODE=$(sed -nE 's/^ *"node": *"([0-9.]+)".*/\1/p' package.json | head -1)
B="C:/Program Files/Git/bin/bash.exe"

# Typecheck, lint et tests de nos fichiers, nouveaux compris
fnm exec --using="$NODE" "$B" .agents/skills/maj-t3/verifier.sh "$(cat melvyn/BASE)"

# Catalogues de traduction
fnm exec --using="$NODE" "$B" -c 'cd apps/web && node_modules/.bin/gt generate && cd ../.. && node_modules/.bin/vp fmt apps/web/src/i18n/translations'

# Paquets du serveur de dev, une fois puis après chaque mise à jour
PNPM=$(sed -nE 's/.*"packageManager": *"([^"+]+).*/\1/p' package.json)
CI=true fnm exec --using="$NODE" npx.cmd -y "$PNPM" install --frozen-lockfile --filter . \
  --filter "@t3tools/web..." --filter "@t3tools/oxlint-plugin-t3code..." --filter "t3..." --filter "@t3tools/scripts..."

# Serveur de dev isolé, en arrière-plan. Attends la ligne pairingUrl
fnm exec --using="$NODE" "$B" -c 'PATH="$PWD/node_modules/.bin:$PATH" node scripts/dev-runner.ts dev --home-dir "$(cygpath -w "$PWD")\\.t3" --no-seed'
```

Arrête seulement le serveur que tu as lancé. Ensuite, regarde `git diff pnpm-lock.yaml` : ce lancement peut y ajouter `@pnpm/exe`. Si c'est le seul changement, restaure le fichier avec `git checkout -- pnpm-lock.yaml`.
