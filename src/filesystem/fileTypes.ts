import { type FSNode, isFolder } from "./filesystem";

export type FileKind = "folder" | "text" | "image" | "unknown";

export function getKind(node: FSNode): FileKind {
  if (isFolder(node)) return "folder";

  const ext = node.name.split(".").pop()?.toLowerCase();
  if (ext === "txt" || ext === "md") return "text";
  if (ext && ["png", "jpg", "jpeg", "gif", "webp"].includes(ext))
    return "image";
  return "unknown";
}
