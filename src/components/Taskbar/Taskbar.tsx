import { useEffect, useState } from "react";
import { Volume2, Wifi } from "lucide-react";
import { useDesktop } from "../../store/desktopStore";
import { appMeta } from "../../apps/registry";
import "./Taskbar.css";

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 100);
    return () => clearInterval(t);
  }, []);

  return (
    <span className="tray-clock">
      {now.toLocaleDateString([], { hour: "numeric", minute: "2-digit" })}
    </span>
  );
}

export default function Taskbar() {
  const windows = useDesktop((s) => s.windows);
  const focusedId = useDesktop((s) => s.focusedId);
  const toggle = useDesktop((s) => s.toggleFromTaskbar);

  return (
    <div className="taskbar">
      <button className="start-button">
        <span className="start-flag">
          <i />
          <i />
          <i />
        </span>
        <span className="start-label">start</span>
      </button>

      <div className="taskbar-tasks">
        {windows.map((w) => {
          const { Icon } = appMeta[w.appId];
          const active = focusedId === w.id && !w.minimized;
          return (
            <button
              key={w.id}
              className={`task-btn${active ? " active" : ""}`}
              onClick={() => toggle(w.id)}
            >
              <Icon size={14} />
              <span>{w.title}</span>
            </button>
          );
        })}
      </div>

      <div className="taskbar-tray">
        <Wifi size={14} />
        <Volume2 size={14} />
        <Clock />
      </div>
    </div>
  );
}
