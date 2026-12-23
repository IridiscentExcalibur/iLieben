# Notebook (Tauri + React, Windows)

Needs Node.js, Rust (rustup) and Visual Studio Build Tools with "Desktop development with C++".

    npm install
    npm run tauri dev      # run while editing
    npm run tauri build    # src-tauri/target/release/notebook.exe
    npm test               # page-curl math check

- src/App.jsx: input, shortcuts, sticky notes, drawing, saving
- src/book3d.js: the 3D book and page turning
- src/paper.js: page, ink and note rendering
- src/curl.js, src/sound.js: page bend and rustle
- src-tauri/: window settings and permissions
