import type { ComponentType } from "react";
import type { AppId, WindowState } from "../store/desktopStore";
import { appMeta } from "./registry";
import Notepad from "./Notepad/Notepad";
import Explorer from "./Explorer/Explorer";
import Terminal from "./Terminal/Terminal";

type AppProps = { win: WindowState };

function temp({ win }: AppProps) {
  return (
    <p style={{ padding: 8 }}>{appMeta[win.appId].label} isn't built yet.</p>
  );
}

const appComponents: Partial<Record<AppId, ComponentType<AppProps>>> = {
  notepad: Notepad,
  explorer: Explorer,
  terminal: Terminal,
};

export const getAppComponent = (id: AppId) => appComponents[id] ?? temp;
