import { getCachedPosts } from "@utils/datasource";
import { getPostUrlBySlug } from "@utils/url-utils";

const sections: Record<string, string> = {
	message: "心灵碎片",
	poetry: "诗与歌",
	anthology: "择摘拾玑",
	joke: "冷笑话",
	gallery: "画廊",
	photo: "相册",
};
const special = {
	mess: ["rant", 16],
	joke: ["joke", 16],
	anth: ["anthology", 12],
} as const;
const ignoredCodeLangs = new Set(["text", "示例"]);
export const SKILL_CATEGORIES = ["学习笔记", "游戏开发", "技术文章"] as const;
const published = async () =>
	(await getCachedPosts()).filter((p) => !p.data.draft);
// Frontmatter `published` values omit timezone offsets (e.g. `2026-12-20T23:10:01`),
// which YAML parses as UTC; keep UTC accessors here so dates match the written values.
// If explicit offsets (such as +08:00) are introduced later, format in Asia/Shanghai instead.
export const yearPosts = async () =>
	(await published()).filter((p) => p.data.published.getUTCFullYear() === 2026);

export async function memory26() {
	const all = await published();
	// These entries have paginated feeds instead of /posts/ routes.
	const feeds = new Map<string, string>();
	for (const [tag, [path, size]] of Object.entries(special)) {
		all
			.filter((p) => p.data.tags.includes(tag))
			.sort((a, b) => +b.data.published - +a.data.published)
			.forEach((post, i) => {
				const page = Math.floor(i / size) + 1;
				feeds.set(post.id, page === 1 ? `/${path}/` : `/${path}/${page}/`);
			});
	}
	const rows = (await yearPosts())
		.sort(
			(a, b) =>
				+a.data.published - +b.data.published || a.id.localeCompare(b.id),
		)
		.map(({ data, body = "", id, slug }) => {
			const [dir, sub] = id.split("/");
			const code: Record<string, number> = {};
			const plain = (body || "")
				.replace(
					/^ {0,3}(`{3,}|~{3,})([^\r\n]*)\r?\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm,
					(_, _fence, info: string) => {
						const lang = info.trim().split(/\s/)[0].toLowerCase();
						if (lang && !ignoredCodeLangs.has(lang)) {
							code[lang] = (code[lang] || 0) + 1;
						}
						return "";
					},
				)
				.replace(/!\[.*?\]\(.*?\)|https?:\/\/\S+|<[^>\n]*>/g, "");
			// Poetry uses Markdown paragraphs for verse lines and explicit spacers for stanzas.
			const text =
				dir === "poetry"
					? plain
							.replace(/\r\n?/g, "\n")
							.replace(/^\s*# +[^\n]+\n/, "")
							.split(/&nbsp;?/i)
							.map((stanza) => stanza.trim().replace(/\n[ \t\n]*/g, "\n"))
							.filter(Boolean)
							.join("\n\n")
					: plain
							.replace(/\r\n?/g, "\n")
							.replace(/&nbsp;?/g, "")
							.replace(/^\s*[#>]+\s*/gm, "")
							.replace(/\*\*|`/g, "")
							.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
							.replace(/\n{3,}/g, "\n\n")
							.trim();
			return {
				day: data.published.toISOString().slice(5, 10),
				title: data.title,
				category: sections[dir] || dir,
				series:
					data.collection ||
					data.album ||
					(!feeds.has(id) && id.split("/").length > 2 ? sub : ""),
				tags: data.tags,
				mood: dir === "message" ? data.mood : "",
				code,

				url: feeds.get(id) ?? getPostUrlBySlug(slug),
				han: plain.match(/[一-鿿]/g)?.length ?? 0,
				text: dir === "photo" || dir === "gallery" ? "" : text,
			};
		});
	const months = Array.from({ length: 12 }, (_, i) => {
		const part = rows.filter((p) => Number(p.day.slice(0, 2)) === i + 1);
		const active = new Set(part.map((p) => p.day)).size;
		return {
			month: i + 1,
			count: part.length,
			han: part.reduce((s, p) => s + p.han, 0),
			active,
			notes: part.filter((p) => p.mood).length,
		};
	});
	const dates = new Set(rows.map((r) => r.day));
	const date = (i: number) =>
		new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(5, 10);
	let run = 0,
		longest = 0,
		end = 0;
	for (let i = 0; i < 365; i++) {
		run = dates.has(date(i)) ? run + 1 : 0;
		if (run > longest) {
			longest = run;
			end = i;
		}
	}
	const categories = [...new Set(rows.map((p) => p.category))];
	return {
		rows,
		months,
		categories,
		active: dates.size,
		longest,
		startDay: date(end - longest + 1),
		endDay: date(end),

		han: months.reduce((s, m) => s + m.han, 0),
		notes: months.reduce((s, m) => s + m.notes, 0),
	};
}
