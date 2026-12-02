import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimRotationPicks } from "../db/rotation";
import { snapfluencer } from "./snapfluencer";

vi.mock("../db/rotation", () => ({
	claimRotationPicks: vi.fn(),
}));

const ctx = {
	chat: { id: 1, type: "group" },
	from: { id: 999 },
	db: {
		update: vi.fn().mockReturnThis(),
		set: vi.fn().mockReturnThis(),
		where: vi.fn().mockResolvedValue(undefined),
	},
	telegram: { getChatMember: vi.fn() },
	reply: vi.fn(),
	sendMessage: vi.fn().mockResolvedValue({ message_id: 1 }),
};

describe("snapfluencer fair rotation", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		ctx.telegram.getChatMember.mockResolvedValue({
			user: { id: 101, username: "current_bob", first_name: "Bob" },
		});
	});

	it("announces a member only after the rotation claim resolves", async () => {
		vi.mocked(claimRotationPicks).mockResolvedValue([
			{
				userId: 101,
				username: "bob",
				firstName: "Bob",
			} as never,
		]);

		await snapfluencer(ctx as never);

		expect(claimRotationPicks).toHaveBeenCalledWith(ctx.db, 1, 1);
		expect(ctx.sendMessage).toHaveBeenCalledWith(
			'🎉 <a href="tg://user?id=101">@current_bob</a> on snapfluensseri!',
			{ parse_mode: "HTML" },
		);
		expect(ctx.telegram.getChatMember).toHaveBeenCalledWith(1, 101);
		expect(
			vi.mocked(claimRotationPicks).mock.invocationCallOrder[0],
		).toBeLessThan(ctx.sendMessage.mock.invocationCallOrder[0]);
	});

	it("still announces the selected ID when the profile lookup fails", async () => {
		vi.mocked(claimRotationPicks).mockResolvedValue([
			{ userId: 101, username: "reassigned", firstName: "B<&b" } as never,
		]);
		ctx.telegram.getChatMember.mockRejectedValueOnce(new Error("Unavailable"));
		await snapfluencer(ctx as never);
		expect(ctx.sendMessage).toHaveBeenCalledWith(
			'🎉 <a href="tg://user?id=101">B&lt;&amp;b</a> on snapfluensseri!',
			{ parse_mode: "HTML" },
		);
		expect(ctx.db.update).not.toHaveBeenCalled();
	});

	it("reports an empty opted-in group", async () => {
		vi.mocked(claimRotationPicks).mockResolvedValue([]);

		await snapfluencer(ctx as never);

		expect(ctx.sendMessage).not.toHaveBeenCalled();
		expect(ctx.telegram.getChatMember).not.toHaveBeenCalled();
		expect(ctx.reply).toHaveBeenCalledWith(
			"Ei soveltuvia jäseniä. Tee /join liittyäksesi.",
		);
	});
});
