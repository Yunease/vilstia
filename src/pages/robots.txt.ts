import type { APIRoute } from "astro";

// GEO policy: allow search engines and AI citation crawlers (except Claude),
// while blocking all AI model training crawlers.  The Content-Signal
// directive (and matching HTTP header) tells compliant crawlers
// (Cloudflare, Mistral, and others adopting the spec) how the content
// may be used; specific bot blocks catch the ones that ignore it.
const robotsTxt = `# 全局:搜索引擎全部放行,禁止 AI 训练,允许 AI 引用(Claude 全禁,Google-Extended 放行以兼容 Gemini App 引用)
User-agent: *
Content-Signal: search=yes, ai-train=no, use=reference
Allow: /
Disallow: /_astro/

# Google: 放行 Google-Extended 以允许 Gemini App / Vertex AI 引用（Grounding）
# 注意：Google 目前不区分「训练」与「非搜索引用」，放行后同时允许两者
User-agent: Google-Extended
Allow: /

# OpenAI: 禁止训练,允许搜索/引用与用户实时抓取
User-agent: GPTBot
Disallow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /

# Anthropic Claude: 训练、搜索/引用、用户实时抓取全部禁止
User-agent: ClaudeBot
Disallow: /
User-agent: Claude-SearchBot
Disallow: /
User-agent: Claude-User
Disallow: /

# Apple Intelligence: 禁止训练,Siri/Spotlight 搜索走全局规则
User-agent: Applebot-Extended
Disallow: /

# Meta: 禁止训练,允许搜索/引用与用户实时抓取
User-agent: meta-externalagent
Disallow: /
User-agent: Meta-WebIndexer
Allow: /
User-agent: Meta-ExternalFetcher
Allow: /

# Perplexity: 允许搜索/引用与用户实时抓取
User-agent: PerplexityBot
Allow: /
User-agent: Perplexity-User
Allow: /

# DeepSeek: 允许引用,禁止训练(由 Content-Signal 声明)
User-agent: DeepSeekBot
Allow: /

# Common Crawl(被多家 AI 用作训练数据源)
User-agent: CCBot
Disallow: /

# 国内大模型训练爬虫: 全部禁止
User-agent: Bytespider
Disallow: /
User-agent: QuarkBot
Disallow: /

Sitemap: ${new URL("sitemap-index.xml", import.meta.env.SITE).href}
`.trim();

export const GET: APIRoute = () => {
	return new Response(robotsTxt, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			// Echo the same Content-Signal policy as an HTTP header so
			// crawlers that don't parse the robots.txt directive still
			// see the intent.
			"Content-Signal": "search=yes, ai-train=no, use=reference",
		},
	});
};
