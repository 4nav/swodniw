import { useEffect, useState } from "react";
import {
  ChevronRight,
  Download,
  FolderOpen,
  Image as ImageIcon,
  LogOut,
  Music,
  Power,
  User,
  type LucideIcon,
} from "lucide-react";
import { useDesktop, type AppId } from "../../store/desktopStore";
import { appMeta } from "../../apps/registry";
import "./StartMenu.css";

const USER_NAME = "unorz";
const PINNED: AppId[] = [
  "browser",
  "terminal",
  "notepad",
  "calculator",
  "paint",
];
const ALL_APPS = Object.keys(appMeta) as AppId[];
const PLACES: { label: string; path: string[]; Icon: LucideIcon }[] = [
  { label: "My Documents", path: ["Documents"], Icon: FolderOpen },
  { label: "My Pictures", path: ["Pictures"], Icon: ImageIcon },
  { label: "My Music", path: ["Music"], Icon: Music },
  { label: "Downloads", path: ["Downloads"], Icon: Download },
];

const closeMenu = () => useDesktop.getState().setStartOpen(false);

function launch(
  id: AppId,
  extra: { title?: string; props?: Record<string, unknown> } = {},
) {
  useDesktop.getState().open(id, { title: appMeta[id].label, ...extra });
  closeMenu();
}

function Menu() {
  const [showAll, setShowAll] = useState(false);
  const { Icon: SettingsIcon } = appMeta.settings;

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest(".start-menu") || t.closest(".start-button")) return;
      closeMenu();
    };

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeMenu();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="start-menu">
      <div className="sm-header">
        <div className="sm-avatar">
          <User size={28} />
        </div>
        <span>{USER_NAME}</span>
      </div>

      <div className="sm-body">
        <div className="sm-left">
          {PINNED.map((id) => {
            const { Icon, label } = appMeta[id];
            return (
              <button key={id} className="sm-item" onClick={() => launch(id)}>
                <Icon size={18} />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="sm-spacer" />

          <button
            className="sm-item sm-all"
            onClick={() => setShowAll((v) => !v)}
          >
            <span>All Programs</span> <ChevronRight size={16} />
          </button>

          {showAll && (
            <div className="sm-flyout">
              {ALL_APPS.map((id) => {
                const { Icon, label } = appMeta[id];
                return (
                  <button
                    key={id}
                    className="sm-item"
                    onClick={() => launch(id)}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="sm-right">
          {PLACES.map(({ label, path, Icon }) => (
            <button
              key={label}
              className="sm-item"
              onClick={() =>
                launch("explorer", { title: label, props: { path } })
              }
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
          <hr className="sm-sep" />
          <button className="sm-item" onClick={() => launch("settings")}>
            <SettingsIcon size={20} /> <span>Control Panel</span>
          </button>
        </div>
      </div>

      <div className="sm-footer">
        <button className="sm-foot-btn">
          <LogOut size={16} />
          Log Out
        </button>
        <button className="sm-foot-btn">
          <Power size={16} />
          Shut Down
        </button>
      </div>
    </div>
  );
}

export default function StartMenu() {
  const open = useDesktop((s) => s.startOpen);
  return open ? <Menu /> : null;
}
