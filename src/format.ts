import { ZoteroItem, selectUri } from "./zotero";

/** Make text safe inside [link text]: single line, brackets escaped. */
export function escapeLinkText(s: string): string {
	return s.replace(/\s+/g, " ").trim().replace(/([\[\]])/g, "\\$1");
}

/** Fill the link template. If text is selected, it becomes the link text. */
export function formatLink(template: string, item: ZoteroItem, selection = ""): string {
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
	return template
		.replace(/\{\{(\w+)\}\}/g, (m, name: string) => values[name] ?? m)
		// Clean up empty pieces such as "()" or doubled spaces when a field is missing.
		.replace(/\(\s*\)/g, "")
		.replace(/ {2,}/g, " ")
		.replace(/\[\s+/g, "[")
		.replace(/\s+\]/g, "]");
}
