import { App, Editor, Notice, Plugin, PluginSettingTab, Setting, SuggestModal } from "obsidian";
import { ZoteroClient, ZoteroItem, selectUri } from "./zotero";

interface Settings {
	apiBaseUrl: string;
	linkTemplate: string;
}

const DEFAULT_SETTINGS: Settings = {
	apiBaseUrl: "http://localhost:23119/api",
	linkTemplate: "[{{creator}} ({{year}}) {{title}}]({{uri}})",
};

export default class ZoteroLinkPlugin extends Plugin {
	settings!: Settings;

	async onload() {
		await this.loadSettings();

		this.addCommand({
			id: "insert-zotero-link",
			name: "Search and insert link to Zotero item",
			editorCallback: (editor: Editor) => {
				new ZoteroSearchModal(this.app, this.client(), (item) => {
					editor.replaceSelection(this.formatLink(item, editor.getSelection()));
				}).open();
			},
		});

		this.addSettingTab(new ZoteroSettingTab(this.app, this));
	}

	client(): ZoteroClient {
		return new ZoteroClient(this.settings.apiBaseUrl);
	}

	/** Fill the link template. If text is selected, it becomes the link text. */
	formatLink(item: ZoteroItem, selection: string): string {
		const uri = selectUri(item);
		if (selection.trim()) return `[${escapeLinkText(selection)}](${uri})`;
		const values: Record<string, string> = {
			title: escapeLinkText(item.title),
			creator: escapeLinkText(item.creatorSummary),
			year: item.year,
			key: item.key,
			uri,
			doi: item.doi,
			url: item.url,
		};
		return this.settings.linkTemplate
			.replace(/\{\{(\w+)\}\}/g, (m, name: string) => values[name] ?? m)
			// Clean up empty pieces such as "()" or doubled spaces when a field is missing.
			.replace(/\(\s*\)/g, "")
			.replace(/ {2,}/g, " ")
			.replace(/\[\s+/g, "[")
			.replace(/\s+\]/g, "]");
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

function escapeLinkText(s: string): string {
	return s.replace(/([\[\]])/g, "\\$1");
}

class ZoteroSearchModal extends SuggestModal<ZoteroItem> {
	private timer: number | undefined;
	private lastError = "";

	constructor(app: App, private client: ZoteroClient, private onPick: (item: ZoteroItem) => void) {
		super(app);
		this.setPlaceholder("Search Zotero by title, author or year…");
		this.emptyStateText = "Type to search your Zotero library.";
		this.limit = 25;
	}

	// Debounce so we don't hit the API on every keystroke.
	getSuggestions(query: string): Promise<ZoteroItem[]> {
		window.clearTimeout(this.timer);
		const q = query.trim();
		if (q.length < 2) {
			this.emptyStateText = "Type at least 2 characters to search your Zotero library.";
			return Promise.resolve([]);
		}
		return new Promise((resolve) => {
			this.timer = window.setTimeout(async () => {
				try {
					const items = await this.client.search(q, this.limit);
					this.lastError = "";
					this.emptyStateText = "No matching Zotero items.";
					resolve(items);
				} catch (e) {
					const msg = e instanceof Error ? e.message : String(e);
					this.emptyStateText = `Could not reach Zotero: ${msg}`;
					if (msg !== this.lastError) new Notice(`Zotero: ${msg}`);
					this.lastError = msg;
					resolve([]);
				}
			}, 250);
		});
	}

	renderSuggestion(item: ZoteroItem, el: HTMLElement) {
		el.createDiv({ text: item.title });
		const meta = [item.creatorSummary, item.year, item.publication].filter(Boolean).join(" · ");
		if (meta) el.createEl("small", { text: meta, cls: "zotero-link-meta" });
	}

	onChooseSuggestion(item: ZoteroItem) {
		this.onPick(item);
	}
}

class ZoteroSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: ZoteroLinkPlugin) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Zotero local API URL")
			.setDesc("Requires Zotero to be running, with Settings → Advanced → \"Allow other applications on this computer to communicate with Zotero\" turned on.")
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.apiBaseUrl)
					.setValue(this.plugin.settings.apiBaseUrl)
					.onChange(async (v) => {
						this.plugin.settings.apiBaseUrl = v.trim() || DEFAULT_SETTINGS.apiBaseUrl;
						await this.plugin.saveSettings();
					}),
			)
			.addButton((b) =>
				b.setButtonText("Test").onClick(async () => {
					try {
						await this.plugin.client().ping();
						new Notice("Connected to Zotero.");
					} catch (e) {
						new Notice(`Zotero: ${e instanceof Error ? e.message : String(e)}`);
					}
				}),
			);

		new Setting(containerEl)
			.setName("Link template")
			.setDesc("Placeholders: {{creator}}, {{year}}, {{title}}, {{key}}, {{uri}}, {{doi}}, {{url}}. {{uri}} is a zotero://select link that opens the item in Zotero. If you have text selected, it becomes the link text and this template is not used.")
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.linkTemplate)
					.setValue(this.plugin.settings.linkTemplate)
					.onChange(async (v) => {
						this.plugin.settings.linkTemplate = v || DEFAULT_SETTINGS.linkTemplate;
						await this.plugin.saveSettings();
					}),
			);
	}
}
