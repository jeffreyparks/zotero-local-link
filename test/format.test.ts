import { describe, expect, it } from "vitest";
import { formatLink } from "../src/format";
import type { ZoteroItem } from "../src/zotero";

const T = "[{{creator}} ({{year}}) {{title}}]({{uri}})";
const item = (o: Partial<ZoteroItem> = {}): ZoteroItem => ({
	key: "K1", libraryType: "user", libraryId: 1, itemType: "book", title: "A Title",
	creatorSummary: "Doe et al.", year: "2020", date: "2020", publication: "", doi: "10.1/x", url: "", ...o,
});
const URI = "(zotero://select/library/items/K1)";

describe("formatLink", () => {
	it("fills the default template", () => {
		expect(formatLink(T, item())).toBe(`[Doe et al. (2020) A Title]${URI}`);
	});
	it("drops empty year and creator cleanly", () => {
		expect(formatLink(T, item({ year: "" }))).toBe(`[Doe et al. A Title]${URI}`);
		expect(formatLink(T, item({ creatorSummary: "", year: "" }))).toBe(`[A Title]${URI}`);
	});
	it("escapes square brackets in titles and selections", () => {
		expect(formatLink(T, item({ title: "On [x] and ]y[" }))).toBe(`[Doe et al. (2020) On \\[x\\] and \\]y\\[]${URI}`);
		expect(formatLink(T, item(), "see [1]")).toBe(`[see \\[1\\]]${URI}`);
	});
	it("does not treat $ sequences in titles as replacement patterns", () => {
		expect(formatLink(T, item({ title: "Costs $& $1 $$" }))).toBe(`[Doe et al. (2020) Costs $& $1 $$]${URI}`);
	});
	it("keeps parentheses that are part of the title", () => {
		expect(formatLink(T, item({ title: "Deep Learning (2nd ed.)" }))).toContain("Deep Learning (2nd ed.)");
	});
	it("uses the selection as link text, ignoring whitespace-only selections", () => {
		expect(formatLink(T, item(), "my text")).toBe(`[my text]${URI}`);
		expect(formatLink(T, item(), "   ")).toBe(`[Doe et al. (2020) A Title]${URI}`);
	});
	it("collapses newlines in a multi-line selection", () => {
		expect(formatLink(T, item(), "line one\nline two")).toBe(`[line one line two]${URI}`);
	});
	it("leaves unknown placeholders untouched and supports other fields", () => {
		expect(formatLink("{{key}} {{doi}} {{nope}}", item())).toBe("K1 10.1/x {{nope}}");
	});
	it("uses a group URI for group items", () => {
		expect(formatLink("{{uri}}", item({ libraryType: "group", libraryId: 7 }))).toBe("zotero://select/groups/7/items/K1");
	});
});
