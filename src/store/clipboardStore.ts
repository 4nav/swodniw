import { create } from "zustand";
import { getNode } from "../filesystem/filesystem";
import { useFS } from "./fsStore";

type Mode = "copy" | "cut";

interface ClipboardState {
  items: string[][];
  mode: Mode | null;
  set: (items: string[][], mode: Mode) => void;
  clear: () => void;
}

export const useClipboard = create<ClipboardState>((set) => ({
  items: [],
  mode: null,
  set: (items, mode) => set({ items, mode }),
  clear: () => set({ items: [], mode: null }),
}));

export function pasteIn(dest: string[]): string | null {
  const { items, mode, clear } = useClipboard.getState();
  if (!mode || items.length === 0) return null;

  const fs = useFS.getState();
  let error: string | null = null;

  for (const src of items) {
    const root = useFS.getState().root;
    if (!root) return "FileSystem not loaded";

    const name = src[src.length - 1];
    const same =
      src.length === dest.length + 1 && dest.every((s, i) => src[i] === s);

    if (mode === "cut" && same) continue;

    let target = name;
    if (mode === "copy") {
      for (let i = 1; getNode(root, [...dest, target]); ++i) {
        target = i ? `Copy of ${name}` : `Copy (${i}) of ${name}`;
      }
    }

    const res =
      mode === "copy"
        ? fs.copy(src, [...dest, target])
        : fs.move(src, [...dest, target]);

    if (!res.ok) error = `${name}: ${res.error}`;
  }

  if (mode === "cut") clear(); //no way THIS got me spiralling
  return error;
}
