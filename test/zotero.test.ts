import { beforeEach, describe, expect, it, vi } from "vitest";
import { requestUrl } from "obsidian";
import { ZoteroClient, selectUri } from "../src/zotero";

const mock = requestUrl as unknown as ReturnType<typeof vi.fn>;
const raw = (over: Record<string, unknown> = {}, data: Record<string, unknown> = {}) => ({
	key: "ABCD1234",
	library: { type: "user", id: 1 },
	meta: { creatorSummary: "Doe", parsedDate: "2021-03-04" },
	data: { itemType: "journalArticle", title: "T", ...data },
	...over,
});
const ok = (json: unknown) => mock.mockResolvedValueOnce({ status: 200, json });

beforeEach(() => mock.mockReset());

describe("ZoteroClient request building", () => {
	it("strips trailing slashes from base URL and encodes the query", async () => {
		ok([]);
		await new ZoteroClient("http://localhost:23119/api///").search('a&b #c "d" 100% ü 🙂');
		const { url, headers } = mock.mock.calls[0][0];
		expect(url.startsWith("http://localhost:23119/api/users/0/items/top?")).toBe(true);
		const q = new URL(url).searchParams;
		expect(q.get("q")).toBe('a&b #c "d" 100% ü 🙂');
		expect(q.get("qmode")).toBe("titleCreatorYear");
		expect(headers["Zotero-Allowed-Request"]).toBe("1");
		expect(headers["Zotero-API-Version"]).toBe("3");
	});

	it.each([
		[403, /HTTP 403.*local API/],
		[404, /HTTP 404.*local API/],
		[500, /HTTP 500\.$/],
	])("turns HTTP %i into a readable error", async (status, re) => {
		mock.mockResolvedValueOnce({ status, json: null });
		await expect(new ZoteroClient("x").search("q")).rejects.toThrow(re);
	});

	it("propagates network errors (e.g. Zotero not running)", async () => {
		mock.mockRejectedValueOnce(new Error("net::ERR_CONNECTION_REFUSED"));
		await expect(new ZoteroClient("x").search("q")).rejects.toThrow("ERR_CONNECTION_REFUSED");
	});

	it("throws a clear error when the response is not a JSON array", async () => {
		ok({ unexpected: true });
		await expect(new ZoteroClient("x").search("q")).rejects.toThrow(/Unexpected response/);
		mock.mockResolvedValueOnce({ status: 200, get json() { throw new SyntaxError("bad json"); } });
		await expect(new ZoteroClient("x").search("q")).rejects.toThrow(/Unexpected response/);
	});
});

describe("item mapping", () => {
	it("filters out attachments, notes and annotations", async () => {
		ok([
			raw({ key: "A" }),
			raw({ key: "B" }, { itemType: "attachment" }),
			raw({ key: "C" }, { itemType: "note" }),
			raw({ key: "D" }, { itemType: "annotation" }),
		]);
		const items = await new ZoteroClient("x").search("q");
		expect(items.map((i) => i.key)).toEqual(["A"]);
	});

	it("handles missing meta, title, date and creators", async () => {
		ok([{ key: "K", library: { type: "user", id: 1 }, data: { itemType: "book" } }]);
		const [i] = await new ZoteroClient("x").search("q");
		expect(i).toMatchObject({ title: "(untitled)", creatorSummary: "", year: "", publication: "" });
	});

	it("falls back to caseName/subject for titles and ignores non-string fields", async () => {
		ok([
			raw({}, { itemType: "case", title: undefined, caseName: "Roe v. Wade" }),
			raw({}, { itemType: "email", title: undefined, subject: "Re: hi" }),
			raw({}, { title: 42, DOI: null }),
		]);
		const items = await new ZoteroClient("x").search("q");
		expect(items.map((i) => i.title)).toEqual(["Roe v. Wade", "Re: hi", "(untitled)"]);
		expect(items[2].doi).toBe("");
	});

	it("collapses whitespace/newlines in titles", async () => {
		ok([raw({}, { title: "  Line one\n  line two\t end  " })]);
		const [i] = await new ZoteroClient("x").search("q");
		expect(i.title).toBe("Line one line two end");
	});
});

describe("selectUri", () => {
	it("uses library/ for user items and groups/<id>/ for group items", () => {
		const base = { key: "K1", libraryId: 99 } as any;
		expect(selectUri({ ...base, libraryType: "user" })).toBe("zotero://select/library/items/K1");
		expect(selectUri({ ...base, libraryType: "group" })).toBe("zotero://select/groups/99/items/K1");
	});
});
