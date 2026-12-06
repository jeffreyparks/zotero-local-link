import { App, Editor, Notice, Plugin, PluginSettingTab, Setting, SettingDefinitionItem, SuggestModal } from "obsidian";
import { ZoteroClient, ZoteroItem } from "./zotero";
import { formatLink } from "./format";

interface Settings {
	apiBaseUrl: string;
	linkTemplate: string;
}

const DEFAULT_SETTINGS: Settings = {
	apiBaseUrl: "http://localhost:23119/api",
	linkTemplate: "[{{creator}} ({{year}}) {{title}}]({{uri}})",
};

const API_URL_DESC =
	'Requires Zotero to be running, with Settings → Advanced → "Allow other applications on this computer to communicate with Zotero" turned on.';
const TEMPLATE_DESC =
	"Placeholders: {{creator}}, {{year}}, {{title}}, {{key}}, {{uri}}, {{doi}}, {{url}}. {{uri}} is a zotero://select link that opens the item in Zotero. If you have text selected, it becomes the link text and this template is not used.";

export default class ZoteroLinkPlugin extends Plugin {
	settings!: Settings;

	async onload() {
		await this.loadSettings();

		this.addCommand({
			id: "insert-zotero-link",
			name: "Search and insert link to Zotero item",
			editorCallback: (editor: Editor) => {
				new ZoteroSearchModal(this.app, this.client(), (item) => {
					const template = this.settings.linkTemplate || DEFAULT_SETTINGS.linkTemplate;
					editor.replaceSelection(formatLink(template, item, editor.getSelection()));
				}).open();
			},
		});

		this.addSettingTab(new ZoteroSettingTab(this.app, this));
	}

	client(): ZoteroClient {
		return new ZoteroClient(this.settings.apiBaseUrl.trim() || DEFAULT_SETTINGS.apiBaseUrl);
	}

	async testConnection(): Promise<void> {
		try {
			await this.client().ping();
			new Notice("Connected to Zotero.");
		} catch (e) {
			new Notice(`Zotero: ${e instanceof Error ? e.message : String(e)}`);
		}
	}

	async loadSettings() {
		const data = (await this.loadData()) as Partial<Settings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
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
			this.timer = window.setTimeout(() => {
				void this.search(q).then(resolve);
			}, 250);
		});
	}

	private async search(q: string): Promise<ZoteroItem[]> {
		try {
			const items = await this.client.search(q, this.limit);
			this.lastError = "";
			this.emptyStateText = "No matching Zotero items.";
			return items;
		} catch (e) {
			const msg = e instanceof Error ? e.message : String(e);
			this.emptyStateText = `Could not reach Zotero: ${msg}`;
			if (msg !== this.lastError) new Notice(`Zotero: ${msg}`);
			this.lastError = msg;
			return [];
		}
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

	/** Obsidian 1.13+: declarative settings (also indexed by settings search). */
	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: "Zotero local API URL",
				desc: API_URL_DESC,
				control: {
					type: "text",
					key: "apiBaseUrl",
					placeholder: DEFAULT_SETTINGS.apiBaseUrl,
					defaultValue: DEFAULT_SETTINGS.apiBaseUrl,
				},
			},
			{
				name: "Test connection",
				desc: "Check that Zotero is reachable at the URL above.",
				action: () => void this.plugin.testConnection(),
			},
			{
				name: "Link template",
				desc: TEMPLATE_DESC,
				control: {
					type: "text",
					key: "linkTemplate",
					placeholder: DEFAULT_SETTINGS.linkTemplate,
					defaultValue: DEFAULT_SETTINGS.linkTemplate,
				},
			},
		];
	}

	/** Fallback for Obsidian versions before 1.13 (ignored on 1.13+). */
	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Zotero local API URL")
			.setDesc(API_URL_DESC)
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.apiBaseUrl)
					.setValue(this.plugin.settings.apiBaseUrl)
					.onChange(async (v) => {
						this.plugin.settings.apiBaseUrl = v.trim();
						await this.plugin.saveSettings();
					}),
			)
			.addButton((b) => b.setButtonText("Test").onClick(() => void this.plugin.testConnection()));

		new Setting(containerEl)
			.setName("Link template")
			.setDesc(TEMPLATE_DESC)
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.linkTemplate)
					.setValue(this.plugin.settings.linkTemplate)
					.onChange(async (v) => {
						this.plugin.settings.linkTemplate = v;
						await this.plugin.saveSettings();
					}),
			);
	}
}
