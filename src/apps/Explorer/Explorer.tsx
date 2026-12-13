import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ClipboardPaste,
  Copy,
  File as FileIcon,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  Pencil,
  Scissors,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useDesktop, type WindowState } from "../../store/desktopStore";
import { useFS } from "../../store/fsStore";
import { pasteIn, useClipboard } from "../../store/clipboardStore";
import { listDir, search } from "../../filesystem/ops";
import {
  getNode,
  isFile,
  isFolder,
  resolvePath,
  toPathString,
  type FolderNode,
  type FSNode,
} from "../../filesystem/filesystem";
import {
  getKind,
  getTypeLabel,
  type FileKind,
} from "../../filesystem/fileTypes";
import ContextMenu, {
  type MenuItem,
} from "../../components/ContextMenu/ContextMenu";
import Dialog from "../../components/Dialog/Dialog";
import { openPath } from "../launch";
import "./Explorer.css";

const kindIcon: Record<FileKind, LucideIcon> = {
  folder: Folder,
  text: FileText,
  image: ImageIcon,
  unknown: FileIcon,
};

type ViewMode = "icons" | "list" | "details";
type SortKey = "name" | "type" | "size" | "modified";

type Entry = {
  node: FSNode;
  dir: string[];
  key: string;
};

const SORT_LABELS: Record<SortKey, string> = {
  name: "Name",
  type: "Type",
  size: "Size",
  modified: "Date Modified",
};

const sizeOf = (n: FSNode) => (isFile(n) ? n.content.length : 0);

const formatKB = (bytes: number) =>
  `${Math.ceil(bytes / 1024).toLocaleString()}KB`;

const formatDate = (t: number) =>
  new Date(t).toLocaleString([], {
    dateStyle: "short",
    timeStyle: "short",
  });

const pathOf = (e: Entry) => [...e.dir, e.node.name];

function dfs(folder: FolderNode) {
  const total = { files: 0, folders: 0, bytes: 0 };

  for (const child of Object.values(folder.children)) {
    if (isFolder(child)) {
      const sub = dfs(child);
      total.folders += 1 + sub.folders;
      total.files += sub.files;
      total.bytes += sub.bytes;
    } else {
      total.files++;
      total.bytes += child.content.length;
    }
  }
  return total;
}

function cmp(sort: { key: SortKey; desc: boolean }) {
  return (a: Entry, b: Entry) => {
    const folders = Number(isFolder(b.node)) - Number(isFolder(a.node));
    if (folders) return folders;

    let c = 0;
    if (sort.key === "type") {
      c = getTypeLabel(a.node).localeCompare(getTypeLabel(b.node));
    } else if (sort.key === "size") {
      c = sizeOf(a.node) - sizeOf(b.node);
    } else if (sort.key === "modified") {
      c = a.node.modified - b.node.modified;
    }

    if (c == 0) {
      c = a.node.name.localeCompare(b.node.name, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    }

    return sort.desc ? -c : c;
  };
}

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

type ItemProps = {
  entry: Entry;
  selected: boolean;
  cut: boolean;
  renaming: boolean;
  showDir: boolean;
  iconSize: number;
  onClick: (e: MouseEvent) => void;
  onOpen: () => void;
  onContext: (e: MouseEvent) => void;
  onRenameDone: (value: string | null) => void;
};

const stateClasses = (p: ItemProps, kind: FileKind) =>
  `${kind}${p.selected ? " selected" : ""}${p.cut ? " cut" : ""}`;

function Item(p: ItemProps) {
  const { node } = p.entry;
  const kind = getKind(node);
  const Icon = kindIcon[kind];

  return (
    <div
      className={`ex-item ${stateClasses(p, kind)}`}
      title={p.showDir ? toPathString(p.entry.dir) : undefined}
      onClick={p.onClick}
      onDoubleClick={(e) => {
        e.stopPropagation();
        p.onOpen();
      }}
      onContextMenu={p.onContext}
    >
      <Icon size={p.iconSize} strokeWidth={1.5} />

      {p.renaming ? (
        <Rename initial={node.name} onDone={p.onRenameDone} />
      ) : (
        <span className="ex-label">{node.name}</span>
      )}
    </div>
  );
}

function Row(p: ItemProps) {
  const { node, dir } = p.entry;
  const kind = getKind(node);
  const Icon = kindIcon[kind];

  return (
    <tr
      className={`ex-row ${stateClasses(p, kind)}`}
      onClick={p.onClick}
      onDoubleClick={(e) => {
        e.stopPropagation();
        p.onOpen();
      }}
      onContextMenu={p.onContext}
    >
      <td className="ex-name">
        <Icon size={16} strokeWidth={1.5} />
        {p.renaming ? (
          <Rename initial={node.name} onDone={p.onRenameDone} />
        ) : (
          <span className="ex-label">{node.name}</span>
        )}
      </td>

      {p.showDir && <td>{toPathString(dir)}</td>}

      <td className="ex-num">
        {isFile(node) ? formatKB(node.content.length) : ""}
      </td>

      <td>{getTypeLabel(node)}</td>
      <td>{formatDate(node.modified)}</td>
    </tr>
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
  const clip = useClipboard();

  const [nav, setNav] = useState(() => ({
    stack: [(win.props?.path as string[] | undefined) ?? []],
    index: 0,
  }));
  const [view, setView] = useState<ViewMode>("icons");
  const [sort, setSort] = useState<{
    key: SortKey;
    desc: boolean;
  }>({ key: "name", desc: false });

  const [query, setQuery] = useState("");

  const [selected, setSelected] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    items: MenuItem[];
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Entry[] | null>(null);

  const [propsOf, setPropsOf] = useState<{
    node: FSNode;
    dir: string[];
  } | null>(null);

  const path = nav.stack[nav.index];
  const folderName = path[path.length - 1] ?? "My Computah";

  useEffect(() => {
    useDesktop.getState().setTitle(win.id, folderName);
  }, [win.id, folderName]);

  const searching = query.trim() !== "";
  const listing = root ? listDir(root, path) : null;

  const raw: { dir: string[]; node: FSNode }[] = !root
    ? []
    : searching
      ? search(root, path, query)
      : listing?.ok
        ? listing.nodes.map((node) => ({ dir: path, node }))
        : [];
  const nodes: Entry[] = raw
    .map(({ dir, node }) => ({
      dir,
      node,
      key: toPathString([...dir, node.name]),
    }))
    .sort(cmp(sort));

  const selectedEntries = nodes.filter((e) => selected.includes(e.key));

  const cutKeys = clip.mode === "cut" ? clip.items.map(toPathString) : [];

  const clickEntry = (e: MouseEvent, entry: Entry) => {
    e.stopPropagation();
    setMessage(null);

    if (e.shiftKey && anchor) {
      const a = nodes.findIndex((x) => x.key === anchor);
      const b = nodes.findIndex((x) => x.key === entry.key);

      if (a >= 0 && b >= 0) {
        setSelected(
          nodes.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.key),
        );
        return;
      }
    }

    if (e.ctrlKey || e.metaKey) {
      setSelected((s) =>
        s.includes(entry.key)
          ? s.filter((k) => k !== entry.key)
          : [...s, entry.key],
      );

      setAnchor(entry.key);
      return;
    }

    setSelected([entry.key]);
    setAnchor(entry.key);
  };

  const reset = () => {
    setSelected([]);
    setAnchor(null);
    setRenaming(null);
    setMessage(null);
    setQuery("");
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

  const openEntry = (e: Entry) =>
    isFolder(e.node) ? go(pathOf(e)) : openPath(pathOf(e));

  const createItem = (kind: "folder" | "file") => {
    if (searching) return;
    setMessage(null);
    const taken = new Set(nodes.map((n) => n.node.name));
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

    const key = toPathString(target);

    setSelected([key]);
    setAnchor(key);
    setRenaming(key);
  };

  const finishRename = (entry: Entry, value: string | null) => {
    setRenaming(null);
    const newName = value?.trim();
    if (!newName || newName === entry.node.name) return;
    if (newName.includes("/")) return setMessage('A file cannot contain "/"');

    const res = useFS.getState().move(pathOf(entry), [...entry.dir, newName]);
    if (!res.ok) return setMessage(res.error);

    const key = toPathString([...entry.dir, newName]);
    setSelected([key]);
    setAnchor(key);
  };

  const askDelete = (targets: Entry[]) => {
    if (targets.length) setConfirmDelete(targets);
  };

  const doDelete = (targets: Entry[]) => {
    setConfirmDelete(null);

    for (const t of targets) {
      const res = useFS.getState().remove(pathOf(t));

      if (!res.ok) {
        setMessage(res.error);
        break;
      }
    }
    setSelected([]);
  };

  const toClipboard = (targets: Entry[], mode: "copy" | "cut") => {
    if (targets.length) {
      useClipboard.getState().set(targets.map(pathOf), mode);
    }
  };

  const paste = () => {
    if (searching) return;

    setMessage(pasteIn(path));
    setSelected([]);
  };

  const showProps = (node: FSNode, dir: string[]) => setPropsOf({ node, dir });

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, desc: !s.desc } : { key, desc: false },
    );

  const viewItems = (): MenuItem[] =>
    (["icons", "list", "details"] as ViewMode[]).map((v) => ({
      label: v[0].toUpperCase() + v.slice(1),
      checked: view === v,
      onClick: () => setView(v),
    }));

  const sortItems = (): MenuItem[] =>
    (Object.keys(SORT_LABELS) as SortKey[]).map((k) => ({
      label: SORT_LABELS[k],
      checked: sort.key === k,
      onClick: () => setSort({ key: k, desc: false }),
    }));

  const onBlankContext = (e: MouseEvent) => {
    e.preventDefault();
    setSelected([]);
    const folder = root && getNode(root, path);
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        ...viewItems(),
        { separator: true },
        {
          label: "New Folder",
          disabled: searching,
          onClick: () => createItem("folder"),
        },
        {
          label: "New Text Document",
          disabled: searching,
          onClick: () => createItem("file"),
        },
        { separator: true },
        { label: "Paste", disabled: searching || !clip.mode, onClick: paste },
        { separator: true },
        {
          label: "Properties",
          disabled: !folder,
          onClick: () => folder && showProps(folder, path.slice(0, -1)),
        },
      ],
    });
  };

  const onEntryContext = (e: MouseEvent, entry: Entry) => {
    e.preventDefault();
    e.stopPropagation();
    let targets = selectedEntries;
    if (!selected.includes(entry.key)) {
      targets = [entry];
      setSelected([entry.key]);
      setAnchor(entry.key);
    }

    const one = targets.length === 1;
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          label: "Open",
          bold: true,
          disabled: !one,
          onClick: () => openEntry(targets[0]),
        },
        { separator: true },
        { label: "Cut", onClick: () => toClipboard(targets, "cut") },
        { label: "Copy", onClick: () => toClipboard(targets, "copy") },
        { separator: true },
        { label: "Delete", onClick: () => askDelete(targets) },
        {
          label: "Rename",
          disabled: !one,
          onClick: () => setRenaming(targets[0].key),
        },
        { separator: true },
        {
          label: "Properties",
          disabled: !one,
          onClick: () => showProps(targets[0].node, targets[0].dir),
        },
      ],
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();

    if (mod && k === "a") {
      e.preventDefault();
      setSelected(nodes.map((x) => x.key));
    } else if (mod && k === "c") {
      toClipboard(selectedEntries, "copy");
    } else if (mod && k === "x") {
      toClipboard(selectedEntries, "cut");
    } else if (mod && k === "v") {
      paste();
    } else if (e.key === "F2" && selectedEntries.length === 1) {
      setRenaming(selectedEntries[0].key);
    } else if (e.key === "Delete") {
      askDelete(selectedEntries);
    } else if (e.key === "Enter" && selectedEntries.length === 1) {
      openEntry(selectedEntries[0]);
    } else if (e.key === "Backspace" && path.length) {
      go(path.slice(0, -1));
    }
  };

  const itemProps = (entry: Entry): ItemProps => ({
    entry,
    selected: selected.includes(entry.key),
    cut: cutKeys.includes(entry.key),
    renaming: renaming === entry.key,
    showDir: searching,
    iconSize: view === "icons" ? 40 : 16,
    onClick: (e) => clickEntry(e, entry),
    onOpen: () => openEntry(entry),
    onContext: (e) => onEntryContext(e, entry),
    onRenameDone: (v) => finishRename(entry, v),
  });

  const arrow = (k: SortKey) =>
    sort.key === k ? (sort.desc ? " ▼" : " ▲") : "";
  const one = selectedEntries.length === 1;

  const statusText = message
    ? message
    : searching
      ? `${nodes.length} result(s) for "${query.trim()}"`
      : selectedEntries.length
        ? `${selectedEntries.length} object(s) selected`
        : `${nodes.length} object(s)`;

  return (
    <div
      className="explorer"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ex-toolbar">
        <button disabled={nav.index === 0} onClick={() => step(-1)}>
          <ArrowLeft size={16} />
          Back
        </button>
        <button
          title="Forward"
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
        <span className="ex-sep" />
        <button disabled={searching} onClick={() => createItem("folder")}>
          <FolderPlus size={16} />
          New Folder
        </button>
        <button disabled={searching} onClick={() => createItem("file")}>
          <FilePlus size={16} />
          New File
        </button>
        <span className="ex-sep" />
        <button
          title="Cut"
          disabled={!selectedEntries.length}
          onClick={() => toClipboard(selectedEntries, "cut")}
        >
          <Scissors size={16} />
        </button>
        <button
          title="Copy"
          disabled={!selectedEntries.length}
          onClick={() => toClipboard(selectedEntries, "copy")}
        >
          <Copy size={16} />
        </button>
        <button
          title="Paste"
          disabled={searching || !clip.mode}
          onClick={paste}
        >
          <ClipboardPaste size={16} />
        </button>
        <span className="ex-sep" />
        <button
          disabled={!one}
          onClick={() => one && setRenaming(selectedEntries[0].key)}
        >
          <Pencil size={16} />
          Rename
        </button>
        <button
          disabled={!selectedEntries.length}
          onClick={() => askDelete(selectedEntries)}
        >
          <Trash2 size={16} />
          Delete
        </button>
        <span className="ex-sep" />
        <button
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setMenu({
              x: r.left,
              y: r.bottom,
              items: [...viewItems(), { separator: true }, ...sortItems()],
            });
          }}
        >
          <LayoutGrid size={16} />
          View
          <ChevronDown size={12} />
        </button>
      </div>

      <div className="ex-address">
        <label>Address</label>
        <AddressBar key={toPathString(path)} path={path} onGo={goTo} />
        <input
          className="ex-search"
          placeholder="Search"
          value={query}
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected([]);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") setQuery("");
          }}
        />
      </div>

      <div
        className={`ex-files ${view}`}
        onClick={() => {
          setSelected([]);
          setMessage(null);
        }}
        onContextMenu={onBlankContext}
      >
        {listing && !listing.ok ? (
          <p className="ex-empty">{listing.error}</p>
        ) : nodes.length === 0 ? (
          <p className="ex-empty">
            {searching
              ? "No items match your search."
              : "This folder is empty."}
          </p>
        ) : view === "details" ? (
          <table className="ex-table">
            <thead>
              <tr>
                <th onClick={() => toggleSort("name")}>Name{arrow("name")}</th>
                {searching && <th>In Folder</th>}
                <th onClick={() => toggleSort("size")}>Size{arrow("size")}</th>
                <th onClick={() => toggleSort("type")}>Type{arrow("type")}</th>
                <th onClick={() => toggleSort("modified")}>
                  Date Modified{arrow("modified")}
                </th>
              </tr>
            </thead>
            <tbody>
              {nodes.map((en) => (
                <Row key={en.key} {...itemProps(en)} />
              ))}
            </tbody>
          </table>
        ) : (
          nodes.map((en) => <Item key={en.key} {...itemProps(en)} />)
        )}
      </div>

      <div className={`ex-status${message ? " error" : ""}`}>{statusText}</div>

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menu.items}
          onClose={() => setMenu(null)}
        />
      )}

      {confirmDelete && (
        <Dialog
          title="Confirm File Delete"
          onClose={() => setConfirmDelete(null)}
          buttons={[
            {
              label: "Yes",
              primary: true,
              onClick: () => doDelete(confirmDelete),
            },
            { label: "No", onClick: () => setConfirmDelete(null) },
          ]}
        >
          <p>
            {confirmDelete.length === 1
              ? `Are you sure you want to delete '${confirmDelete[0].node.name}'?`
              : `Are you sure you want to delete these ${confirmDelete.length} items?`}
          </p>
        </Dialog>
      )}

      {propsOf && (
        <Dialog
          title={`${propsOf.node.name || "My Computah"} Properties`}
          onClose={() => setPropsOf(null)}
          buttons={[
            { label: "OK", primary: true, onClick: () => setPropsOf(null) },
          ]}
        >
          <PropsTable node={propsOf.node} dir={propsOf.dir} />
        </Dialog>
      )}
    </div>
  );
}

function PropsTable({ node, dir }: { node: FSNode; dir: string[] }) {
  const tree = isFolder(node) ? dfs(node) : null;
  const rows: [string, string][] = [
    ["Name", node.name || "My Computah"],
    ["Type", getTypeLabel(node)],
    ["Location", toPathString(dir)],
    ["Size", formatKB(tree ? tree.bytes : sizeOf(node))],
    ...(tree
      ? ([["Contains", `${tree.files} file(s), ${tree.folders} folder(s)`]] as [
          string,
          string,
        ][])
      : []),
    ["Created", formatDate(node.created)],
    ["Modified", formatDate(node.modified)],
  ];

  return (
    <table className="ex-props">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th>{k}:</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
