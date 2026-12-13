import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  File as FileIcon,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useDesktop, type WindowState } from "../../store/desktopStore";
import { useFS } from "../../store/fsStore";
import { listDir } from "../../filesystem/ops";
import {
  getNode,
  isFolder,
  resolvePath,
  toPathString,
  type FSNode,
} from "../../filesystem/filesystem";
import { getKind, type FileKind } from "../../filesystem/fileTypes";
import { openPath } from "../launch";
import "./Explorer.css";

const kindIcon: Record<FileKind, LucideIcon> = {
  folder: Folder,
  text: FileText,
  image: ImageIcon,
  unknown: FileIcon,
};

const cmp = (a: FSNode, b: FSNode) =>
  Number(isFolder(b)) - Number(isFolder(a)) ||
  a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: "base",
  });

function Rename({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (value: string | null) => void;
}) {
  const done = useRef(false);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };

  return (
    <input
      className="ex-rename"
      autoFocus
      defaultValue={initial}
      onFocus={(e) => {
        const dot = initial.lastIndexOf(".");
        e.target.setSelectionRange(0, dot > 0 ? dot : initial.length);
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish(e.currentTarget.value);
        if (e.key === "Escape") finish(null);
      }}
      onBlur={(e) => finish(e.currentTarget.value)}
    />
  );
}

function Item(props: {
  node: FSNode;
  selected: boolean;
  renaming: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onRenameDone: (value: string | null) => void;
}) {
  const { node, selected, renaming } = props;
  const kind = getKind(node);
  const Icon = kindIcon[kind];

  return (
    <div
      className={`ex-item ${kind} ${selected ? " selected" : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        props.onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        props.onOpen();
      }}
    >
      <Icon size={40} strokeWidth={1.5}></Icon>
      {renaming ? (
        <Rename initial={node.name} onDone={props.onRenameDone}></Rename>
      ) : (
        <span className="ex-label">{node.name}</span>
      )}
    </div>
  );
}

function AddressBar({
  path,
  onGo,
}: {
  path: string[];
  onGo: (p: string[]) => boolean;
}) {
  const [value, setValue] = useState(toPathString(path));
  const [bad, setBad] = useState(false);

  return (
    <input
      className={bad ? "bad" : ""}
      value={value}
      spellCheck={false}
      onChange={(e) => {
        setValue(e.target.value);
        setBad(false);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") setBad(!onGo(resolvePath(value)));
      }}
    />
  );
}

export default function Explorer({ win }: { win: WindowState }) {
  const root = useFS((s) => s.root);

  const [nav, setNav] = useState(() => ({
    stack: [(win.props?.path as string[] | undefined) ?? []],
    index: 0,
  }));
  const [selected, setSelected] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const path = nav.stack[nav.index];
  const folderName = path[path.length - 1] ?? "My Computah";

  useEffect(() => {
    useDesktop.getState().setTitle(win.id, folderName);
  }, [win.id, folderName]);

  const listing = root ? listDir(root, path) : null;
  const nodes = listing?.ok ? [...listing.nodes].sort(cmp) : [];

  const reset = () => {
    setSelected(null);
    setRenaming(null);
    setMessage(null);
  };
  const go = (target: string[]) => {
    setNav((n) => ({
      stack: [...n.stack.slice(0, n.index + 1), target],
      index: n.index + 1,
    }));
    reset();
  };

  const step = (dx: number) => {
    setNav((n) => {
      const i = n.index + dx;
      return i >= 0 && i < n.stack.length ? { ...n, index: i } : n;
    });
    reset();
  };

  const goTo = (target: string[]): boolean => {
    const node = root && getNode(root, target);
    if (!node || !isFolder(node)) return false;
    if (toPathString(target) !== toPathString(path)) go(target);
    return true;
  };

  const openItem = (node: FSNode) =>
    isFolder(node) ? go([...path, node.name]) : openPath([...path, node.name]);

  const createItem = (kind: "folder" | "file") => {
    setMessage(null);
    const taken = new Set(nodes.map((n) => n.name));
    const base = kind === "folder" ? "New Folder" : "New Text Document";
    const ext = kind === "folder" ? "" : ".txt";
    let name = base + ext;
    for (let i = 2; taken.has(name); ++i) {
      name = `${base} (${i})${ext}`;
    }

    const target = [...path, name];
    const fs = useFS.getState();
    const res = kind === "folder" ? fs.mkdir(target) : fs.writeFile(target, "");
    if (!res.ok) return setMessage(res.error);
    setSelected(name);
    setRenaming(name);
  };

  const finishRename = (oldName: string, value: string | null) => {
    setRenaming(null);
    const newName = value?.trim();
    if (!newName || newName === oldName) return;
    if (newName.includes("/")) return setMessage('A file cannot contain "/');

    const res = useFS.getState().move([...path, oldName], [...path, newName]);
    if (!res.ok) return setMessage(res.error);
    setSelected(newName);
  };

  const deleteSelected = () => {
    if (!selected) return;
    if (!window.confirm(`Are you sure you want to delete '${selected}'?`))
      return;
    const res = useFS.getState().remove([...path, selected]);
    if (!res.ok) return setMessage(res.error);
    setSelected(null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "F2" && selected) setRenaming(selected);
    else if (e.key === "Delete") deleteSelected();
    else if (e.key === "Enter" && selected) {
      const node = nodes.find((n) => n.name === selected);
      if (node) openItem(node);
    } else if (e.key === "Backspace" && path.length) go(path.slice(0, -1));
  };

  return (
    <div className="explorer" tabIndex={0} onKeyDown={onKeyDown}>
      <div className="ex-toolbar">
        <button disabled={nav.index === 0} onClick={() => step(-1)}>
          <ArrowLeft size={16} />
          Back
        </button>
        <button
          disabled={nav.index >= nav.stack.length - 1}
          onClick={() => step(1)}
        >
          <ArrowRight size={16} />
        </button>

        <button
          disabled={path.length === 0}
          onClick={() => go(path.slice(0, -1))}
        >
          <ArrowUp size={16} />
          ..
        </button>
        <span className="ex-sep"></span>

        <button onClick={() => createItem("folder")}>
          <FolderPlus size={16} />
          New Folder
        </button>

        <button onClick={() => createItem("file")}>
          <FilePlus size={16} />
          New File
        </button>

        <button
          disabled={!selected}
          onClick={() => selected && setRenaming(selected)}
        >
          <Pencil size={16} />
          Rename
        </button>
        <button disabled={!selected} onClick={deleteSelected}>
          <Trash2 size={16} /> Delete
        </button>
      </div>

      <div className="ex-address">
        <label>Address</label>
        <AddressBar
          key={toPathString(path)}
          path={path}
          onGo={goTo}
        ></AddressBar>
      </div>

      <div className="ex-files" onClick={() => setSelected(null)}>
        {listing && !listing.ok ? (
          <p className="ex-empty">{listing.error}</p>
        ) : nodes.length === 0 ? (
          <p className="ex-empty">This folder is empty.</p>
        ) : (
          nodes.map((n) => (
            <Item
              key={n.name}
              node={n}
              selected={selected === n.name}
              renaming={renaming === n.name}
              onSelect={() => {
                setSelected(n.name);
                setMessage(null);
              }}
              onOpen={() => openItem(n)}
              onRenameDone={(v) => finishRename(n.name, v)}
            />
          ))
        )}
      </div>

      <div className={`ex-status${message ? " error" : ""}`}>
        {message ??
          (selected ? "1 object selected" : `${nodes.length} object(s)`)}
      </div>
    </div>
  );
}
