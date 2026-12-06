import { requestUrl } from "obsidian";

export interface ZoteroItem {
	key: string;
	libraryType: "user" | "group";
	libraryId: number;
	itemType: string;
	title: string;
	creatorSummary: string;
	year: string;
	date: string;
	publication: string;
	doi: string;
	url: string;
}

/** Shape of the parts of a Zotero API item we use. */
interface RawItem {
	key: string;
	library: { type: "user" | "group"; id: number };
	meta?: { creatorSummary?: string; parsedDate?: string };
	data: Record<string, unknown>;
}

const SKIP_TYPES = ["attachment", "note", "annotation"];

/**
 * Small client for Zotero's local API (Zotero 7+), which uses the same paths
 * as the Web API under http://localhost:23119/api/, with userID 0 standing for
 * the local user library.
 * See https://www.zotero.org/support/dev/web_api/v3/basics
 */
export class ZoteroClient {
	constructor(private baseUrl: string) {}

	private url(path: string, params: Record<string, string> = {}): string {
		const base = this.baseUrl.replace(/\/+$/, "");
		const qs = new URLSearchParams(params).toString();
		return `${base}${path}${qs ? `?${qs}` : ""}`;
	}

	private async get(path: string, params?: Record<string, string>): Promise<unknown> {
		const res = await requestUrl({
			url: this.url(path, params),
			headers: {
				"Zotero-API-Version": "3",
				// Zotero drops browser-like requests (Electron User-Agent / Origin) with an
				// empty response unless this header is present (CSRF protection).
				"Zotero-Allowed-Request": "1",
			},
			throw: false,
		});
		if (res.status !== 200) {
			let hint = "";
			if (res.status === 403 || res.status === 404) {
				hint = " Is the local API turned on in Zotero (Settings → Advanced → Allow other applications on this computer to communicate with Zotero)?";
			}
			throw new Error(`Zotero returned HTTP ${res.status}.${hint}`);
		}
		try {
			return res.json;
		} catch {
			throw new Error("Unexpected response from Zotero (not valid JSON).");
		}
	}

	/** Search top-level items in the local user library by title, creator and year. */
	async search(query: string, limit = 25): Promise<ZoteroItem[]> {
		const raw = (await this.get("/users/0/items/top", {
			q: query,
			qmode: "titleCreatorYear",
			limit: String(limit),
			format: "json",
		})) as RawItem[];
		if (!Array.isArray(raw)) throw new Error("Unexpected response from Zotero (expected a list of items).");
		return raw
			.filter((r) => !SKIP_TYPES.includes(String(r.data.itemType)))
			.map(toItem);
	}

	/** Make a cheap request to check that the local API is reachable. */
	async ping(): Promise<void> {
		await this.get("/users/0/items", { limit: "1" });
	}
}

/** String field value with whitespace (incl. newlines) collapsed; "" for non-strings. */
function str(v: unknown): string {
	return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function toItem(r: RawItem): ZoteroItem {
	const d = r.data;
	const parsed = str(r.meta?.parsedDate);
	return {
		key: r.key,
		libraryType: r.library.type,
		libraryId: r.library.id,
		itemType: str(d.itemType),
		title: str(d.title) || str(d.caseName) || str(d.subject) || "(untitled)",
		creatorSummary: str(r.meta?.creatorSummary),
		year: parsed.slice(0, 4),
		date: str(d.date),
		publication: str(d.publicationTitle) || str(d.bookTitle) || str(d.proceedingsTitle) || str(d.publisher),
		doi: str(d.DOI),
		url: str(d.url),
	};
}

/** A zotero:// URI that opens and selects the item in the Zotero desktop app. */
export function selectUri(item: ZoteroItem): string {
	const lib = item.libraryType === "group" ? `groups/${item.libraryId}` : "library";
	return `zotero://select/${lib}/items/${item.key}`;
}
