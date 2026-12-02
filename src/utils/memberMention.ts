import { and, eq } from "drizzle-orm";
import type { Telegram } from "telegraf";
import type { User as TelegramUser } from "telegraf/types";
import type { DB } from "../db/client";
import { groupMembers, type User } from "../db/schema";
import { withDbRetry } from "./helpers";
import { formatMention } from "./telegram";

/** Refresh only the winner's display metadata; the mention always targets their ID. */
export async function getMemberMention(
	db: DB,
	telegram: Pick<Telegram, "getChatMember">,
	chatId: number,
	member: Pick<User, "userId" | "username" | "firstName">,
): Promise<string> {
	let user: TelegramUser;
	try {
		({ user } = await telegram.getChatMember(chatId, member.userId));
	} catch {
		// A failed lookup must not advertise an unverified, possibly reassigned handle.
		console.warn("[PROFILE LOOKUP] Using an ID-linked name for the draw.");
		return formatMention(member.userId, null, member.firstName);
	}

	try {
		await withDbRetry(() =>
			db
				.update(groupMembers)
				.set({
					username: user.username ?? null,
					firstName: user.first_name,
					updatedAt: new Date(),
				})
				.where(
					and(
						eq(groupMembers.chatId, chatId),
						eq(groupMembers.userId, member.userId),
					),
				),
		);
	} catch {
		// The current profile is still usable even if updating the cache fails.
		console.warn("[PROFILE CACHE] Unable to save the refreshed draw profile.");
	}

	return formatMention(member.userId, user.username, user.first_name);
}
