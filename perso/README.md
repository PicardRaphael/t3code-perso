# T3 Code Raphael

Version personnelle de [T3 Code](https://github.com/pingdotgg/t3code) pour Windows, à partir du fork MIT de [Melvynx](https://github.com/Melvynx/t3code-custom). La licence d'origine est dans `LICENSE`.

## Ce qui change

- L'interface de Melvynx, sans modification : barre latérale compacte, sous-chats, groupement par statut, icônes Phosphor, thème Claude Code. Le détail est dans `melvyn/README.md`.
- `perso/installer.mjs` : l'installateur Windows. Il copie le T3 Code officiel sans le modifier, y met notre interface et nomme le résultat « T3 Code Raphael ».
- `.agents/skills/maj-t3` : le skill de mise à jour, avec son script de vérification.
- `.agents/skills/t3-dev` : le skill pour apprendre, modifier ou optimiser le code.

Claude Code voit ces skills par `.claude/skills`, un lien symbolique d'upstream vers `.agents/skills`. Garde-le tel quel.

L'app est dans `%LOCALAPPDATA%\Programs\T3 Code Raphael`. Ses données sont dans `~/.t3-personal`, séparées de celles de l'app officielle. Ses mises à jour automatiques sont coupées. L'installateur ajoute aussi le skill `sous-chat` dans `~/.claude/skills` et `~/.codex/skills`, s'il n'y est pas déjà.

Branche de travail : `perso`. Dépôt personnel : `origin`, où seule `perso` est poussée. Remotes en lecture seule : `melvynx` et `upstream`. `melvyn/BASE` contient la version de T3 Code sur laquelle le dépôt est basé.

## Compiler

Depuis Git Bash, à la racine, avec la version de Node indiquée dans `package.json` (`engines.node`). Le Node global ne change pas.

```bash
NODE=$(sed -nE 's/^ *"node": *"([0-9.]+)".*/\1/p' package.json | head -1)
fnm exec --using="$NODE" "C:/Program Files/Git/bin/bash.exe" melvyn/build-web.sh
```

Résultat : `apps/web/dist/index.html`. Compte environ 5 minutes.

## Installer

1. `melvyn/BASE` doit être égal à la version du T3 Code officiel installé, sinon l'installateur refuse.
2. Ferme T3 Code Raphael.
3. Lance :

```bash
node perso/installer.mjs --local "$(cygpath -w "$PWD")"
```

Ne lance pas l'installateur sans `--local` : il installerait la version de Melvynx par-dessus la tienne. Les scripts `melvyn/install.sh`, `auto-update.sh` et `upgrade.sh` sont pour Mac.

Avec `--local`, le thème du dépôt remplace toujours `~/.t3-personal/userdata/themes/claude-code.json`. Pour le personnaliser, modifie `melvyn/themes/claude-code.json`.

## Mettre à jour

Mets d'abord à jour le T3 Code officiel, puis tape `/maj-t3` dans Claude Code, ouvert dans ce dépôt.

## Revenir en arrière

- **Annuler un changement d'interface** : `git revert <commit>`, puis recompile et réinstalle.
- **Annuler une mise à jour de T3 Code** : le skill copie l'app et les données dans `~/t3-raphael-sauvegardes/<date>` avant d'installer. Ferme l'app, puis remets `app` à la place de `%LOCALAPPDATA%\Programs\T3 Code Raphael`, et `donnees` à la place de `~/.t3-personal`. Les conversations créées depuis la sauvegarde sont perdues si tu remets les données.
- **Revenir au code d'avant** : `git switch sauvegarde/avant-<version>-<date>`. Cette branche ne se réinstalle que si l'app officielle a encore la même version que son `melvyn/BASE`. Sinon, utilise la copie de l'app.
- **Tout retirer** : `node perso/installer.mjs --desinstaller`. Les conversations restent dans `~/.t3-personal`, et le T3 Code officiel n'est pas touché.
