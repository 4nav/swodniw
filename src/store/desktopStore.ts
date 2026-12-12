import { create } from "zustand";

export type AppId =
  | "explorer"
  | "terminal"
  | "notepad"
  | "browser"
  | "calculator"
  | "paint"
  | "settings"
  | "imageviewer";

export type Bounds = { x: number; y: number; width: number; height: number };

export interface WindowState extends Bounds {
  id: string;
  appId: AppId;
  title: string;
  minimized: boolean;
  maximized: boolean;
  z: number;
  props?: Record<string, unknown>;
}

interface OpenOptions {
  title?: string;
  props?: Record<string, unknown>;
  bounds?: Partial<Bounds>;
}
interface DesktopState {
  windows: WindowState[];
  focusedId: string | null;
  nextZ: number;
  startOpen: boolean;
  setStartOpen: (open: boolean) => void;

  open: (appId: AppId, opts?: OpenOptions) => string;
  close: (id: string) => void;
  focus: (id: string) => void;
  minimize: (id: string) => void;
  toggleMaximize: (id: string) => void;
  toggleFromTaskbar: (id: string) => void;
  setBounds: (id: string, bounds: Partial<Bounds>) => void;
  setTitle: (id: string, title: string) => void;
}

const DEFAULT_SIZE = { width: 640, height: 440 };

export const useDesktop = create<DesktopState>((set, get) => {
  const patch = (id: string, changes: Partial<WindowState>) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, ...changes } : w)),
    }));

  const topVisible = (windows: WindowState[]) =>
    windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0]?.id ??
    null;

  return {
    windows: [],
    focusedId: null,
    nextZ: 1,
    startOpen: false,
    open: (appId, opts = {}) => {
      const id = crypto.randomUUID();
      const offset = (get().windows.length % 8) * 28;
      const win: WindowState = {
        id,
        appId,
        title: opts.title ?? appId,
        minimized: false,
        maximized: false,
        z: get().nextZ,
        props: opts.props,
        x: 60 + offset,
        y: 40 + offset,
        ...DEFAULT_SIZE,
        ...opts.bounds,
      };
      set((s) => ({
        windows: [...s.windows, win],
        focusedId: id,
        nextZ: s.nextZ + 1,
      }));
      return id;
    },

    close: (id) =>
      set((s) => {
        const windows = s.windows.filter((w) => w.id !== id);
        return {
          windows,
          focusedId: s.focusedId === id ? topVisible(windows) : s.focusedId,
        };
      }),
    focus: (id) => {
      const { nextZ } = get();
      patch(id, { z: nextZ, minimized: false });
      set({ focusedId: id, nextZ: nextZ + 1 });
    },
    minimize: (id) => {
      patch(id, { minimized: true });
      if (get().focusedId === id) set({ focusedId: topVisible(get().windows) });
    },
    toggleMaximize: (id) => {
      const w = get().windows.find((w) => w.id === id);
      if (w) patch(id, { maximized: !w.maximized });
      get().focus(id);
    },
    toggleFromTaskbar: (id) => {
      const w = get().windows.find((w) => w.id === id);
      if (!w) return;
      if (w.minimized || get().focusedId !== id) get().focus(id);
      else get().minimize(id);
    },

    setBounds: (id, bounds) => patch(id, bounds),
    setTitle: (id, title) => patch(id, { title }),
    setStartOpen: (open) => set({ startOpen: open }),
  };
});
