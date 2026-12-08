const MAJOR_PARAM_REGEX = /^\/(?:channels|guilds|webhooks)\/(\d{17,20})(?:\/([^/?]+))?/;
const SNOWFLAKE_SEGMENT_REGEX = /\/\d{17,20}/g;

export function getRouteKey(method: string, path: string): string {
	const cleanPath = path.split("?")[0] ?? path;
	const majorMatch = MAJOR_PARAM_REGEX.exec(cleanPath);

	let major = "global";
	if (majorMatch?.[1]) {
		major =
			cleanPath.startsWith("/webhooks/") && majorMatch[2]
				? `${majorMatch[1]}:${majorMatch[2]}`
				: majorMatch[1];
	}

	const normalized = cleanPath.replace(SNOWFLAKE_SEGMENT_REGEX, "/:id");
	return `${method.toUpperCase()}:${normalized}:${major}`;
}

export function getMajorParam(routeKey: string): string {
	return routeKey.split(":").at(-1) ?? "global";
}
