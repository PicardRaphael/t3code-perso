# T3 Code Raphael

Version personnelle de [T3 Code](https://github.com/pingdotgg/t3code) pour Windows, à partir du fork MIT de [Melvynx](https://github.com/Melvynx/t3code-custom). La licence d'origine est dans `LICENSE`.

## Ce qui change

- L'interface de Melvynx : barre latérale compacte, sous-chats, groupement par statut, icônes Phosphor, thème Claude Code. Le détail est dans `melvyn/README.md`.
- `perso/installer.mjs` : l'installateur Windows. Il copie le T3 Code officiel sans le modifier, y met notre interface et nomme le résultat « T3 Code Raphael ».
- Mode d’autorisation : un bouclier dans la barre latérale marque les fils au-dessus du mode par défaut de leur projet, avec un clic pour les y remettre. La palette de commandes a une action pour tous les fils à la fois. Elle ne fait que baisser les droits.
- Limites d’utilisation : une roue à côté des Paramètres se remplit avec la limite la plus entamée du compte ouvert. Un clic montre chaque limite et son heure de réinitialisation.
- Raccourcis sous la recherche : « Artefacts » ouvre `claude.ai/artifacts` dans le navigateur, « Tâches planifiées » ouvre la page de T3 Code.
- Statuts dans l’affichage par projet : chaque projet trie ses fils (attend une réponse, à relire, en cours, terminé). Une question posée en texte simple par l’agent compte comme une attente, y compris pour la pastille d’un projet replié. Un parent replié porte la pastille de ses sous-chats.
- « Envoyer à un autre fil », sous chaque réponse : choix du fil dans la liste des projets, note facultative. Si le fil travaille, le message attend la fin de son tour.
- Même bouton en haut de chaque bloc de code d'une réponse : seul le texte du bloc part, comme un copier-coller.
- « Archiver (n) » dans le menu de plusieurs fils sélectionnés, juste avant « Supprimer ». Les fils en cours de travail sont ignorés, et « Annuler » les restaure tous.
- Survol d'une pastille de statut dans la vue par projets : une infobulle explique ce qu'elle veut dire. Le bouton d'archivage n'y apparaît plus au survol, il reste dans le clic droit. Vaut aussi pour le point d'un projet replié.
- Pastille « ? » quand la dernière réponse pose une question, et pastille « personne » quand elle laisse seulement une action à faire (« Colle-moi les liens »). C'est deviné d'après le texte.
- Tâches de fond en bas du chat : une carte avec une roue, un titre court et le chrono. Une attente de CI affiche « CI en cours · PR 367 », deviné d'après le texte de l'agent. Un clic sur « PR 367 » ouvre la page de la PR, dans le navigateur de T3 Code si les liens y sont réglés. La roue ne montre pas de progression.
- Sous-agents Claude : le nom de l'agent lancé (`architect-deep`, `reviewer`…) s'affiche dans la couleur de son fichier `.claude/agents`, dans le fil, dans la carte du bas et dans « Détails ». T3 Code n'enregistre pas ce nom : l'interface le lit dans les fichiers de session de Claude Code. Un agent intégré, comme `Explore`, reste gris.
- Questions de l'agent : un champ « Autre » après les choix, où l'on écrit sa propre réponse, Entrée l'envoie. La liste a aussi plus de hauteur.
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

Pour installer depuis un fil de T3 Code Raphael lui-même, `perso/installer-apres-fermeture.ps1` ouvre une fenêtre qui nomme les fils encore au travail, prévient quand tout est calme, attend que tu fermes l'app, puis installe et la rouvre. `-Essai` liste seulement les fils actifs.

Ne lance pas l'installateur sans `--local` : il installerait la version de Melvynx par-dessus la tienne. Les scripts `melvyn/install.sh`, `auto-update.sh` et `upgrade.sh` sont pour Mac.

Avec `--local`, le thème du dépôt remplace toujours `~/.t3-personal/userdata/themes/claude-code.json`. Pour le personnaliser, modifie `melvyn/themes/claude-code.json`.

## Mettre à jour

Mets d'abord à jour le T3 Code officiel, puis tape `/maj-t3` dans Claude Code, ouvert dans ce dépôt.

## Partager

Pour quelqu'un qui n'a pas accès au dépôt, après avoir compilé :

```bash
fnm exec --using="$NODE" node perso/faire-zip.mjs "Neo Code" "$HOME/Documents/t3code-partage"
```

Le zip contient l'interface, l'installateur, Node et un mode d'emploi. La personne installe le T3 Code officiel de la même version, puis double-clique sur `Installer.cmd`. Pour une mise à jour, refais un zip après `/maj-t3` et envoie-le. Garde toujours le même nom, sinon une deuxième app s'installe. Ce nom ne doit pas contenir « T3 Code », voir `TRADEMARK.md`.

## Revenir en arrière

- **Annuler un changement d'interface** : `git revert <commit>`, puis recompile et réinstalle.
- **Annuler une mise à jour de T3 Code** : le skill copie l'app et les données dans `~/t3-raphael-sauvegardes/<date>` avant d'installer. Ferme l'app, puis remets `app` à la place de `%LOCALAPPDATA%\Programs\T3 Code Raphael`, et `donnees` à la place de `~/.t3-personal`. Les conversations créées depuis la sauvegarde sont perdues si tu remets les données.
- **Revenir au code d'avant** : `git switch sauvegarde/avant-<version>-<date>`. Cette branche ne se réinstalle que si l'app officielle a encore la même version que son `melvyn/BASE`. Sinon, utilise la copie de l'app.
- **Tout retirer** : `node perso/installer.mjs --desinstaller`. Les conversations restent dans `~/.t3-personal`, et le T3 Code officiel n'est pas touché.
