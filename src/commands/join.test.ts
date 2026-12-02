import { describe, expect, it, vi } from "vitest";
import { groupMembers } from "../db/schema";
import { join } from "./join";

describe("join profile refresh", () => {
	it.each(["current_handle", undefined])(
		"refreshes an existing member with username %s without resetting draw state",
		async (username) => {
			const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
			const values = vi.fn().mockReturnValue({
				onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
				onConflictDoUpdate,
			});
			const ctx = {
				chat: { id: 1, type: "group" },
				from: { id: 101, username, first_name: "Current" },
				db: { insert: vi.fn().mockReturnValue({ values }) },
				reply: vi.fn(),
			};
			await join(ctx as never);
			expect(onConflictDoUpdate).toHaveBeenCalledWith({
				target: [groupMembers.chatId, groupMembers.userId],
				set: {
					isOptedIn: true,
					username: username ?? null,
					firstName: "Current",
					updatedAt: expect.any(Date),
				},
			});
		},
	);
});
