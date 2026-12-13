import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./ContextMenu.css";

export type MenuItem =
  | { separator: true }
  | {
      label: string;
      onClick: () => void;
      disabled?: boolean;
      bold?: boolean;
      checked?: boolean;
    };

export default function ContextMenu({
  x,
  y,
  items,
  onClose,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) {
      const r = el.getBoundingClientRect();
      el.style.left = `${Math.max(0, Math.min(x, window.innerWidth - r.width))}px`;
      el.style.top = `${Math.max(0, Math.min(y, window.innerHeight - r.height))}px`;
    }

    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();

    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("blur", onClose);

    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("blur", onClose);
    };
  }, [x, y, onClose]);

  return createPortal(
    <div
      ref={ref}
      className="ctx-menu"
      style={{ left: x, top: y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, i) =>
        "separator" in item ? (
          <hr key={i}> </hr>
        ) : (
          <button
            key={i}
            className={`ctx-item${item.bold ? " bold" : ""}`}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick();
            }}
          >
            <span className="ctx-check">{item.checked ? "✓" : ""}</span>
            {item.label}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
