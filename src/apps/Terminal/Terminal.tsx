import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useDesktop, type WindowState } from "../../store/desktopStore";
import { useFS } from "../../store/fsStore";
import {
  complete,
  existingPrefix,
  promptFor,
  runCommand,
  type Line,
} from "./commands";
import "./Terminal.css";

const MAX_LINES = 500;
const BANNER: Line[] = [
  [{ text: "SWODNIW [Version 1.0]" }],
  [{ text: "Type 'help' for a list of commands.", cls: "dim" }],
  [{ text: "" }],
];

export default function Terminal({ win }: { win: WindowState }) {
  const root = useFS((s) => s.root);
  const [lines, setLines] = useState<Line[]>(BANNER);
  const [rawCwd, setCwd] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  const histIdx = useRef(-1);
  const draft = useRef("");
  const screen = useRef<HTMLDivElement>(null);
  const inputEl = useRef<HTMLInputElement>(null);
  const focused = useDesktop((s) => s.focusedId === win.id) && !win.minimized;

  const cwd = existingPrefix(root, rawCwd);
  const prompt = promptFor(cwd);

  useEffect(() => {
    const el = screen.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, input]);
  // Tab only reaches our handler while the input has focus. Otherwise the browser walks
  // focus to the next button (the taskbar). So pull focus back to the prompt whenever
  // this window gets focus (open, restore, taskbar click)...
  useEffect(() => {
    if (!focused) return;
    const t = setTimeout(() => inputEl.current?.focus(), 0); // after the click's own focus handling
    return () => clearTimeout(t);
  }, [focused]);

  // ...and after any click inside the window (title bar, borders), unless text is selected.
  useEffect(() => {
    const frame = screen.current?.closest(".window");
    if (!frame) return;
    const refocus = () =>
      setTimeout(() => {
        if (frame.classList.contains("minimized")) return;
        if (!window.getSelection()?.toString()) inputEl.current?.focus();
      }, 0);
    frame.addEventListener("pointerup", refocus);
    return () => frame.removeEventListener("pointerup", refocus);
  }, []);
  const echoed = (text: string): Line => [{ text: prompt }, { text }];

  const submit = () => {
    const res = runCommand(input, cwd);
    setLines((prev) =>
      res.clear ? [] : [...prev, echoed(input), ...res.lines].slice(-MAX_LINES),
    );
    if (res.cwd) setCwd(res.cwd);
    if (input.trim())
      setHistory((h) => (h[h.length - 1] === input ? h : [...h, input]));
    histIdx.current = -1;
    setInput("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();

    if (e.key === "Enter") {
      submit();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      if (histIdx.current === -1) {
        draft.current = input;
        histIdx.current = history.length - 1;
      } else {
        histIdx.current = Math.max(0, histIdx.current - 1);
      }
      setInput(history[histIdx.current]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx.current === -1) return;
      histIdx.current += 1;
      if (histIdx.current >= history.length) {
        histIdx.current = -1;
        setInput(draft.current);
      } else {
        setInput(history[histIdx.current]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const res = complete(input, cwd);
      if (res.line !== input) setInput(res.line);
      else if (res.options.length > 1) {
        const choices: Line = [{ text: res.options.join("  "), cls: "dim" }];
        setLines((prev) => [...prev, echoed(input), choices].slice(-MAX_LINES));
      }
    }
  };

  return (
    <div
      className="terminal"
      ref={screen}
      onClick={() => {
        // clicking focuses the prompt, unless the user is selecting text to copy
        if (!window.getSelection()?.toString()) inputEl.current?.focus();
      }}
    >
      {lines.map((line, i) => (
        <div key={i} className="tm-line">
          {line.map((span, j) => (
            <span key={j} className={span.cls ? `tm-${span.cls}` : undefined}>
              {span.text}
            </span>
          ))}
          {line.every((s) => s.text === "") && "\u00a0"}
        </div>
      ))}

      <div className="tm-input-row">
        <span className="tm-prompt">{prompt}</span>
        <input
          ref={inputEl}
          autoFocus
          value={input}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            setInput(e.target.value);
            histIdx.current = -1;
          }}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
