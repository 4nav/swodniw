import {
  type FolderNode,
  type FSNode,
  makeFile,
  makeFolder,
} from "./filesystem";

const dir = (name: string, children: FSNode[] = []): FolderNode => {
  const folder = makeFolder(name);
  for (const child of children) {
    folder.children[child.name] = child;
  }
  return folder;
};

const file = makeFile;

export const createInitialRoot = (): FolderNode =>
  dir("", [
    dir("Desktop"),
    dir("Documents", [
      file(
        "welcome.txt",
        "Welcome to SWODNIW OS. \n\nTry editing me in Notepad.",
      ),
      file("todo.txt", "-build the window manager\n- do not cry"),
    ]),
    dir("Pictures"),
    dir("Music"),
    dir("Downloads"),
  ]);
