// oxlint-disable t3code/namespace-node-imports -- script autonome, lancé sans les paquets du dépôt.
// Fait un zip que quelqu'un d'autre installe d'un double-clic, sans Git, ni Node, ni accès au dépôt.
//
//   node perso/faire-zip.mjs "<nom de l'app>" "<dossier de sortie>"
//
// Le node.exe qui lance ce script est mis dans le zip. L'interface doit déjà être compilée.
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const [name, out] = process.argv.slice(2);
// Le nom finit dans des chemins, un .cmd et du JavaScript.
if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,30}[A-Za-z0-9]$/.test(name ?? "") || !out)
  throw new Error('usage : node perso/faire-zip.mjs "<nom sans accent>" "<dossier de sortie>"');
const repo = path.resolve(import.meta.dirname, "..");
if (!fs.existsSync(path.join(repo, "apps/web/dist/index.html")))
  throw new Error("compile d'abord l'interface avec melvyn/build-web.sh");
const version = fs.readFileSync(path.join(repo, "melvyn/BASE"), "utf8").trim();

const replaceOnce = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error(`introuvable ou en double : ${from}`);
  return text.replace(from, () => to);
};

const work = fs.mkdtempSync(path.join(os.tmpdir(), "t3-zip-"));
try {
  const folder = `${name} ${version}`;
  const root = path.join(work, folder);
  const files = path.join(root, "fichiers");
  for (const item of [
    "apps/web/dist",
    "melvyn/BASE",
    "melvyn/patch-desktop.mjs",
    "melvyn/desktop",
    "melvyn/themes/claude-code.json",
    "melvyn/settings",
    "melvyn/skills/sous-chat",
    "LICENSE",
  ])
    fs.cpSync(path.join(repo, item), path.join(files, item), { recursive: true });

  let script = fs.readFileSync(path.join(repo, "perso/installer.mjs"), "utf8");
  script = replaceOnce(script, 'APP_NAME = "T3 Code Raphael"', `APP_NAME = "${name}"`);
  // L'ancien nom est supprimé à l'installation : ne vise jamais une autre app de cette personne.
  script = replaceOnce(script, 'OLD_NAME = "T3 Code Melvyn"', `OLD_NAME = "${name} ancien nom"`);
  fs.writeFileSync(path.join(files, "installer.mjs"), script);
  fs.copyFileSync(process.execPath, path.join(files, "node.exe"));
  fs.copyFileSync(
    path.join(path.dirname(process.execPath), "LICENSE"),
    path.join(files, "LICENSE-node.txt"),
  );

  const cmd = (args) =>
    [
      "@echo off",
      'if not exist "%~dp0fichiers\\node.exe" (',
      "  echo Extrais d'abord tout le zip dans un dossier, puis relance.",
      "  pause",
      "  exit /b 1",
      ")",
      `"%~dp0fichiers\\node.exe" "%~dp0fichiers\\installer.mjs" ${args} %*`,
      "pause",
      "",
    ].join("\r\n");
  fs.writeFileSync(path.join(root, "Installer.cmd"), cmd('--local "%~dp0fichiers"'));
  fs.writeFileSync(path.join(root, "Desinstaller.cmd"), cmd("--desinstaller"));
  const readme = `${name}, basé sur T3 Code ${version}

Version non officielle, faite à partir du code libre de T3 Code et du fork de Melvynx.
Elle n'est ni faite, ni soutenue, ni maintenue par T3 Tools, Inc.

INSTALLER
1. Installe le T3 Code officiel, exactement en ${version} :
   https://github.com/pingdotgg/t3code/releases/tag/${version}
2. Extrais tout ce zip dans un dossier.
3. Double-clique sur Installer.cmd. Si Windows affiche un avertissement, choisis
   « Informations complémentaires » puis « Exécuter quand même ».
4. Ouvre « ${name} » depuis le menu Démarrer.

Garde le T3 Code officiel : il sert de base à chaque mise à jour.
Tu utilises tes propres comptes. Tes conversations restent sur ton PC, dans .t3-personal.

METTRE À JOUR
${name} ne se met pas à jour seul. Quand tu reçois un nouveau zip :
1. Mets le T3 Code officiel à la version écrite dans le nom du zip.
2. Ferme ${name}, sinon l'installation refuse.
3. Extrais le nouveau zip et double-clique sur Installer.cmd.
Tes conversations et tes réglages sont gardés.

« Il faut une interface plus recente » veut dire que ton T3 Code officiel est plus récent
que ce zip. Rien n'a changé, ton app marche toujours : attends le zip suivant.

DÉSINSTALLER
Ferme ${name}, puis double-clique sur Desinstaller.cmd. Tes conversations sont gardées.
`;
  // Le BOM fait lire les accents correctement par le Bloc-notes.
  fs.writeFileSync(path.join(root, "LISEZ-MOI.txt"), `\ufeff${readme.replaceAll("\n", "\r\n")}`);

  fs.mkdirSync(out, { recursive: true });
  const zip = path.resolve(out, `${folder.replaceAll(" ", "-")}.zip`);
  fs.rmSync(zip, { force: true });
  const tar = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
  execFileSync(tar, ["-a", "-cf", zip, folder], { cwd: work });
  console.log(`${zip}\n${Math.round(fs.statSync(zip).size / 1e6)} Mo`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
