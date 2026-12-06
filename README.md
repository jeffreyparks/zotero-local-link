# Zotero Local Link

Search your Zotero library from inside Obsidian and drop a link to the item right into your note. Clicking the link opens the item in Zotero.

That's it for now. One command, one job. I wanted a quick way to reference papers while I'm writing without leaving the note, opening Zotero, copying a citation, and coming back. (There are bigger Zotero plugins out there that do a lot more, like importing annotations, generating literature notes, and citekeys. This isn't trying to be one of those.)

## How It Works

Zotero 7 and later ship with a **local API** that runs on your machine at `http://localhost:23119/api/`. It uses the same paths as the [Zotero Web API](https://www.zotero.org/support/dev/web_api/v3/basics), but it reads straight from your local library. That means:

- No Zotero account or API key needed
- Nothing leaves your computer
- Search results reflect whatever is in Zotero right now, including items you just added

The plugin also doesn't need Better BibTeX or any other Zotero add-on.

## Usage

1. Open the command palette and run **Zotero Local Link: Search and insert link to Zotero item**. (I'd suggest assigning it a hotkey.)
2. Start typing. Search matches **title, creator and year**, so `wang 2025 agents` works.
3. Pick an item and a link is inserted at your cursor:

```markdown
[Wang et al. (2025) Towards Reliable Agents: Benchmarking Customized LLM-Based Retrieval-Augmented Generation Frameworks with Deployment Validation](zotero://select/library/items/QIBI8SGL)
```

If you **select some text first**, that text becomes the link text instead. Handy when you're mid-sentence: "as shown in [prior work](zotero://…)".

## Settings

| Setting                 | What it does                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Zotero local API URL** | Defaults to `http://localhost:23119/api`. You probably don't need to change this. The **Test** button checks that Zotero is reachable. |
| **Link template**       | How the link is built. Default is `[{{creator}} ({{year}}) {{title}}]({{uri}})`.                                                      |

Template placeholders:

- `{{creator}}` → author summary, e.g. `Wang et al.`
- `{{year}}` → publication year
- `{{title}}` → item title
- `{{key}}` → Zotero item key
- `{{uri}}` → `zotero://select/...` link that opens the item in Zotero
- `{{doi}}`, `{{url}}` → the item's DOI and URL, if it has them

Missing fields are cleaned up, so an item with no year won't leave an empty `()` behind.

## Requirements

- **Zotero 7 or later**, running. I've been using it with Zotero 10.
- In Zotero: **Settings → Advanced → "Allow other applications on this computer to communicate with Zotero"** turned on.
- **Obsidian desktop.** This won't work on mobile since there's no local Zotero to talk to.

## Installation

### From Community Plugins

Once it's accepted: **Settings → Community plugins → Browse**, search for "Zotero Local Link", install, and enable.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the latest release.
2. Put them in `<your vault>/.obsidian/plugins/zotero-local-link/`.
3. Reload Obsidian and enable **Zotero Local Link** under **Settings → Community plugins**.

## Troubleshooting

- **"Could not reach Zotero: net::ERR_CONNECTION_REFUSED"** → Zotero isn't running, or the URL in settings is wrong.
- **"Zotero returned HTTP 403/404"** → the local API is probably turned off. See the Zotero setting under Requirements.
- **Clicking a link doesn't open Zotero** → check that Zotero is installed as the handler for `zotero://` links. It normally is after a standard install.
- **Search only finds items in My Library** → right now it only searches your personal library, not group libraries. That's on the list.

## Privacy

This plugin makes network requests **only to the Zotero local API on your own machine** (`localhost` by default, or whatever URL you set). It doesn't collect anything, phone home, or talk to any outside service.

## Roadmap

Things I may add, roughly in order:

- Group library search
- Insert a formatted citation or bibliography entry (the local API can render CSL styles)
- Open the item's PDF directly

Suggestions and issues are welcome.

## Development

```sh
npm install
npm run dev     # watch mode, rebuilds main.js on change
npm run build   # type-check + production build
npm test        # unit tests, plus live tests against Zotero (skipped if Zotero isn't running)
```

For local development I symlink `main.js`, `manifest.json` and `styles.css` into a test vault's `.obsidian/plugins/zotero-local-link/` folder.

Code layout:

- `src/zotero.ts` → small client for the Zotero local API
- `src/format.ts` → builds the link from the template
- `src/main.ts` → plugin, command, search modal and settings tab

One gotcha worth knowing about: Zotero quietly drops requests that look like they came from a browser (and Obsidian's Electron requests do), unless they include a `Zotero-Allowed-Request: 1` header. The client sends it. If you're poking at the API from somewhere else and getting empty responses, that's probably why.

## License

[MIT](LICENSE)
