# Notebook

An old-fashioned academia notebook for Windows. The window is just the book: 96 ruled parchment pages that curl when you turn them, bound in oxblood leather. Built with Tauri 2, React and three.js.

![An open notebook with writing and a sticky note](docs/book.png)

## Features

- Type or draw on any page. The drawing pen has a broad calligraphy nib.
- Sticky notes that move between pages and turn with them.
- Engraved ferns, moons, compass roses and violets on pages with room to spare.
- Three inks: sepia, blue-black and oxblood.
- A card catalogue that lists written pages and searches text and notes.
- A ribbon bookmark, automatic page dates, candlelight dimming and a paper rustle.
- Saves automatically, on your own computer.

| Turning a page | Card catalogue |
|---|---|
| ![A page curling mid-turn](docs/turning.png) | ![The search card listing written pages](docs/catalogue.png) |

## Controls

| Action | Control |
|---|---|
| Write | Click a page and type |
| Turn pages | Drag or click an outer edge (typing mode), scroll, or Page Up / Page Down |
| New sticky note | Ctrl+N |
| Switch between typing and drawing | Ctrl+D |
| Erase ink (drawing mode) | Right-drag |
| Undo a stroke (drawing mode) | Ctrl+Z |
| Change ink | Ctrl+I (also recolours the page you are writing on) |
| Card catalogue and search | Ctrl+F or F1. Enter opens the first result, Esc closes |
| Place the ribbon / open at it | Ctrl+B / Ctrl+G |
| Candlelight | Ctrl+L |
| Move the window | Drag the book cover |
| Close | Ctrl+W |

**Sticky notes:** drag to move, click to edit, click the tape to change colour, and click **×** on a selected note to remove it. Ink that starts on a note stays with it.

## Running a built copy

You need the Microsoft WebView2 Runtime (already on Windows 11 and most Windows 10 PCs). If your copy came with `WebView2Loader.dll`, keep it beside `notebook.exe`. The app is not code-signed, so SmartScreen may ask you to choose **More info**, then **Run anyway**.

## Building from source

Install [Node.js](https://nodejs.org), [Rust](https://rustup.rs) and Visual Studio Build Tools with **Desktop development with C++**. Then:

```powershell
npm install
npm run tauri dev      # run with live reload
npm run tauri build    # src-tauri\target\release\notebook.exe
npm test               # checks the page-curl math
```

## Project layout

| Path | Contents |
|---|---|
| `src/App.jsx` | Input, shortcuts, notes, drawing, search, saving |
| `src/book3d.js` | The 3D book, cover, ribbon and page turning |
| `src/paper.js` | Page, ink and sticky-note rendering |
| `src/curl.js` | How a turning page bends |
| `src/sound.js` | Page rustle |
| `src/styles.css` | Catalogue card and candlelight |
| `src-tauri/` | Window settings, permissions and icons |

## Your notes

Notes are stored in the app's WebView2 local storage, normally under `%LOCALAPPDATA%\com.example.notebook`. Copy that folder, with the app closed, to back them up. `tauri dev` and the built app keep separate notes.

## Limitations

- One notebook, with no export.
- Text does not flow onto the next page; a full page holds 18 lines.
- Removed notes and erased ink cannot be restored.

## Credits

Fonts: IM Fell English and Caveat, packaged by [Fontsource](https://fontsource.org).
