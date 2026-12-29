---
name: maj-t3
description: Met à jour T3 Code Raphael vers la version stable de T3 Code officiel installée sur ce PC, en gardant nos ajouts. Lancement manuel uniquement.
disable-model-invocation: true
---

# Mettre à jour T3 Code Raphael

Dépôt : `t3code-perso`, branche `perso`, sous Windows. Utilise Git Bash et reste à la racine du dépôt.

Règles :

- Si une étape échoue, arrête-toi, n'installe rien et explique la cause avec l'extrait du log. Ne contourne pas.
- Ne pousse rien sans mon accord, voir l'étape 6. Ne lance jamais `melvyn/install.sh`, `melvyn/auto-update.sh` ni `melvyn/upgrade.sh`, ils sont pour Mac.
- Ne ferme jamais une application toi-même et ne change pas la version globale de Node.
- `perso` est aussi un dossier : dans les commandes Git, écris `refs/heads/perso` et termine par `--`.

## 1. Vérifier le départ

1. `git branch --show-current` doit donner `perso`, et `git status --porcelain` doit être vide. Sinon, montre les changements et arrête-toi.
2. Lis la version officielle installée, puis la dernière version stable publiée :

   ```bash
   powershell.exe -NoProfile -Command "(Get-Item \"\$env:LOCALAPPDATA\\Programs\\t3code\\T3 Code*.exe\").VersionInfo.ProductVersion"
   curl -fsS https://api.github.com/repos/pingdotgg/t3code/releases/latest | grep '"tag_name"'
   ```

   Windows ajoute un `.0` final : `0.1.18.0` veut dire `0.1.18`. Si l'app officielle est en retard, demande-moi de l'ouvrir et de la mettre à jour, puis arrête-toi. Si elle est ailleurs, demande-moi son dossier.

3. `TAG` vaut `v` suivi de la version installée. Il doit respecter `^v[0-9]+\.[0-9]+\.[0-9]+$` : jamais de nightly ni de preview.
4. Si `TAG` est égal à `melvyn/BASE`, dis-moi que tout est à jour et arrête-toi.

## 2. Sauvegarder et fusionner

```bash
TAG=vX.Y.Z
git fetch --no-tags upstream "refs/tags/$TAG:refs/tags/$TAG"
git branch "sauvegarde/avant-$TAG-$(date +%Y%m%d-%H%M)" refs/heads/perso
git merge --no-commit --no-ff "$TAG"
```

En cas de conflit :

- Lis `melvyn/README.md` et `perso/README.md`, puis compare avec `git diff "$(cat melvyn/BASE)" refs/heads/perso -- <fichier>` pour voir nos ajouts.
- Garde à la fois le nouveau comportement de T3 Code et nos ajouts. Si les deux sont incompatibles, montre-moi les deux versions et demande-moi de choisir.
- `pnpm-lock.yaml` : prends la version upstream (`git checkout --theirs`). Si un de nos ajouts change une dépendance, régénère-le avec le pnpm de `package.json`.
- Vérifie qu'il ne reste rien : `git diff --name-only --diff-filter=U` et `git diff --check`.

Vérifie que `.claude/skills` est resté un lien vers `.agents/skills` : `test -L .claude/skills`. S'il est devenu un fichier texte, les skills du projet disparaissent de Claude Code. Active alors le mode développeur de Windows, puis lance `git config core.symlinks true`, supprime ce fichier et restaure-le avec `git checkout -- .claude/skills`. Ne le remplace jamais par une copie, elle créerait des conflits.

Relis aussi les fichiers fusionnés sans conflit que nous modifions : une fusion propre peut quand même casser un ajout.

## 3. Compiler et vérifier

```bash
echo "$TAG" > melvyn/BASE
NODE=$(sed -nE 's/^ *"node": *"([0-9.]+)".*/\1/p' package.json | head -1)
fnm list | grep -q "v$NODE" || fnm install "$NODE"
fnm exec --using="$NODE" "C:/Program Files/Git/bin/bash.exe" melvyn/build-web.sh
fnm exec --using="$NODE" "C:/Program Files/Git/bin/bash.exe" .agents/skills/maj-t3/verifier.sh "$TAG"
```

La compilation prend environ 5 minutes, lance-la en arrière-plan. `apps/web/dist/index.html` doit exister et être récent.

`verifier.sh` lance le format, le lint, le typecheck et les tests des fichiers que nous modifions. Il tolère seulement les 2 erreurs de lint héritées de Melvynx, listées dans le script. Corrige avec le plus petit changement possible, puis relance la compilation et la vérification. Si tu n'y arrives pas, arrête-toi : explique, et propose `git merge --abort` sans le lancer.

## 4. Commiter et installer

1. `git status --short` ne doit montrer aucun fichier inattendu. Ajoute tout, corrections comprises, puis commite avec le Node du dépôt, dont le hook a besoin :

   ```bash
   git add -A
   fnm exec --using="$NODE" git commit -m "Passage à T3 Code $TAG"
   git status --porcelain
   ```

   La dernière commande ne doit rien afficher. Ne saute pas le hook. S'il échoue, corrige.

2. Demande-moi de fermer T3 Code Raphael et attends ma réponse. Vérifie ensuite :

   ```bash
   powershell.exe -NoProfile -Command "@(Get-Process 'T3 Code Raphael' -ErrorAction SilentlyContinue).Count"
   ```

   Le résultat doit être `0`.

3. L'installateur ne garde pas l'app précédente. Copie donc l'app et les données. Ne mets pas cette copie dans `AppData\Local\Programs`, l'installateur la prendrait pour l'app officielle.

   ```bash
   S="$HOME/t3-raphael-sauvegardes/$(date +%Y%m%d-%H%M)"
   mkdir -p "$S" && cp -r "$LOCALAPPDATA/Programs/T3 Code Raphael" "$S/app" && cp -r "$HOME/.t3-personal" "$S/donnees"
   ```

4. Installe : `node perso/installer.mjs --local "$(cygpath -w "$PWD")"`. La sortie doit contenir `Termine.`. S'il s'arrête sur `main.cjs a change`, l'app en place n'a pas été touchée : explique ce qui a changé et arrête-toi.

## 5. Rendre compte

Dis-moi la version installée, les conflits réglés, le résultat des contrôles, la branche et le dossier de sauvegarde, et ce que je dois vérifier dans l'app. Signale les anciennes sauvegardes (plus de 1 Go chacune) sans les supprimer.

## 6. Proposer de pousser

Seulement si la mise à jour est installée et que tout a réussi. Montre `git log --oneline origin/perso..refs/heads/perso --first-parent`, demande-moi si tu peux pousser `perso` vers `origin`, et attends mon accord. Ensuite :

```bash
git push --no-follow-tags origin refs/heads/perso:refs/heads/perso
```

Seulement cette branche, sans tag et sans forcer. Si le push est refusé, arrête-toi et explique. Le push reste désactivé sur `melvynx` et `upstream`.
