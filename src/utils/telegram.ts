/**
 * Link to the stable user ID, using the username or name as an escaped label.
 */
export function formatMention(
	userId: number | bigint,
	username?: string | null,
	firstName?: string | null,
): string {
	const label = username ? `@${username}` : firstName || `User ${userId}`;
	return `<a href="tg://user?id=${userId}">${escapeHTML(label)}</a>`;
}

/**
 * Safely escapes strings for Telegram's HTML parse mode.
 */
export const escapeHTML = (str: string = "") =>
	str.replace(
		/[&<>"']/g,
		(m) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[m] || m,
	);
