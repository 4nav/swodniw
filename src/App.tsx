import { useDesktop, type AppId } from "./store/desktopStore";
import { appMeta } from "./apps/registry";
import Window from "./components/Window/Window";
import Taskbar from "./components/Taskbar/Taskbar";

const TEST_APPS: AppId[] = ["notepad", "terminal", "explorer"];

export default function App() {
  const windows = useDesktop((s) => s.windows);
  const open = useDesktop((s) => s.open);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#3a6ea5" }}>
      {TEST_APPS.map((a) => (
        <button key={a} onClick={() => open(a, { title: appMeta[a].label })}>
          {a}
        </button>
      ))}

      <div className="window-layer">
        {windows.map((w) => (
          <Window key={w.id} win={w}>
            <p style={{ padding: 8 }}>{w.title}</p>
          </Window>
        ))}
      </div>

      <Taskbar />
    </div>
  );
}
