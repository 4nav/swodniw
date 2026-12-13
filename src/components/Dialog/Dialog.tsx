import { useEffect, type ReactNode } from "react";
import "./Dialog.css";

export type DialogButton = {
  label: string;
  onClick: () => void;
  primary?: boolean;
};

export default function Dialog({
  title,
  children,
  buttons,
  onClose,
}: {
  title: string;
  children: ReactNode;
  buttons: DialogButton[];
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="dlg-shade"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="dlg" role="dialog">
        <div className="dlg-title">{title}</div>
        <div className="dlg-body">{children}</div>
        <div className="dlg-btns">
          {buttons.map((b) => (
            <button key={b.label} autoFocus={b.primary} onClick={b.onClick}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
