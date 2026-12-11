export type FSNode = FileNode | FolderNode;

export type FileNode = {
  type: "file";
  name: string;
  content: string;
  created: number;
  modified: number;
};

export type FolderNode = {
  type: "folder";
  name: string;
  children: Record<string, FSNode>;
  created: number;
  modified: number;
};

export const isFolder = (n: FSNode): n is FolderNode => n.type === "folder";
export const isFile = (n: FSNode): n is FileNode => n.type === "file";

export const makeFolder = (name: string): FolderNode => {
  const now = Date.now();
  return {
    type: "folder",
    name,
    children: {},
    created: now,
    modified: now,
  };
};

export const makeFile = (name: string, content = ""): FileNode => {
  const now = Date.now();
  return {
    type: "file",
    name,
    content,
    created: now,
    modified: now,
  };
};

export function resolvePath(path: string, cwd: string[] = []): string[] {
  const parts = path.startsWith("/") ? [] : [...cwd];
  for (const seg of path.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts;
}

export const toPathString = (segments: string[]) => "/" + segments.join("/");

export function getNode(
  root: FolderNode,
  segments: string[],
): FSNode | undefined {
  let node: FSNode = root;
  for (const seg of segments) {
    if (!isFolder(node)) return undefined;
    const nxt: FSNode | undefined = node.children[seg];
    if (!nxt) return undefined;
    node = nxt;
  }
  return node;
}
