import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "../db/client";
import { groupMembers } from "../db/schema";
import { getMemberMention } from "./memberMention";
import { formatMention } from "./telegram";

describe("draw member mentions", () => {
	const member = { userId: 101, username: "former_handle", firstName: "Old" };
	const telegram = { getChatMember: vi.fn() };
	const where = vi.fn();
	const set = vi.fn().mockReturnValue({ where });
	const db = { update: vi.fn().mockReturnValue({ set }) };
	const mention = () =>
		getMemberMention(db as unknown as DB, telegram, 1, member);

	beforeEach(() => {
		vi.clearAllMocks();
		where.mockResolvedValue(undefined);
		telegram.getChatMember.mockResolvedValue({
			user: { id: 101, username: "current_handle", first_name: "Current" },
		});
	});

	it("refreshes a reassigned handle while keeping the selected ID as the target", async () => {
		expect(await mention()).toBe(
			'<a href="tg://user?id=101">@current_handle</a>',
		);
		expect(telegram.getChatMember).toHaveBeenCalledWith(1, 101);
		expect(db.update).toHaveBeenCalledWith(groupMembers);
		expect(set).toHaveBeenCalledWith({
			username: "current_handle",
			firstName: "Current",
			updatedAt: expect.any(Date),
		});
		expect(where).toHaveBeenCalledWith(
			and(eq(groupMembers.chatId, 1), eq(groupMembers.userId, 101)),
		);
	});

	it("clears a removed username and escapes the current name exactly once", async () => {
		telegram.getChatMember.mockResolvedValueOnce({
			user: { id: 101, first_name: "A<&\"'" },
		});
		expect(await mention()).toBe(
			'<a href="tg://user?id=101">A&lt;&amp;&quot;&#39;</a>',
		);
		expect(set).toHaveBeenCalledWith({
			username: null,
			firstName: "A<&\"'",
			updatedAt: expect.any(Date),
		});
	});

	it("does not reuse a cached handle or change the cache when lookup fails", async () => {
		telegram.getChatMember.mockRejectedValueOnce(new Error("Unavailable"));
		expect(await mention()).toBe('<a href="tg://user?id=101">Old</a>');
		expect(db.update).not.toHaveBeenCalled();
	});

	it("uses the live profile even if the cache cannot be written", async () => {
		where.mockRejectedValue(new Error("Database unavailable"));
		expect(await mention()).toBe(
			'<a href="tg://user?id=101">@current_handle</a>',
		);
	});

	it("always links usernames to the ID and escapes the label", () => {
		expect(formatMention(101, "old&handle", "Name")).toBe(
			'<a href="tg://user?id=101">@old&amp;handle</a>',
		);
		expect(formatMention(101)).toBe('<a href="tg://user?id=101">User 101</a>');
	});
});
