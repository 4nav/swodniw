# swodniw

A Windows XP desktop clone that runs in your browser. Open applications, move windows around, browse files, and use the command prompt. Everything runs locally in your tab.

## Try it

**[Open swodniw](https://swodniw.vercel.app)**

## Features

- **Desktop**: Open multiple windows, move and resize them, minimize, maximize, and switch between applications.
- **File Explorer**: Browse the virtual filesystem in icon, list, or details view. Navigate folders, search, and sort files.
- **File operations**: Create, rename, copy, cut, paste, and delete files and folders. Supports multi-selection and keyboard shortcuts.
- **Command Prompt**: Navigate directories, manage files, redirect output, use command history, and autocomplete commands and paths with Tab.
- **Notepad**: Create and edit text files, save them to the filesystem, and toggle word wrap.
- **Persistence**: Files and folders are saved in IndexedDB, so they stay after you close or reload the tab.
- **Home screen**: Still on the TODO list. Haven't implemented it yet.

## Getting started

You'll need Node.js and npm.

```bash
git clone https://github.com/4nav/swodniw.git
cd swodniw
npm install
npm run dev
```

Open the local URL printed by Vite.

## Tech stack

- React 19
- TypeScript
- Vite
- Zustand
- IndexedDB (`idb`)
- Lucide React

BUILT FOR HACKCLUB TERRA W8
