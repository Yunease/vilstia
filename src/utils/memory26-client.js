const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const num = (n) => n.toLocaleString("en-US");
const sum = (items) => items.reduce((n, r) => n + r.han, 0);

function el(tag, text) {
	const node = document.createElement(tag);
	if (text !== undefined) node.textContent = text;
	return node;
}
function button(label, act) {
	const b = el("button", label);
	b.onclick = act;
	return b;
}
function active(list, i) {
	list.forEach((node, j) => node.setAttribute("aria-pressed", String(i === j)));
}
function tabs(selector, change) {
	const list = $$(selector + " button");
	list.forEach(
		(node, i) =>
			(node.onclick = () => {
				active(list, i);
				change(i);
			}),
	);
	if (list.length) change(0);
}
function addIcon(a) {
	a.append($("#link-icon").content.cloneNode(true));
}

// Unified literal/word-boundary matcher shared by word cloud counts, filters, and highlights.
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isAsciiWord = (w) => /^[a-z]+$/i.test(w);
const buildMatcher = (w) => {
	const escaped = escapeRegExp(w);
	return new RegExp(isAsciiWord(w) ? `\\b${escaped}\\b` : escaped, "gi");
};
const literalCount = (text, w) => {
	if (!w) return 0;
	const matches = text.match(buildMatcher(w));
	return matches ? matches.length : 0;
};
const occurrences = (r, w) => literalCount(r.text, w);

function appendHighlighted(container, text, word) {
	if (!word) {
		container.append(text);
		return;
	}
	const re = buildMatcher(word);
	let last = 0;
	let match;
	while ((match = re.exec(text)) !== null) {
		if (match[0].length === 0) break;
		if (match.index > last) container.append(text.slice(last, match.index));
		container.append(el("mark", match[0]));
		last = re.lastIndex;
	}
	if (last < text.length) container.append(text.slice(last));
}

// Place a sorted array symmetrically from the center outward: [w3, w1, w0, w2, w4].
function centerOut(items) {
	const out = [];
	items.forEach((item, i) => {
		if (i % 2 === 0) out.push(item);
		else out.unshift(item);
	});
	return out;
}

// Distribute sorted words into concentric bands so high-frequency words sit in the middle
// (both horizontally and vertically) and lower-frequency words surround the perimeter.
function buildRadialRows(sortedWords) {
	const total = sortedWords.length;
	if (!total) return [];
	if (total <= 6) return [centerOut(sortedWords)];

	const centerSize = Math.min(5, Math.max(3, Math.round(total * 0.11)));
	const center = sortedWords.slice(0, centerSize);
	const rest = sortedWords.slice(centerSize);

	const ringCount = Math.max(1, Math.min(3, Math.round(rest.length / 14)));
	const upper = Array.from({ length: ringCount }, () => []);
	const lower = Array.from({ length: ringCount }, () => []);

	// Fill inner rings first, alternating above and below the center row.
	let cursor = 0;
	for (let ring = 0; ring < ringCount && cursor < rest.length; ring++) {
		const remaining = rest.length - cursor;
		const ringsLeft = ringCount - ring;
		const pairCap =
			ringsLeft === 1
				? remaining
				: Math.ceil(remaining / ringsLeft / 2) * 2;
		const slice = rest.slice(cursor, cursor + pairCap);
		cursor += slice.length;
		slice.forEach((item, idx) => {
			if (idx % 2 === 0) upper[ring].push(item);
			else lower[ring].push(item);
		});
	}

	const rows = [];
	for (let r = ringCount - 1; r >= 0; r--) {
		if (upper[r].length) rows.push(centerOut(upper[r]));
	}
	rows.push(centerOut(center));
	for (let r = 0; r < ringCount; r++) {
		if (lower[r].length) rows.push(centerOut(lower[r]));
	}
	return rows;
}

for (const a of $$(
	"main a[href^='/posts/']:not(.line),main a[href^='https://']:not(.line),.poem a",
))
	addIcon(a);

async function init() {
	let data;
	try {
		const res = await fetch("/memory/2026/entries.json");
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		data = await res.json();
	} catch (err) {
		const msg = `数据加载失败（${err.message}），请刷新重试。`;
		const cloud = $("#cloud");
		if (cloud) cloud.textContent = msg;
		const ranking = $("#ranking-list");
		if (ranking) ranking.textContent = msg;
		return;
	}

	const { rows, months, skills } = data;
	const index = $("#index"),
		search = $(".filters input");
	const [category, order] = $$(".filters select");
	let selected = [],
		result = [],
		offset = 0,
		term = "";

	function openIndex(label, items, match = "") {
		selected = items;
		term = match;
		$("#selection").textContent = label;
		search.value = category.value = "";
		order.selectedIndex = 0;
		for (const opt of category.options)
			opt.disabled = !!opt.value && !items.some((r) => r.category === opt.value);
		filter();
		index.showModal();
		index.scrollTop = 0;
	}
	function filter() {
		const q = search.value.trim();
		const qLower = q.toLowerCase();
		result = selected.filter((r) => {
			if (category.value && r.category !== category.value) return false;
			if (!q) return true;
			if (
				[r.title, r.series, r.day, ...r.tags].some((x) =>
					x.toLowerCase().includes(qLower),
				)
			)
				return true;
			return occurrences(r, q) > 0;
		});
		if (order.selectedIndex === 1) result.reverse();
		if (order.selectedIndex === 2) result.sort((a, b) => b.han - a.han);
		$("#total").textContent =
			result.length + " 份　/　" + num(sum(result)) + " 字";
		offset = 0;
		$("#results").replaceChildren();
		next();
	}
	function next() {
		const word = search.value.trim() || term;
		for (const r of result.slice(offset, offset + 24)) {
			const article = el("article");
			const meta = [r.day, r.category, r.series, r.mood, r.han + " 字"].filter(
				Boolean,
			);
			article.append(el("small", meta.join("　·　")));
			const a = el("a", r.title);
			a.href = r.url;
			addIcon(a);
			article.append(a);
			const firstMatch = word ? buildMatcher(word).exec(r.text) : null;
			const pos = firstMatch ? firstMatch.index : -1;
			const start = r.mood ? 0 : Math.max(0, pos - 60);
			const end =
				r.mood || ["诗与歌", "冷笑话", "择摘拾玑"].includes(r.category)
					? r.text.length
					: Math.min(r.text.length, start + 240);
			const excerpt = el("p");
			if (start > 0) excerpt.append("…");
			appendHighlighted(excerpt, r.text.slice(start, end), word);
			if (end < r.text.length) excerpt.append("…");
			article.append(excerpt);
			$("#results").append(article);
		}
		offset += 24;
		$("#more").hidden = offset >= result.length;
	}
	search.oninput = order.onchange = category.onchange = filter;
	$("#more").onclick = next;
	$("#close").onclick = () => index.close();
	index.onclick = (e) => {
		if (e.target === index && !index.matches(":hover")) index.close();
	};
	for (const b of $$("[data-open]"))
		b.onclick = () => openIndex("全篇索引", rows);

	for (const key of [
		"category",
		"series",
		"month",
		"subject",
		"lang",
		"range",
		"slice",
		"tag",
	]) {
		for (const b of $$("[data-" + key + "]")) {
			const value = b.dataset[key];
			const [start, end] = value.split(":");
			const list = rows.filter((r) => {
				if (key === "tag") return r.tags.includes(value);
				if (key === "slice") return r.mood + "|" + r.day.slice(0, 2) === value;
				if (key === "month") return r.day.startsWith(value + "-");
				if (key === "range") return start <= r.day && r.day <= end;
				if (key === "lang")
					return skills.includes(r.category) && Object.hasOwn(r.code, value);
				if (key === "subject") return r.category + "|" + r.series === value;
				return r[key] === value;
			});
			b.onclick = () =>
				openIndex(
					value.replace("|", " / ").replace(":", " — ") +
						(key === "month" ? " 月" : ""),
					list,
				);
		}
	}

	tabs("#metrics", (i) => {
		const values = months.map((m) => [m.count, m.han, m.notes, m.active][i]);
		$$(".months button").forEach((b, j) => {
			b.firstElementChild.style.height =
				(100 * values[j]) / Math.max(...values) + "%";
			b.querySelector("b").textContent = num(values[j]);
		});
	});

	const excludedStats = new Set(["心灵碎片", "画廊", "相册"]);
	const articles = rows.filter((r) => !excludedStats.has(r.category));
	const articleHan = sum(articles);
	$("#article-list").onclick = () => openIndex("分类统计", articles);
	const groups = [...new Set(articles.map((r) => r.category))].map((name) => {
		const entries = articles.filter((r) => r.category === name);
		return { name, entries, n: entries.length, han: sum(entries) };
	});
	const maxN = Math.max(1, ...groups.map((g) => g.n));
	const maxHan = Math.max(1, ...groups.map((g) => g.han));
	tabs("#ranking", (i) => {
		const key = i ? "han" : "n";
		groups.sort((a, b) => b[key] - a[key]);
		const list = $("#ranking-list");
		list.style.setProperty("--rows", String(Math.ceil(groups.length / 2)));
		list.replaceChildren();
		for (const g of groups) {
			const b = button("", () => openIndex(g.name, g.entries));
			b.append(el("strong", g.name));
			for (const [value, total, max, unit] of [
				[g.n, articles.length, maxN, "篇"],
				[g.han, articleHan, maxHan, "字"],
			]) {
				const pct = (value * 100) / total;
				const barPct = (value * 90) / max;
				const row = el("span");
				const track = el("i");
				track.style.setProperty("--value", barPct.toFixed(2) + "%");
				row.append(
					track,
					el("span", num(value) + " " + unit),
					el("b", pct > 0 && pct < 0.1 ? "<0.1%" : pct.toFixed(1) + "%"),
				);
				b.append(row);
			}
			list.append(b);
		}
	});
	$(".receipt input").oninput = (e) => {
		$("#speed").value = e.target.value;
		$("#hours").value = (articleHan / 60 / e.target.value).toFixed(1);
	};

	// Selected literal terms. Counts and excerpts share the same matcher.
	const vocabulary =
		`世界 生活 自己 人类 朋友 时间 喜欢 温柔 生命 回忆 过去 未来 记忆 忘记 永远 今天 眼睛 天空 雨水 月亮 星星 阳光 太阳 海洋 光芒 黄昏 夜晚 季节 影子 春天 夏天 明天 飞翔 蝴蝶 翅膀 苔藓 羽毛 荒原 噩梦 童话 梦见 故事 文字 诗歌 散文 小说 文学 创作 现实 幻想 魔法 魔法少女 憎恨 怨恨 杀戮 痛苦 开心 希望 小猫 可爱 蚊子 小孩 孩子 奶奶 妈妈 老师 小学 学校 大学 考试 复习 学习 教学 实习 面试 秋招 公司 工作 深圳 滑板 博客 游戏 开发 独立游戏 空洞骑士 宝可梦 小骑士 阿罗拉 皮卡丘 基金 投资 收益 数据 模型 训练 代码 项目 用户 软件 功能 系统 计算机 网络 算法 函数 变量 程序 接口 编程 网站 服务器 数据库 文件 页面 资源 教育 设计 对象 任务 测试 测试用例 概率 矩阵 物理 内存 脚本 线性代数 字符 编码 浏览器 请求 组件 角色 节点 动画 对话 关卡 伤害 战斗 经验 技能 队伍 屏幕 玻璃 同学 阳台 恋人 恋爱 生日 梦境 失眠 睡觉 咖啡 火车 手机 AI Claude GPT Vilstia VMina Python Godot RenPy FastAPI WebGal TypeScript JavaScript React SQL Agent API Bug GitHub`.split(
			" ",
		);
	const scopes = {
		全年: () => true,
		"散文 · 诗歌": (r) => ["散文", "诗与歌"].includes(r.category),
		小说: (r) => ["同人文", "轻小说"].includes(r.category),
		"学习 · 技术": (r) => skills.includes(r.category),
		"日记 · 杂文": (r) => ["日记本", "杂文"].includes(r.category),
		心灵碎片: (r) => !!r.mood,
	};
	let corpus = [];
	for (const btn of $$("[data-keyword]")) {
		btn.onclick = () => concordance(btn.dataset.keyword, rows);
	}
	for (const btn of $$("[data-keyword-month]")) {
		btn.onclick = (e) => {
			e.stopPropagation();
			const [word, mm] = btn.dataset.keywordMonth.split("|");
			const inMonth = rows.filter((r) => r.day.startsWith(mm + "-"));
			const matches = inMonth.filter((r) => occurrences(r, word) > 0);
			const total = matches.reduce((s, r) => s + occurrences(r, word), 0);
			openIndex(`${Number(mm)} 月 · ${word} · ${num(total)} 次`, matches, word);
		};
	}
	function concordance(word, source = corpus) {
		const matches = source.filter((r) => occurrences(r, word) > 0);
		const total = matches.reduce((s, r) => s + occurrences(r, word), 0);
		openIndex(word + " · " + num(total) + " 次", matches, word);
	}
	for (const scope of Object.keys(scopes))
		$("#scopes").append(el("button", scope));
	tabs("#scopes", (i) => {
		corpus = rows.filter(Object.values(scopes)[i]);
		const text = corpus.map((r) => r.text).join("\n");
		const words = vocabulary
			.map((w) => [w, literalCount(text, w)])
			.filter((x) => x[1] > 0)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 48);
		const cloud = $("#cloud");
		cloud.replaceChildren();
		if (!words.length) return;
		const max = words[0][1];
		const min = words[words.length - 1][1];
		const scaleOf = (n) =>
			max === min ? 0.7 : Math.pow((n - min) / (max - min), 1.15);
		const bands = buildRadialRows(words);
		bands.forEach((band) => {
			const rowEl = el("div");
			rowEl.className = "cloud-row";
			band.forEach(([w, n]) => {
				const b = button(w, () => concordance(w));
				b.append(el("sup", num(n)));
				b.style.setProperty("--scale", scaleOf(n).toFixed(3));
				const rank = words.findIndex((x) => x[0] === w);
				if (rank < 3) b.classList.add("cloud-peak");
				rowEl.append(b);
			});
			cloud.append(rowEl);
		});
	});
	$("#lookup").onsubmit = (e) => {
		e.preventDefault();
		const q = e.target.querySelector("input").value.trim();
		if (q) concordance(q);
	};

	const poems = rows.filter((r) => r.category === "诗与歌");
	for (const r of poems) $("#poem-list").append(el("button", r.title));
	tabs("#poem-list", (i) => {
		const r = poems[i];
		$(".poem small").textContent =
			r.day + "　/　" + (i + 1) + " · " + poems.length;
		$(".poem h3").textContent = r.title;
		$(".poem blockquote").replaceChildren(
			...r.text.split("\n\n").map((stanza) => el("p", stanza)),
		);
		$(".poem a").href = r.url;
	});

	let stack = [],
		at = 0,
		channel = "";
	function tune() {
		const r = stack[at];
		$("#frequency").textContent =
			r.day +
			"　/　" +
			(r.mood || r.category) +
			"　" +
			(at + 1) +
			" / " +
			stack.length;
		$("#clip").textContent = r.text;
		$("#clip").scrollTop = 0;
		$("#radio-all").textContent = stack.length + " 条";
	}
	function station(i, mood = "") {
		channel = ["心灵碎片", "冷笑话", "段子", "择摘拾玑"][i];
		stack = rows.filter(
			(r) => r.category === channel && (!mood || r.mood === mood),
		);
		at =
			i || mood ? 0 : stack.findIndex((r) => r.text.includes("毛茸茸的大尾巴"));
		$("#moods").hidden = !!i;
		for (const b of $$("#moods button"))
			b.setAttribute("aria-pressed", String(b.dataset.mood === mood));
		tune();
	}
	tabs("#stations", station);
	for (const b of $$("#moods button"))
		b.onclick = () =>
			station(
				0,
				b.getAttribute("aria-pressed") === "true" ? "" : b.dataset.mood,
			);
	$("#radio-all").onclick = () => openIndex(channel, stack);
	$$(".controls button").forEach(
		(b, i) =>
			(b.onclick = () => {
				at =
					(at +
						(i === 1
							? 1 + Math.floor(Math.random() * (stack.length - 1))
							: i - 1) +
						stack.length) %
					stack.length;
				tune();
			}),
	);

	const diaries = rows.filter((r) => r.category === "日记本");
	const diaryButtons = [];
	const moodDots = $$(".mood-dot[data-diary-index]");
	function selectDiary(i) {
		active(diaryButtons, i);
		moodDots.forEach((dot) =>
			dot.classList.toggle(
				"is-active",
				Number(dot.dataset.diaryIndex) === i,
			),
		);
		const r = diaries[i];
		const [weather, ...lines] = r.text.split("\n");
		$(".diary small").textContent = weather;
		$(".diary p").textContent =
			lines.find((x) => x.length > 15) || lines.join(" ");
		$(".diary a").textContent = r.title;
		$(".diary a").href = r.url;
		addIcon($(".diary a"));
	}
	for (const r of diaries) {
		const b = el("button", r.day);
		b.append(el("b", r.text.match(/心情指数：([+0-9]+)/)?.[1]));
		diaryButtons.push(b);
		$("#diary-days").append(b);
	}
	diaryButtons.forEach((b, i) => {
		b.onclick = () => selectDiary(i);
	});
	moodDots.forEach((dot) => {
		const idx = Number(dot.dataset.diaryIndex);
		dot.addEventListener("click", () => selectDiary(idx));
		dot.addEventListener("keydown", (e) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				selectDiary(idx);
			}
		});
	});
	if (diaries.length) selectDiary(0);
}

init();
