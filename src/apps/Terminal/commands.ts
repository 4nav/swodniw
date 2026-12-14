import { useFS } from "../../store/fsStore";
import {
  getNode,
  isFile,
  isFolder,
  resolvePath,
  toPathString,
  type FolderNode,
  type FSNode,
} from "../../filesystem/filesystem";
import { readFile } from "../../filesystem/ops";
import { getKind } from "../../filesystem/fileTypes";

export type Span = { text: string; cls?: "dir" | "image" | "error" | "dim" };
export type Line = Span[];
export type RunResult = { lines: Line[]; cwd?: string[]; clear?: boolean };

const ln = (text: string, cls?: Span["cls"]): Line => [{ text, cls }];
const err = (text: string): Line => ln(text, "error");
const out = (...lines: Line[]): RunResult => ({ lines });

export const promptFor = (cwd: string[]) => `C:\\${cwd.join("\\")}>`;

type Token = { text: string; op?: true };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let cur = "";
  let started = false;
  let quote: string | null = null;

  const flush = () => {
    if (started) tokens.push({ text: cur });
    cur = "";
    started = false;
  };

  for (let i = 0; i < input.length; ++i) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      flush();
    } else if (ch === ">") {
      flush();
      if (input[i + 1] === ">") {
        tokens.push({ text: ">>", op: true });
        i++;
      } else tokens.push({ text: ">", op: true });
    } else {
      cur += ch;
      started = true;
    }
  }
  flush();
  return tokens;
}

const resolveArg = (arg: string, cwd: string[]) =>
  resolvePath(arg.replace(/^[a-zA-Z]:/, "").replace(/\\/g, "/"), cwd);

const sortNodes = (nodes: FSNode[]) =>
  [...nodes].sort(
    (a, b) =>
      Number(isFolder(b)) - Number(isFolder(a)) ||
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      }),
  );

const clsFor = (n: FSNode): Span["cls"] => {
  const k = getKind(n);
  return k === "folder" ? "dir" : k === "image" ? "image" : undefined;
};

const formatDate = (t: number) =>
  new Date(t).toLocaleString([], {
    dateStyle: "short",
    timeStyle: "short",
  });

export function existingPrefix(
  root: FolderNode | null,
  cwd: string[],
): string[] {
  if (!root) return cwd;
  let node: FolderNode = root;

  let i = 0;
  for (; i < cwd.length; ++i) {
    const next: FSNode | undefined = node.children[cwd[i]];
    if (!next || !isFolder(next)) break;
    node = next;
  }
  return cwd.slice(0, i);
}

//now its gonna get messy QUICK halp
type Handler = (args: Token[], cwd: string[], root: FolderNode) => RunResult;

const HELP: [string, string][] = [
  ["help", "List available commands"],
  ["ls, dir [path]", "List directory contents"],
  ["cd [path]", "Change directory"],
  ["pwd", "Show current directory"],
  ["mkdir <path>...", "Create directories"],
  ["touch <path>...", "Create empty files"],
  ["cat, type <path>...", "Display file contents"],
  ["echo <text> [> file]", "Print text, or write it to a file (>> appends)"],
  ["rm, del [-r] <path>...", "Delete files (-r for folders)"],
  ["clear, cls", "Clear the screen"],
];

function listTarget(args: Token[], cwd: string[], root: FolderNode) {
  const arg = args.find((a) => !a.text.startsWith("-"))?.text ?? ".";
  const path = resolveArg(arg, cwd);
  const node = getNode(root, path);

  if (!node)
    return {
      ok: false as const,
      error: err("The system cannot find the path specified."),
    };
  return {
    ok: true as const,
    path,
    nodes: isFolder(node) ? sortNodes(Object.values(node.children)) : [node],
  };
}

const ls: Handler = (args, cwd, root) => {
  const t = listTarget(args, cwd, root);
  if (!t.ok) return out(t.error);
  const line: Line = t.nodes.flatMap((n) => [
    { text: n.name, cls: clsFor(n) },
    { text: "  " },
  ]);
  return line.length ? out(line) : out();
};

const dir: Handler = (args, cwd, root) => {
  const t = listTarget(args, cwd, root);
  if (!t.ok) return out(t.error);

  const lines: Line[] = [ln(` Directory of C:\\${t.path.join("\\")}`), ln("")];
  let files = 0;
  let dirs = 0;
  let bytes = 0;
  for (const n of t.nodes) {
    const sz = isFile(n) ? n.content.length : 0;
    if (isFile(n)) {
      files++;
      bytes += sz;
    } else {
      dirs++;
    }
    const col = isFolder(n) ? "<DIR>".padEnd(10) : String(sz).padStart(10);
    lines.push([
      { text: `${formatDate(n.modified).padEnd(20)}${col}  ` },
      { text: n.name, cls: clsFor(n) },
    ]);
  }
  lines.push(
    ln(
      `${String(files).padStart(16)} File(s) ${String(bytes).padStart(10)} bytes`,
    ),
  );
  lines.push(ln(`${String(dirs).padStart(16)} Dir(s)`));
  return out(...lines);
};

const cd: Handler = (args, cwd, root) => {
  const path = args[0] ? resolveArg(args[0].text, cwd) : [];
  const node = getNode(root, path);
  if (!node) return out(err("The system cannot find the specified path."));
  if (!isFolder(node)) return out(err("The directory name is invalid"));
  return { lines: [], cwd: path };
};

const forEachArg =
  (
    name: string,
    run: (path: string[]) => { ok: boolean; error?: string },
  ): Handler =>
  (args, cwd) => {
    if (args.length === 0)
      return out(err("The syntax of the command is incorrect."));
    const lines: Line[] = [];
    for (const a of args) {
      const res = run(resolveArg(a.text, cwd));
      if (!res.ok) lines.push(err(`${name}: ${a.text}: ${res.error}`));
    }
    return out(...lines);
  };

const mkdir = forEachArg("mkdir", (p) => useFS.getState().mkdir(p));
const touch = forEachArg("touch", (p) => useFS.getState().touch(p));

const cat: Handler = (args, cwd, root) => {
  if (args.length === 0)
    return out(err("The syntax of the command is incorrect."));
  const lines: Line[] = [];
  for (const a of args) {
    const path = resolveArg(a.text, cwd);
    const res = readFile(root, path);
    if (!res.ok) {
      lines.push(err(`${a.text}: ${res.error}`));
      continue;
    }

    const node = getNode(root, path);
    if (node && getKind(node) === "image")
      lines.push(ln(`[image file, ${res.content.length} bytes]`, "dim"));
    else
      lines.push(
        ...res.content
          .replace(/\n$/, "")
          .split("\n")
          .map((l) => ln(l)),
      );
  }
  return out(...lines);
};

const echo: Handler = (args, cwd, root) => {
  const opIdx = args.findIndex((a) => a.op);
  const text = (opIdx === -1 ? args : args.slice(0, opIdx))
    .map((a) => a.text)
    .join(" ");
  if (opIdx === -1) return out(ln(text));

  const target = args[opIdx + 1];
  if (!target || target.op)
    return out(err("The syntax of the command is incorrect."));

  const path = resolveArg(target.text, cwd);
  let content = text + "\n";
  if (args[opIdx].text === ">>") {
    const existing = readFile(root, path);
    if (existing.ok) content = existing.content + content;
  }
  const res = useFS.getState().writeFile(path, content);
  return res.ok ? out() : out(err(`${target.text}: ${res.error}`));
};

const rm: Handler = (args, cwd) => {
  const flags = args
    .filter((a) => /^-[a-zA-Z]+$/.test(a.text))
    .map((a) => a.text)
    .join("");
  const recursive = /[rR]/.test(flags);
  const force = /f/.test(flags);
  const targets = args.filter((a) => !/^-[a-zA-Z]+$/.test(a.text));
  if (targets.length === 0)
    return out(err("The syntax of the command is incorrect."));

  const lines: Line[] = [];
  for (const a of targets) {
    const root = useFS.getState().root;
    const path = resolveArg(a.text, cwd);
    const node = root && getNode(root, path);
    if (!node) {
      if (!force) lines.push(err(`${a.text}: no such file or directory`));
      continue;
    }
    if (isFolder(node) && !recursive) {
      lines.push(err(`${a.text}: is a directory (use rm -r)`));
      continue;
    }
    const res = useFS.getState().remove(path);
    if (!res.ok) lines.push(err(`${a.text}: ${res.error}`));
  }
  return out(...lines);
};

const help: Handler = () =>
  out(
    ln("Available commands:"),
    ln(""),
    ...HELP.map(([cmd, desc]) => ln(`  ${cmd.padEnd(24)}${desc}`)),
  );

const clear: Handler = () => ({ lines: [], clear: true });

const pwd: Handler = (_args, cwd) => out(ln(toPathString(cwd)));

const commands: Record<string, Handler> = {
  help,
  ls,
  dir,
  cd,
  pwd,
  mkdir,
  touch,
  cat,
  type: cat,
  echo,
  rm,
  del: rm,
  clear,
  cls: clear,
};
const COMMAND_NAMES = Object.keys(commands);

export function runCommand(input: string, cwd: string[]): RunResult {
  const normalized = input.replace(/^(\s*cd)(?=[.\\/])/i, "$1 ");
  const tokens = tokenize(normalized);
  if (tokens.length === 0) return out();

  const name = tokens[0].text.toLowerCase();
  if (tokens[0].op || !Object.hasOwn(commands, name)) {
    return out(
      err(
        `'${tokens[0].text}' is not recognized as an internal or external command,`,
      ),
      err("operable program or batch file."),
    );
  }

  const root = useFS.getState().root;
  if (!root) return out(err("Filesystem not loaded yet"));
  return commands[name](tokens.slice(1), cwd, root);
}

// ---------- tab completion ----------

/** Where the word under the cursor starts, and which quote (if any) is still open. */
function lastWord(line: string): { start: number; quote: string | null } {
  let start = 0;
  let inWord = false;
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      if (!inWord) {
        start = i;
        inWord = true;
      }
    } else if (/\s/.test(ch) || ch === ">") {
      inWord = false;
    } else if (!inWord) {
      start = i;
      inWord = true;
    }
  }
  return { start: inWord ? start : line.length, quote };
}

const commonPrefix = (names: string[]) => {
  let p = names[0];
  for (const n of names)
    while (!n.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1);
  return p;
};

/** Tab: complete the command name (first word) or a path (anywhere else). */
export function complete(
  line: string,
  cwd: string[],
): { line: string; options: string[] } {
  const none = { line, options: [] as string[] };
  const { start, quote } = lastWord(line);
  const head = line.slice(0, start);
  let word = line.slice(start + (quote ? 1 : 0));

  let dirPart = "";
  let candidates: { name: string; dir: boolean }[];

  if (head.trim() === "") {
    candidates = COMMAND_NAMES.map((name) => ({ name, dir: false }));
  } else {
    const root = useFS.getState().root;
    if (!root) return none;
    const norm = word.replace(/\\/g, "/");
    const slash = norm.lastIndexOf("/");
    dirPart = norm.slice(0, slash + 1);
    word = norm.slice(slash + 1);
    const folder = getNode(root, resolveArg(dirPart, cwd));
    if (!folder || !isFolder(folder)) return none;
    candidates = Object.values(folder.children).map((n) => ({
      name: n.name,
      dir: isFolder(n),
    }));
  }

  const matches = candidates
    .filter((c) => c.name.toLowerCase().startsWith(word.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (matches.length === 0) return none;

  const single = matches.length === 1 ? matches[0] : null;
  const name = single ? single.name : commonPrefix(matches.map((m) => m.name));
  if (!single && name.length <= word.length) {
    // ambiguous and nothing more to add: show the choices instead
    return { line, options: matches.map((m) => m.name + (m.dir ? "/" : "")) };
  }

  const body = dirPart + name + (single?.dir ? "/" : "");
  const quoteChar = quote ?? (/\s/.test(body) ? '"' : null);
  const closing = single && !single.dir;
  const done = quoteChar ? quoteChar + body + (closing ? quoteChar : "") : body;
  return { line: head + done + (closing ? " " : ""), options: [] };
}
