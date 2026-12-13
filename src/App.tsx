import { useEffect } from "react";
import { useDesktop, type AppId } from "./store/desktopStore";
import { useFS } from "./store/fsStore";
import { appMeta } from "./apps/registry";
import { getAppComponent } from "./apps/appComponents";
import Window from "./components/Window/Window";
import Taskbar from "./components/Taskbar/Taskbar";

const TEST_APPS: AppId[] = ["notepad", "terminal", "explorer"];

export default function App() {
  const windows = useDesktop((s) => s.windows);
  const open = useDesktop((s) => s.open);
  const root = useFS((s) => s.root);

  useEffect(() => {
    void useFS.getState().init();
  }, []);

  if (!root) return null;

  return (
    <div style={{ position: "fixed", inset: 0, background: "#3a6ea5" }}>
      {TEST_APPS.map((a) => (
        <button key={a} onClick={() => open(a, { title: appMeta[a].label })}>
          {a}
        </button>
      ))}
      <button
        onClick={() =>
          open("notepad", { props: { path: ["Documents", "welcome.txt"] } })
        }
      >
        open welcome.txt
      </button>

      <div className="window-layer">
        {windows.map((w) => {
          const AppComponent = getAppComponent(w.appId);
          return (
            <Window key={w.id} win={w}>
              <AppComponent win={w} />
            </Window>
          );
        })}
      </div>

      <Taskbar />
    </div>
  );
}
