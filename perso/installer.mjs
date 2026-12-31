// oxlint-disable t3code/no-low-value-comments, t3code/namespace-node-imports, t3code/no-global-process-runtime -- script autonome, lancé par le Node global sans les paquets du dépôt.
// Installe la version de T3 Code de Melvynx (github.com/Melvynx/t3code-custom) sous Windows.
//
//   node installer-t3-melvyn.mjs               installe ou met a jour vers la derniere version
//   node installer-t3-melvyn.mjs --desinstaller  retire l'app, garde les conversations
//   node installer-t3-melvyn.mjs --local "<depot>"  installe TA version, compilee dans <depot>/apps/web/dist
//   options : --forcer, --source "<dossier du T3 Code officiel>"
//
// Le T3 Code officiel est copie, jamais modifie. Les donnees de la copie vivent dans ~/.t3-personal.
import { createHash, randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

const RELEASE = "https://github.com/Melvynx/t3code-custom/releases/download/interface";
const RAW = "https://raw.githubusercontent.com/Melvynx/t3code-custom";
// Le patch Mac dont ce script reprend les modifications. S'il change, on previent.
const KNOWN_PATCH = "3d9e5a2eba22397628da164fa5ae490032d70988555a5c1cc28e5b870ffe6d5c";
const APP_NAME = "T3 Code Raphael";
// Premier nom de cette app, retire a l'installation. Les donnees sont communes.
const OLD_NAME = "T3 Code Melvyn";
const EXE = `${APP_NAME}.exe`;
const UPDATE_NAME = `Mettre a jour ${APP_NAME}`;

const stop = (message) => {
  throw new Error(message);
};

/* ---------- archives asar ---------- */

export function readAsar(file) {
  const fd = fs.openSync(file, "r");
  try {
    const head = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 16, 0);
    const json = Buffer.alloc(head.readUInt32LE(12));
    fs.readSync(fd, json, 0, json.length, 16);
    return { header: JSON.parse(json.toString("utf8")), dataStart: 8 + head.readUInt32LE(4) };
  } finally {
    fs.closeSync(fd);
  }
}

export function node(header, name) {
  let current = header;
  for (const part of name.split("/")) current = current?.files?.[part];
  return current;
}

export function readEntry(file, asar, name) {
  const entry = node(asar.header, name);
  if (!entry || entry.offset === undefined) stop(`${name} introuvable dans ${path.basename(file)}`);
  const fd = fs.openSync(file, "r");
  try {
    const data = Buffer.alloc(entry.size);
    fs.readSync(fd, data, 0, entry.size, asar.dataStart + Number(entry.offset));
    return data;
  } finally {
    fs.closeSync(fd);
  }
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

function integrity(data) {
  const blockSize = 4 * 1024 * 1024;
  const blocks = [];
  for (let at = 0; at === 0 || at < data.length; at += blockSize)
    blocks.push(sha256(data.subarray(at, at + blockSize)));
  return { algorithm: "SHA256", hash: sha256(data), blockSize, blocks };
}

// edit(add) change l'en-tete. add(donnees) renvoie une entree dont le contenu est ajoute a la fin.
export function rewriteAsar(file, asar, edit) {
  const oldSize = fs.statSync(file).size - asar.dataStart;
  const added = [];
  let end = oldSize;
  edit((data) => {
    const entry = { size: data.length, offset: String(end), integrity: integrity(data) };
    added.push(data);
    end += data.length;
    return entry;
  });
  const json = Buffer.from(JSON.stringify(asar.header), "utf8");
  const padded = Math.ceil(json.length / 4) * 4;
  const head = Buffer.alloc(16 + padded);
  head.writeUInt32LE(4, 0);
  head.writeUInt32LE(8 + padded, 4);
  head.writeUInt32LE(4 + padded, 8);
  head.writeUInt32LE(json.length, 12);
  json.copy(head, 16);

  const next = `${file}.new`;
  const input = fs.openSync(file, "r");
  const output = fs.openSync(next, "w");
  try {
    fs.writeSync(output, head);
    const chunk = Buffer.alloc(8 * 1024 * 1024);
    for (let at = asar.dataStart; ;) {
      const got = fs.readSync(input, chunk, 0, chunk.length, at);
      if (got === 0) break;
      fs.writeSync(output, chunk, 0, got);
      at += got;
    }
    for (const data of added) if (data.length > 0) fs.writeSync(output, data);
  } finally {
    fs.closeSync(input);
    fs.closeSync(output);
  }
  fs.renameSync(next, file);
}

/* ---------- modifications de l'app ---------- */

function replaceOnce(text, from, to) {
  const count = text.split(from).length - 1;
  if (count !== 1) stop(`main.cjs a change : ${count} occurrence(s) de ${from}`);
  return text.replace(from, () => to);
}

export function patchDesktop(file, { relations, preload }) {
  const asar = readAsar(file);
  const base = "apps/desktop/dist-electron";
  const files = node(asar.header, base).files;
  const read = (name) => readEntry(file, asar, `${base}/${name}`).toString("utf8");
  if (read("boot.cjs").includes(".t3-personal")) stop("cette copie est deja modifiee");
  const boot = [
    "process.env.T3CODE_HOME = require('node:path').join(require('node:os').homedir(), '.t3-personal');",
    "process.env.T3CODE_DISABLE_AUTO_UPDATE = 'true';",
    "process.env.T3CODE_DESKTOP_APP_USER_MODEL_ID = 'dev.melvynx.t3code';",
    'require("./relations.cjs");',
    // Windows n'affiche les notifications que si le raccourci porte l'identifiant de l'app.
    "if (process.platform === 'win32') require('electron').app.whenReady().then(() => { try {",
    `  const link = require('node:path').join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/${APP_NAME}.lnk');`,
    "  if (require('node:fs').existsSync(link)) require('electron').shell.writeShortcutLink(link, 'update', { target: process.execPath, appUserModelId: 'dev.melvynx.t3code' });",
    "} catch {} });",
    read("boot.cjs"),
  ].join("\n");
  let main = replaceOnce(read("main.cjs"), 'current: "t3code-v2"', 'current: "t3code-personal"');
  main = replaceOnce(
    main,
    "yield* electronApp.setName(`${environment.branding.baseName} ${environment.branding.stageLabel}`);",
    'yield* electronApp.setName("T3 Code");',
  );
  const nextPreload = preload + read("preload.cjs");
  rewriteAsar(file, asar, (add) => {
    files["boot.cjs"] = add(Buffer.from(boot));
    files["main.cjs"] = add(Buffer.from(main));
    files["preload.cjs"] = add(Buffer.from(nextPreload));
    files["relations.cjs"] = add(Buffer.from(relations));
  });
}

export function replaceClient(file, folder) {
  const asar = readAsar(file);
  const dist = node(asar.header, "apps/server/dist");
  if (!dist?.files?.client) stop("interface introuvable dans server.asar");
  rewriteAsar(file, asar, (add) => {
    const tree = (dir) => ({
      files: Object.fromEntries(
        fs.readdirSync(dir, { withFileTypes: true }).map((item) => {
          const full = path.join(dir, item.name);
          return [item.name, item.isDirectory() ? tree(full) : add(fs.readFileSync(full))];
        }),
      ),
    });
    dist.files.client = tree(folder);
  });
}

// Le theme vise des boutons par leur libelle anglais : on ajoute les libelles francais.
export function frenchTheme(text, environmentId) {
  const labels = {
    "Add panel surface": "Ajouter une surface au panneau",
    Issues: "Tickets",
    "Settle thread": "Clore le fil",
    "Archive thread": "Archiver le fil",
    "T3 Code home": "Accueil T3 Code",
    "Search threads": "Rechercher des fils",
    "New thread": "Nouveau fil",
  };
  const theme = { version: 1, ...JSON.parse(text) };
  for (const [en, fr] of Object.entries(labels))
    theme.css = theme.css
      .split(`[aria-label="${en}"]`)
      .join(`:is([aria-label="${en}"], [aria-label="${fr}"])`);
  theme.css = theme.css.split("__LOCAL_ENVIRONMENT_ID__").join(environmentId);
  return `${JSON.stringify(theme, null, 2)}\n`;
}

/* ---------- installation ---------- */

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) stop(`telechargement refuse (${response.status}) : ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

function findOfficial(programs, option) {
  const folders = option
    ? [option]
    : [programs, process.env.ProgramFiles]
        .filter((dir) => dir && fs.existsSync(dir))
        .flatMap((dir) => fs.readdirSync(dir).map((name) => path.join(dir, name)));
  for (const folder of folders) {
    if ([APP_NAME, OLD_NAME].includes(path.basename(folder))) continue;
    if (!fs.existsSync(path.join(folder, "resources", "server.asar"))) continue;
    const exe = fs.readdirSync(folder).find((name) => /^T3 Code.*\.exe$/i.test(name));
    if (exe) return { folder, exe };
  }
  return stop('T3 Code officiel introuvable. Relance avec --source "<son dossier>".');
}

function writeIfMissing(file, data) {
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}

function compareVersions(a, b) {
  const [x, y] = [a, b].map((version) => version.split(/[.-]/).map((part) => Number(part) || 0));
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

function shortcut(link, target, args = "") {
  if (process.platform !== "win32") return;
  const script =
    "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:T3_LINK);" +
    "$s.TargetPath=$env:T3_TARGET;$s.Arguments=$env:T3_ARGS;$s.WorkingDirectory=$env:USERPROFILE;$s.Save()";
  execFileSync("powershell.exe", ["-NoProfile", "-Command", script], {
    env: { ...process.env, T3_LINK: link, T3_TARGET: target, T3_ARGS: args },
  });
}

function assertClosed() {
  if (process.platform !== "win32") return;
  for (const name of [APP_NAME, OLD_NAME]) {
    const found = spawnSync("tasklist.exe", ["/FI", `IMAGENAME eq ${name}.exe`, "/NH"], {
      encoding: "utf8",
    });
    if ((found.stdout ?? "").toLowerCase().includes(name.toLowerCase()))
      stop(`ferme d'abord ${name}`);
  }
}

async function main(args) {
  if (process.platform !== "win32" && !process.env.T3_TEST) stop("ce script est pour Windows");
  const local = process.env.LOCALAPPDATA ?? stop("LOCALAPPDATA absent");
  const programs = path.join(local, "Programs");
  const target = path.join(programs, APP_NAME);
  const menu = path.join(process.env.APPDATA ?? "", "Microsoft/Windows/Start Menu/Programs");
  const link = path.join(menu, `${APP_NAME}.lnk`);
  const updateLink = path.join(menu, `${UPDATE_NAME}.lnk`);
  const state = path.join(os.homedir(), ".t3-personal", "melvyn");
  const installed = path.join(target, "melvyn-commit.txt");
  const removeOld = () => {
    fs.rmSync(path.join(programs, OLD_NAME), { recursive: true, force: true });
    fs.rmSync(path.join(menu, `${OLD_NAME}.lnk`), { force: true });
    fs.rmSync(path.join(menu, `Mettre a jour ${OLD_NAME}.lnk`), { force: true });
  };

  if (args.includes("--desinstaller")) {
    assertClosed();
    fs.rmSync(target, { recursive: true, force: true });
    fs.rmSync(link, { force: true });
    fs.rmSync(updateLink, { force: true });
    removeOld();
    console.log("App retiree. Tes conversations restent dans ~/.t3-personal.");
    return;
  }

  const at = args.indexOf("--source");
  const localAt = args.indexOf("--local");
  const repo =
    localAt >= 0 ? path.resolve(args[localAt + 1] ?? stop("--local attend un dossier")) : null;
  if (repo && !fs.existsSync(path.join(repo, "apps/web/dist/index.html")))
    stop(`aucune interface compilee dans ${path.join(repo, "apps/web/dist")}`);
  const official = findOfficial(programs, at >= 0 ? args[at + 1] : undefined);
  const appAsar = path.join(official.folder, "resources", "app.asar");
  const { version } = JSON.parse(readEntry(appAsar, readAsar(appAsar), "package.json"));
  console.log(`T3 Code officiel ${version} : ${official.folder}`);

  // "ready" donne le dernier commit dont l'interface a ete compilee et testee par GitHub.
  const ready = repo ? "" : (await download(`${RELEASE}/ready?${Date.now()}`)).toString("utf8");
  const commit = repo
    ? "local"
    : (/^[0-9a-f]{40}/.exec(ready)?.[0] ?? stop("reponse inattendue du depot de Melvynx"));
  const shipped = (name) =>
    repo
      ? fs.readFileSync(path.join(repo, "melvyn", name))
      : download(`${RAW}/${commit}/melvyn/${name}`);
  const wanted = (await shipped("BASE")).toString("utf8").trim().replace(/^v/, "");
  console.log(`${repo ? "Ton interface" : "Interface de Melvynx"} : faite pour T3 Code ${wanted}`);
  if (!repo && fs.existsSync(installed) && !args.includes("--forcer")) {
    if (fs.readFileSync(installed, "utf8").trim() === commit) {
      console.log(`\n${APP_NAME} est deja a jour.`);
      if (compareVersions(version, wanted) > 0)
        console.log(
          `T3 Code ${version} est sorti, mais Melvynx ne l'a pas encore repris. Reessaie demain.`,
        );
      return;
    }
  }
  if (compareVersions(version, wanted) < 0)
    stop(
      `ouvre T3 Code officiel, mets-le a jour vers la ${wanted}, puis relance. Rien n'a change.`,
    );
  if (version !== wanted)
    stop(
      repo
        ? `cette interface est faite pour T3 Code ${wanted}, mais l'officiel installe est en ${version}. Il faut une interface plus recente. Rien n'a change.`
        : `Melvynx n'a pas encore repris T3 Code ${version}. Reessaie demain. Rien n'a change.`,
    );
  assertClosed();
  // Git sous Windows peut convertir les fins de ligne.
  const patchText = (await shipped("patch-desktop.mjs")).toString("utf8").replaceAll("\r\n", "\n");
  if (sha256(patchText) !== KNOWN_PATCH)
    console.log(
      "ATTENTION : patch-desktop.mjs a change, ce script ne reprend pas ces nouvelles modifications.",
    );

  const work = fs.mkdtempSync(path.join(os.tmpdir(), "t3-melvyn-"));
  const staged = `${target}.new`;
  try {
    console.log(
      repo ? "1/4 lecture de ton interface" : "1/4 telechargement de l'interface (80 Mo)",
    );
    const names = [
      "desktop/relations.cjs",
      "desktop/preload-subchat.cjs",
      "themes/claude-code.json",
      "settings/settings.json",
      "settings/client-settings.json",
      "skills/sous-chat/SKILL.md",
      "skills/sous-chat/agents/openai.yaml",
    ];
    const [web, ...texts] = await Promise.all([
      repo ? null : download(`${RELEASE}/web-${commit}.tar.gz`),
      ...names.map((name) => shipped(name)),
    ]);
    const melvyn = Object.fromEntries(names.map((name, i) => [name, texts[i].toString("utf8")]));
    const dist = repo ? path.join(repo, "apps/web/dist") : path.join(work, "dist");
    if (web) {
      fs.writeFileSync(path.join(work, "web.tar.gz"), web);
      const tar =
        process.platform === "win32"
          ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
          : "tar";
      execFileSync(tar, ["-xzf", "web.tar.gz"], { cwd: work });
    }
    if (!fs.existsSync(path.join(dist, "index.html"))) stop("interface incomplete");

    console.log("2/4 copie de T3 Code");
    fs.rmSync(staged, { recursive: true, force: true });
    fs.cpSync(official.folder, staged, {
      recursive: true,
      filter: (file) => !/^Uninstall .*\.exe$/i.test(path.basename(file)),
    });
    fs.renameSync(path.join(staged, official.exe), path.join(staged, EXE));
    fs.rmSync(path.join(staged, "resources", "app-update.yml"), { force: true });

    console.log("3/4 application des modifications");
    patchDesktop(path.join(staged, "resources", "app.asar"), {
      relations: melvyn["desktop/relations.cjs"],
      preload: melvyn["desktop/preload-subchat.cjs"],
    });
    replaceClient(path.join(staged, "resources", "server.asar"), dist);
    fs.writeFileSync(path.join(staged, path.basename(installed)), commit);
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(staged, target);

    console.log("4/4 theme, reglages et skill");
    const home = os.homedir();
    const data = path.join(home, ".t3-personal", "userdata");
    writeIfMissing(path.join(data, "environment-id"), randomUUID());
    const id = fs.readFileSync(path.join(data, "environment-id"), "utf8").trim();
    // Avec --local, le theme du depot fait foi.
    if (repo) fs.rmSync(path.join(data, "themes", "claude-code.json"), { force: true });
    writeIfMissing(
      path.join(data, "themes", "claude-code.json"),
      frenchTheme(melvyn["themes/claude-code.json"], id),
    );
    writeIfMissing(
      path.join(data, "settings.json"),
      melvyn["settings/settings.json"].replaceAll("__NOW__", new Date().toISOString()),
    );
    writeIfMissing(
      path.join(data, "client-settings.json"),
      `${JSON.stringify({ ...JSON.parse(melvyn["settings/client-settings.json"]), language: "fr" }, null, 2)}\n`,
    );
    for (const agent of [".claude", ".codex"]) {
      const skill = path.join(home, agent, "skills", "sous-chat");
      if (!fs.existsSync(path.join(home, agent)) || fs.existsSync(skill)) continue;
      writeIfMissing(path.join(skill, "SKILL.md"), melvyn["skills/sous-chat/SKILL.md"]);
      writeIfMissing(
        path.join(skill, "agents", "openai.yaml"),
        melvyn["skills/sous-chat/agents/openai.yaml"],
      );
    }
    shortcut(link, path.join(target, EXE));
    removeOld();
    // Le raccourci reprendrait la version de Melvynx par-dessus la tienne.
    if (repo) {
      fs.rmSync(updateLink, { force: true });
      console.log(`\nTermine. Ouvre "${APP_NAME}" depuis le menu Demarrer.`);
      return;
    }
    // Une copie du script sert au raccourci de mise a jour.
    const script = path.join(state, "installer-t3-melvyn.mjs");
    fs.mkdirSync(state, { recursive: true });
    if (path.resolve(process.argv[1]) !== path.resolve(script))
      fs.copyFileSync(process.argv[1], script);
    const comspec = process.env.ComSpec ?? "cmd.exe";
    const source = at >= 0 ? ` --source "${args[at + 1]}"` : "";
    shortcut(updateLink, comspec, `/k ""${process.execPath}" "${script}"${source}"`);
    console.log(`\nTermine. Ouvre "${APP_NAME}" depuis le menu Demarrer.`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(staged, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    console.error(`\nERREUR : ${error.message}`);
    process.exitCode = 1;
  });
