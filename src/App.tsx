import { useDesktop } from "./store/desktopStore";
import Window from "./components/Window/Window";

export default function App() {
  const windows = useDesktop((s) => s.windows);
  const open = useDesktop((s) => s.open);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#3a6ea5" }}>
      <button onClick={() => open("notepad", { title: "Untitled - Notepad" })}>
        open window
      </button>
      {windows.map((w) => (
        <Window key={w.id} win={w}>
          <p style={{ padding: 8 }}>{w.title}</p>
        </Window>
      ))}
    </div>
  );
}
