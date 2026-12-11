import { create } from "zustand";
import type { FolderNode } from "../filesystem/filesystem";
import * as ops from "../filesystem/ops";
import { loadRoot, saveRoot } from "../filesystem/persistence";

type EditRes = ops.Result<{ root: FolderNode }>;

interface FSState {
  root: FolderNode | null;
  init: () => Promise<void>;
  mkdir: (path: string[]) => ops.Result;
  writeFile: (path: string[], content: string) => ops.Result;
  touch: (path: string[]) => ops.Result;
  remove: (path: string[]) => ops.Result;
  move: (from: string[], to: string[]) => ops.Result;
  copy: (from: string[], top: string[]) => ops.Result;
}

export const useFS = create<FSState>((set, get) => {
  const apply = (run: (root: FolderNode) => EditRes): ops.Result => {
    const root = get().root;
    if (!root) {
      return {
        ok: false,
        error: "Filesystem not loaded yet",
      };
    }
    const res = run(root);
    if (!res.ok) return res;
    set({ root: res.root });
    void saveRoot(res.root);
    return { ok: true };
  };

  let loading = false;
  return {
    root: null,

    init: async () => {
      if (loading || get().root) return;
      loading = true;
      set({ root: await loadRoot() });
    },

    mkdir: (path) => apply((r) => ops.mkdir(r, path)),
    writeFile: (path, content) => apply((r) => ops.writeFile(r, path, content)),
    touch: (path) => apply((r) => ops.touch(r, path)),
    remove: (path) => apply((r) => ops.remove(r, path)),
    move: (from, to) => apply((r) => ops.move(r, from, to)),
    copy: (from, to) => apply((r) => ops.copy(r, from, to)),
  };
});
