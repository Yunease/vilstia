import type { APIRoute } from "astro";
import { memory26, SKILL_CATEGORIES } from "@utils/memory26";

export const GET: APIRoute = async () => {
	const { rows, months } = await memory26();
	return new Response(
		JSON.stringify({ rows, months, skills: [...SKILL_CATEGORIES] }),
		{
			headers: {
				"Content-Type": "application/json; charset=utf-8",
			},
		},
	);
};
