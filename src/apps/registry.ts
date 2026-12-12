import {
  Folder,
  Terminal,
  FileText,
  Globe,
  Calculator,
  Paintbrush,
  Settings,
  Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";
import type { AppId } from "../store/desktopStore";

export const appMeta: Record<AppId, { label: string; Icon: LucideIcon }> = {
  explorer: { label: "Explorer", Icon: Folder },
  terminal: { label: "Command Prompt", Icon: Terminal },
  notepad: { label: "Notepad", Icon: FileText },
  browser: { label: "Internet Explorer", Icon: Globe },
  calculator: { label: "Calculator", Icon: Calculator },
  paint: { label: "Paint", Icon: Paintbrush },
  settings: { label: "Control Panel", Icon: Settings },
  imageviewer: { label: "Image Viewer", Icon: ImageIcon },
};
