import { openDB } from "idb";
import type { FolderNode } from "./filesystem";
import { createInitialRoot } from "./initialData";

const STORE = "kv";
const ROOT_KEY = "fs-root";

const dbPromise = openDB("swodniw-os", 1, {
  upgrade(db) {
    db.createObjectStore(STORE);
  },
});

export async function loadRoot(): Promise<FolderNode> {
  const db = await dbPromise;
  const saved = (await db.get(STORE, ROOT_KEY)) as FolderNode | undefined;
  if (saved) return saved;

  const fresh = createInitialRoot();
  await db.put(STORE, fresh, ROOT_KEY);
  return fresh;
}

export async function saveRoot(root: FolderNode): Promise<void> {
  const db = await dbPromise;
  await db.put(STORE, root, ROOT_KEY);
}

export async function resetRoot(): Promise<void> {
  const db = await dbPromise;
  await db.delete(STORE, ROOT_KEY);
}
