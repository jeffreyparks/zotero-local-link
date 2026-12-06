# Zotero Local Link (Obsidian plugin)

Search your local Zotero library from Obsidian and insert a link to an item.

It uses Zotero's **local API** (`http://localhost:23119/api/`), which uses the same paths as the
[Zotero Web API v3](https://www.zotero.org/support/dev/web_api/v3/basics). `users/0` means the local user library. No API key is needed, and nothing leaves your machine.

## Requirements
- Zotero desktop running, with **Settings → Advanced → "Allow other applications on this computer to communicate with Zotero"** turned on.
- Obsidian desktop.

## Usage
1. Run the command **"Zotero Local Link: Search and insert link to Zotero item"** from the command palette.
2. Type at least 2 characters. Search matches title, creator and year.
3. Pick an item. A link is inserted at the cursor, for example:
   `[Wang et al. (2025) Towards Reliable Agents: …](zotero://select/library/items/QIBI8SGL)`

   Clicking the link opens and selects the item in Zotero. If you had text selected, that text becomes the link text.

Settings: API URL (with a **Test** button) and a link template using `{{creator}} {{year}} {{title}} {{key}} {{uri}} {{doi}} {{url}}`.

## Build and install
```sh
npm install
npm run build        # or: npm run dev  (watch mode)
npm test             # unit tests + live tests (live ones skip if Zotero is not running)
```
Copy or symlink `main.js`, `manifest.json` and `styles.css` into
`<vault>/.obsidian/plugins/zotero-local-link/`, then turn on the plugin under Settings → Community plugins.

```sh
mkdir -p "<vault>/.obsidian/plugins/zotero-local-link"
for f in main.js manifest.json styles.css; do ln -sf "$PWD/$f" "<vault>/.obsidian/plugins/zotero-local-link/$f"; done
```

## Layout
- `src/zotero.ts`: small local API client (`search`, `ping`, `selectUri`)
- `src/main.ts`: plugin, command, search modal (debounced `SuggestModal`), settings tab
