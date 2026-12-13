import { useEffect, useState, type KeyboardEvent } from "react";
import { useDesktop, type WindowState } from "../../store/desktopStore";
import { useFS } from "../../store/fsStore";
import { readFile } from "../../filesystem/ops";
import { resolvePath, toPathString } from "../../filesystem/filesystem";
import "./Notepad.css";

const DEFAULT_SAVE_PATH = "/Documents/Untitled.txt";

function initialText(path?: string[]) {
  if (!path) return "";
  const root = useFS.getState().root;
  const res = root ? readFile(root, path) : undefined;
  return res?.ok ? res.content : "";
}

export default function Notepad({ win }: { win: WindowState }) {
  const startPath = win.props?.path as string[] | undefined;

  const [path, setPath] = useState<string[] | undefined>(startPath);
  const [text, setText] = useState(() => initialText(startPath));
  const [savedText, setSavedText] = useState(text);
  const [wrap, setWrap] = useState(true);
  const [menu, setMenu] = useState<"file" | "format" | null>(null);
  const [saveAs, setSaveAs] = useState<{
    value: string;
    error?: string;
  } | null>(null);

  const dirty = text !== savedText;
  const name = path ? path[path.length - 1] : "Untitled";

  useEffect(() => {
    useDesktop
      .getState()
      .setTitle(win.id, `${dirty ? "*" : ""}${name} - Notepad`);
  }, [win.id, name, dirty]);

  const writeTo = (target: string[]): string | null => {
    const res = useFS.getState().writeFile(target, text);
    if (!res.ok) return res.error;
    setPath(target);
    setSavedText(text);
    return null;
  };

  const save = () => {
    if (!path) return setSaveAs({ value: DEFAULT_SAVE_PATH });
    const err = writeTo(path);
    if (err) setSaveAs({ value: toPathString(path), error: err });
  };

  const confirmSaveAs = () => {
    if (!saveAs) return;
    const target = resolvePath(saveAs.value);
    if (target.length === 0)
      return setSaveAs({ ...saveAs, error: "Enter a file name" });

    const err = writeTo(target);
    setSaveAs(err ? { ...saveAs, error: err } : null);
  };

  const newFile = () => {
    if (dirty && !window.confirm("The text has changed. Discard Changes?"))
      return;
    setPath(undefined);
    setText("");
    setSavedText("");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
  };

  const pick = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };

  return (
    <div className="notepad" onKeyDown={onKeyDown}>
      <div className="np-menubar">
        <div className="np-menu-wrap">
          <button
            className={`np-menu-btn${menu === "file" ? " open" : ""}`}
            onClick={() => setMenu(menu === "file" ? null : "file")}
          >
            File
          </button>

          {menu === "file" && (
            <div className="np-dropdown">
              <button onClick={pick(newFile)}>New</button>
              <button onClick={pick(save)}>
                Save <kbd>Ctrl + S</kbd>
              </button>
              <button
                onClick={pick(() =>
                  setSaveAs({
                    value: path ? toPathString(path) : DEFAULT_SAVE_PATH,
                  }),
                )}
              >
                Save As…
              </button>
            </div>
          )}
        </div>

        <div className="np-menu-wrap">
          <button
            className={`np-menu-btn${menu === "format" ? " open" : ""}`}
            onClick={() => setMenu(menu === "format" ? null : "format")}
          >
            Format
          </button>

          {menu === "format" && (
            <div className="np-dropdown">
              <button onClick={pick(() => setWrap((w) => !w))}>
                <span>{wrap ? "✓ " : ""}Word Wrap</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <textarea
        className="np-text"
        value={text}
        wrap={wrap ? "soft" : "off"}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
      />

      {menu && <div className="np-backdrop" onClick={() => setMenu(null)} />}

      {saveAs && (
        <div className="np-shade">
          <div className="np-dialog">
            <div className="np-dialog-title">Save As</div>
            <div className="np-dialog-body">
              <label>File Path:</label>
              <input
                className="np-dialog-input"
                autoFocus
                value={saveAs.value}
                onChange={(e) => setSaveAs({ value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmSaveAs();
                  if (e.key === "Escape") setSaveAs(null);
                }}
              />

              {saveAs.error && <div className="np-error">{saveAs.error}</div>}
              <div className="np-dialog-btns">
                <button onClick={confirmSaveAs}>Save</button>
                <button onClick={() => setSaveAs(null)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
