// Integration tests against a running Zotero. Skipped automatically if it is not reachable.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { requestUrl } from "obsidian";
import { ZoteroClient } from "../src/zotero";

const BASE = "http://localhost:23119/api";
const UA = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 obsidian/1.9.0 Chrome/130.0 Electron/33.0 Safari/537.36";
let up = false;
try { up = (await fetch(`${BASE}/users/0/items?limit=1`, { headers: { "Zotero-API-Version": "3" } })).ok; } catch {}

describe.skipIf(!up)("live Zotero local API", () => {
	beforeAll(() => {
		// Emulate Obsidian/Electron: browser User-Agent + Origin, which Zotero rejects without Zotero-Allowed-Request.
		(requestUrl as any).mockImplementation(async ({ url, headers }: any) => {
			const r = await fetch(url, { headers: { ...headers, "User-Agent": UA, Origin: "app://obsidian.md" } });
			const text = await r.text();
			return { status: r.status, text, get json() { return JSON.parse(text); } };
		});
	});
	const c = new ZoteroClient(BASE);

	it("ping works with Electron-like headers", async () => {
		await expect(c.ping()).resolves.toBeUndefined();
	});

	it.each([
		"agents", "a", "2025", "Wang", '"quoted"', "a&b", "#hash", "100%", "?x=1", "a+b", "ü é ß", "🙂",
		"日本語", "' OR 1=1 --", "<script>", "\\", "x".repeat(500), "   spaced   ",
	])("search %j returns an array of well-formed items", async (q) => {
		const items = await c.search(q);
		expect(Array.isArray(items)).toBe(true);
		for (const i of items) {
			expect(i.key).toMatch(/^[A-Z0-9]{8}$/);
			expect(typeof i.title).toBe("string");
			expect(i.title.length).toBeGreaterThan(0);
			expect(["attachment", "note", "annotation"]).not.toContain(i.itemType);
		}
	});

	it("respects the limit", async () => {
		expect((await c.search("a", 3)).length).toBeLessThanOrEqual(3);
	});

	it("gives a readable error for a wrong base URL", async () => {
		await expect(new ZoteroClient(`${BASE}x`).ping()).rejects.toThrow(/HTTP 404/);
	});

	it("gives a network error for a closed port", async () => {
		await expect(new ZoteroClient("http://localhost:1/api").ping()).rejects.toThrow();
	});
});
