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

	// Precomputed with jieba POS segmentation (全年: per-post cap=5, 散文 300%, 同人文/轻小说 120%, mess 60%, 学习笔记/技术文章/游戏开发 40%, others 100%; standalone scopes 100%; top 60).
	const wordClouds = {
		"全年": [["自己", 331], ["喜欢", 194], ["游戏", 132], ["时间", 124], ["世界", 113], ["AI", 112], ["人类", 111], ["孩子", 108], ["工作", 104], ["杀戮", 93], ["过去", 92], ["信息", 90], ["未来", 85], ["生活", 81], ["朋友", 78], ["方向", 74], ["学校", 72], ["速度", 72], ["实习", 70], ["数据", 70], ["开发", 68], ["代码", 67], ["眼睛", 67], ["学习", 66], ["老师", 66], ["能力", 66], ["希望", 61], ["老板", 61], ["离开", 59], ["失去", 58], ["学生", 57], ["名字", 56], ["计算机", 56], ["完整", 55], ["声音", 54], ["母亲", 54], ["对象", 53], ["手机", 53], ["人生", 52], ["项目", 52], ["努力", 51], ["认真", 51], ["训练", 50], ["原本", 49], ["设计", 49], ["公司", 48], ["重新", 48], ["定义", 46], ["亲爱的", 45], ["剩下", 45], ["天空", 45], ["属性", 45], ["测试", 45], ["操作", 44], ["认识", 44], ["环境", 43], ["技术", 42], ["文件", 42], ["结构", 42], ["计算", 42]],
		"散文 · 诗歌": [["自己", 46], ["喜欢", 28], ["游戏", 15], ["人类", 13], ["世界", 12], ["朋友", 12], ["眼睛", 12], ["天空", 11], ["失去", 11], ["德罗", 11], ["时间", 11], ["过去", 10], ["音频", 10], ["亲爱的", 9], ["杀戮", 9], ["生命", 9], ["方向", 8], ["未来", 8], ["牙齿", 8], ["碎片", 8], ["离开", 8], ["人生", 7], ["声音", 7], ["夜晚", 7], ["手机", 7], ["碾碎", 7], ["耳机", 7], ["讨厌", 7], ["速度", 7], ["土地", 6], ["希望", 6], ["皮肤", 6], ["稀疏", 6], ["空气", 6], ["翅膀", 6], ["追问", 6], ["青春", 6], ["Steam", 5], ["专业", 5], ["丛林", 5], ["兴趣", 5], ["告别", 5], ["哭泣", 5], ["回忆", 5], ["均衡", 5], ["孩子", 5], ["尊贵", 5], ["时代", 5], ["活着", 5], ["温和", 5], ["漫长", 5], ["电梯", 5], ["石人", 5], ["触摸", 5], ["记得", 5], ["露出", 5], ["颜色", 5], ["飞翔", 5], ["飞行", 5], ["人儿", 4]],
		"小说": [["自己", 110], ["工作", 71], ["训练", 64], ["战斗", 60], ["水晶", 54], ["母亲", 53], ["时间", 51], ["编程", 46], ["速度", 43], ["地区", 42], ["孩子", 40], ["兼职", 34], ["游客", 34], ["导电", 33], ["生活", 33], ["过去", 33], ["飞鼠", 33], ["卷儿", 32], ["喜欢", 32], ["歧路", 32], ["小姐", 30], ["老板", 29], ["忍者", 28], ["秘密", 28], ["AI", 27], ["世界", 27], ["人类", 27], ["可爱", 26], ["基地", 26], ["空间", 26], ["社长", 24], ["铁面", 24], ["冲刺", 23], ["女仆", 23], ["弗迪", 23], ["努力", 22], ["博文", 22], ["社团", 22], ["希尔", 21], ["老师", 21], ["学校", 20], ["帕德尼", 20], ["歌德", 20], ["离开", 20], ["超坏", 20], ["冠军", 19], ["名字", 19], ["学习", 19], ["学生", 19], ["缪拉", 19], ["参与", 18], ["对战", 18], ["方向", 18], ["朋友", 18], ["现实", 18], ["眼睛", 18], ["穿着", 18], ["表弟", 18], ["说出", 18], ["进攻", 18]],
		"学习 · 技术": [["数据", 232], ["信息", 195], ["教学", 180], ["评价", 164], ["语句", 157], ["学生", 142], ["文件", 128], ["节点", 127], ["学习", 122], ["模型", 115], ["函数", 113], ["参数", 108], ["AI", 107], ["计算", 106], ["定义", 99], ["收益", 95], ["信息技术", 94], ["活动", 90], ["脚本", 90], ["游戏", 88], ["特性", 87], ["界面", 82], ["网络", 80], ["能力", 80], ["SQL", 78], ["系统", 78], ["计算机", 76], ["课程", 76], ["技术", 75], ["设计", 74], ["知识", 72], ["任务", 71], ["标签", 70], ["用户", 70], ["科技", 69], ["代码", 68], ["操作", 68], ["自己", 68], ["名词", 66], ["组件", 66], ["字节", 64], ["理财", 64], ["腾讯", 64], ["按钮", 63], ["资源", 60], ["传输", 58], ["训练", 58], ["答案", 57], ["行为", 57], ["行列式", 57], ["工具", 56], ["矩阵", 55], ["项目", 55], ["事件", 54], ["协议", 54], ["功能", 53], ["对象", 53], ["素养", 53], ["红利", 53], ["请求", 53]],
		"日记 · 杂文": [["测试", 141], ["自己", 114], ["Agent", 82], ["游戏", 82], ["Nima", 77], ["开发", 72], ["老师", 72], ["任务", 70], ["喜欢", 67], ["项目", 63], ["AI", 62], ["回答", 58], ["魔法", 58], ["模型", 55], ["面试", 51], ["工具", 49], ["孩子", 48], ["实习", 48], ["面试官", 47], ["能力", 44], ["技术", 42], ["QA", 41], ["工作", 41], ["希望", 39], ["信息", 37], ["学校", 36], ["气球", 35], ["介质", 34], ["滑板", 34], ["小孩", 33], ["未来", 33], ["岗位", 32], ["用户", 32], ["沟通", 31], ["场景", 30], ["公司", 29], ["功能", 29], ["环境", 29], ["经历", 29], ["时间", 28], ["法术", 27], ["资源", 27], ["施法", 25], ["系统", 25], ["经验", 25], ["设计", 24], ["完整", 23], ["建议", 23], ["世界", 22], ["妈妈", 22], ["结构", 22], ["训练", 22], ["上课", 21], ["奶奶", 21], ["母亲", 21], ["生活", 21], ["进程", 21], ["错误", 21], ["人类", 20], ["击破", 20]],
		"心灵碎片": [["杀戮", 92], ["自己", 87], ["AI", 62], ["喜欢", 52], ["游戏", 43], ["世界", 35], ["上班", 33], ["人类", 33], ["老师", 27], ["讨厌", 22], ["列表", 21], ["孩子", 21], ["憎恨", 21], ["时代", 21], ["实习", 20], ["老板", 20], ["朋友", 19], ["生活", 19], ["绷住", 18], ["弱智", 17], ["Apex", 16], ["Claude", 16], ["代码", 16], ["恶俗", 16], ["小孩", 15], ["开发", 15], ["时间", 15], ["空间", 15], ["Bug", 14], ["学校", 14], ["蚊子", 14], ["项目", 14], ["工作", 13], ["最好", 13], ["角色", 13], ["过去", 13], ["恐怖", 12], ["砍死", 12], ["豆包", 12], ["亲爱的", 11], ["人生", 11], ["感谢", 11], ["成功", 11], ["算法", 11], ["信息", 10], ["可爱", 10], ["复习", 10], ["小学", 10], ["小窗", 10], ["思考", 10], ["怨恨", 10], ["感受", 10], ["文档", 10], ["测试", 10], ["网络", 10], ["行为", 10], ["OC", 9], ["功能", 9], ["声音", 9], ["奥特曼", 9]],
	};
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
	const scopeNames = Object.keys(scopes);
	tabs("#scopes", (i) => {
		const scopeName = scopeNames[i];
		corpus = rows.filter(scopes[scopeName]);
		const words = wordClouds[scopeName] || [];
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
