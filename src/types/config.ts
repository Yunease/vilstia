import type { AUTO_MODE, DARK_MODE, LIGHT_MODE } from "@constants/constants";

export type SiteConfig = {
	title: string;
	subtitle: string;
	description: string;
	// Shorter variant for social-share previews (og:description, twitter:description).
	// Falls back to `description` when omitted.  Kept short because Chinese social
	// platforms (WeChat / Weibo / QQ) truncate aggressively and the user targets
	// the Chinese audience where concise copy reads better.
	ogDescription?: string;

	lang:
		| "en"
		| "zh_CN"
		| "zh_TW"
		| "ja"
		| "ko"
		| "es"
		| "th"
		| "vi"
		| "tr"
		| "id";

	themeColor: {
		hue: number;
		fixed: boolean;
	};
	banner: {
		enable: boolean;
		src: string;
		position?: "top" | "center" | "bottom";
		credit: {
			enable: boolean;
			text: string;
			url?: string;
		};
	};
	toc: {
		enable: boolean;
		depth: 1 | 2 | 3;
	};

	ogImage: {
		src: string;
		width: number;
		height: number;
		alt: string;
	};

	// Default display dimensions for external post covers.
	// Used by ImageWrapper to set width/height on the <img> so the browser can
	// reserve layout space and avoid CLS. Aspect ratio is preserved by CSS scaling.
	coverDisplay: {
		width: number;
		height: number;
	};

	articleAuthor?: string;

	favicon: Favicon[];
};

export type Favicon = {
	src: string;
	theme?: "light" | "dark";
	sizes?: string;
};

export enum LinkPreset {
	Home = 0,
	Archive = 1,
	About = 2,
	Silhouette = 3,
	Friends = 4,
	Social = 5,
}

export type NavBarLink = {
	name: string;
	url: string;
	external?: boolean;
	type?: "silhouette" | "social";
};

export type NavBarConfig = {
	links: (NavBarLink | LinkPreset)[];
};

export type ProfileConfig = {
	avatar?: string;
	name: string;
	bio?: string;
	links: {
		name: string;
		url: string;
		icon: string;
	}[];
};

export type LicenseConfig = {
	enable: boolean;
	name: string;
	url: string;
};

export type LIGHT_DARK_MODE =
	| typeof LIGHT_MODE
	| typeof DARK_MODE
	| typeof AUTO_MODE;

export type BlogPostData = {
	body: string;
	title: string;
	published: Date;
	description: string;
	tags: string[];
	draft?: boolean;
	image?: string;
	category?: string;
	prevTitle?: string;
	prevSlug?: string;
	nextTitle?: string;
	nextSlug?: string;
};

export type ExpressiveCodeConfig = {
	theme: string;
	shiki?: {
		langAlias?: Record<string, string>;
	};
};

export type Collection = {
	name: string;
	count: number;
};

export type FriendConfig = {
	name: string;
	avatar: string;
	url: string;
	bio?: string;
};

export type InclusionConfig = {
	name: string;
	url: string;
	description?: string;
	icon?: string;
};

export type ContactConfig = {
	label: string;
	value: string;
	url?: string;
	note?: string;
};
