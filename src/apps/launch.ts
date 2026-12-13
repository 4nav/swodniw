import { useDesktop } from "../store/desktopStore";
import { useFS } from "../store/fsStore";
import { getNode } from "../filesystem/filesystem";
import { getKind } from "../filesystem/fileTypes";

export function openPath(path: string[]) {
  const root = useFS.getState().root;
  const node = root && getNode(root, path);
  if (!node) return;

  const open = useDesktop.getState().open;
  switch (getKind(node)) {
    case "folder":
      open("explorer", { title: node.name || "My Computer", props: { path } });
      break;
    case "image":
      open("imageviewer", { title: node.name, props: { path } });
      break;
    default:
      open("notepad", { title: `${node.name} - Notepad`, props: { path } });
  }
}
