import {
  type FolderNode,
  type FSNode,
  getNode,
  isFolder,
  isFile,
  makeFolder,
  makeFile,
} from "./filesystem";

export type Result<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

type Edited = Result<{ root: FolderNode }>;

function edit(
  root: FolderNode,
  fn: (draft: FolderNode) => string | void,
): Edited {
  const draft = structuredClone(root);
  const error = fn(draft);
  return error ? { ok: false, error } : { ok: true, root: draft };
}

function locate(draft: FolderNode, path: string[]) {
  if (path.length === 0)
    return {
      error: "Cannot modify the root folder",
    };
  const parent = getNode(draft, path.slice(0, -1));
  if (!parent) {
    return {
      error: "The system cannot find the path specified",
    };
  }
  if (!isFolder(parent)) {
    return {
      error: "Not a directory",
    };
  }
  return { parent, name: path[path.length - 1] };
}

const isInside = (child: string[], ancestor: string[]) =>
  child.length >= ancestor.length && ancestor.every((s, i) => child[i] === s);

export function readFile(
  root: FolderNode,
  path: string[],
): Result<{ content: string }> {
  const node = getNode(root, path);
  if (!node) {
    return {
      ok: false,
      error: "File not found",
    };
  }

  if (!isFile(node)) {
    return {
      ok: false,
      error: "Is a directory",
    };
  }

  return {
    ok: true,
    content: node.content,
  };
}

export function listDir(
  root: FolderNode,
  path: string[],
): Result<{ nodes: FSNode[] }> {
  const node = getNode(root, path);
  if (!node) {
    return {
      ok: false,
      error: "The system cannot find the specified path",
    };
  }
  if (!isFolder(node)) {
    return {
      ok: false,
      error: "Not a directory",
    };
  }
  return {
    ok: true,
    nodes: Object.values(node.children),
  };
}

export function mkdir(root: FolderNode, path: string[]): Edited {
  return edit(root, (draft) => {
    const loc = locate(draft, path);
    if ("error" in loc) return loc.error;
    if (loc.parent.children[loc.name])
      return "A file or folder with that name already exists";
    loc.parent.children[loc.name] = makeFolder(loc.name);
    loc.parent.modified = Date.now();
  });
}

export function writeFile(
  root: FolderNode,
  path: string[],
  content: string,
): Edited {
  return edit(root, (draft) => {
    const loc = locate(draft, path);
    if ("error" in loc) return loc.error;
    const existing = loc.parent.children[loc.name];
    if (existing && !isFile(existing)) return "Is a directory;";

    if (existing) {
      existing.content = content;
      existing.modified = Date.now();
    } else {
      loc.parent.children[loc.name] = makeFile(loc.name, content);
      loc.parent.modified = Date.now();
    }
  });
}

export function touch(root: FolderNode, path: string[]): Edited {
  const existing = getNode(root, path);
  if (existing && isFile(existing))
    return writeFile(root, path, existing.content);
  return writeFile(root, path, "");
}

export function remove(root: FolderNode, path: string[]): Edited {
  return edit(root, (draft) => {
    const loc = locate(draft, path);
    if ("error" in loc) return loc.error;
    if (!loc.parent.children[loc.name]) return "File not found";
    delete loc.parent.children[loc.name];
    loc.parent.modified = Date.now();
  });
}

export function move(root: FolderNode, from: string[], to: string[]): Edited {
  return edit(root, (draft) => {
    if (isInside(to, from)) return "Cannot move a folder into itself";
    const src = locate(draft, from);
    if ("error" in src) return src.error;
    const dst = locate(draft, to);
    if ("error" in dst) return dst.error;

    const node = src.parent.children[src.name];
    if (!node) return "File not found";
    if (dst.parent.children[dst.name])
      return "A file or folder with that name already exists";

    delete src.parent.children[src.name];
    node.name = dst.name;
    dst.parent.children[dst.name] = node;
    src.parent.modified = dst.parent.modified = Date.now();
  });
}

export function copy(root: FolderNode, from: string[], to: string[]): Edited {
  return edit(root, (draft) => {
    if (isInside(to, from)) return "Cannot copy a folder into itself";

    const src = locate(draft, from);
    if ("error" in src) return src.error;

    const dst = locate(draft, to);
    if ("error" in dst) return dst.error;

    const node = src.parent.children[src.name];
    if (!node) return "File not found";

    if (dst.parent.children[dst.name])
      return "A file or folder with that name already exists";

    const clone = structuredClone(node);
    clone.name = dst.name;
    dst.parent.children[dst.name] = clone;
    dst.parent.modified = Date.now();
  });
}

export type SearchHit = { dir: string[]; node: FSNode };

export function search(
  root: FolderNode,
  from: string[],
  query: string,
): SearchHit[] {
  const start = getNode(root, from);
  const q = query.trim().toLowerCase();
  if (!start || !isFolder(start) || !q) return [];

  const hits: SearchHit[] = [];
  const recurse = (folder: FolderNode, dir: string[]) => {
    for (const child of Object.values(folder.children)) {
      if (child.name.toLowerCase().includes(q)) hits.push({ dir, node: child });
      if (isFolder(child)) recurse(child, [...dir, child.name]);
    }
  };
  recurse(start, from);
  return hits;
}
