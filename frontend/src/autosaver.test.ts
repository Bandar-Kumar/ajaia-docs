import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError, type DocumentChanges } from "./api";
import { Autosaver } from "./autosaver";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("a burst of edits becomes one save", async () => {
  const save = vi.fn(async (version: number, _: DocumentChanges) => ({ version: version + 1 }));
  const saver = new Autosaver(1, save, () => {});
  saver.queue({ content: "a" });
  saver.queue({ content: "ab" });
  saver.queue({ title: "T" });
  await vi.advanceTimersByTimeAsync(800);
  expect(save.mock.calls).toEqual([[1, { content: "ab", title: "T" }]]);
});

test("edits made during a save go out afterwards with the new version", async () => {
  const finish: Array<(result: { version: number }) => void> = [];
  const save = vi.fn(
    (_v: number, _c: DocumentChanges) =>
      new Promise<{ version: number }>((resolve) => finish.push(resolve)),
  );
  const saver = new Autosaver(1, save, () => {});
  saver.queue({ content: "a" });
  await vi.advanceTimersByTimeAsync(800);
  saver.queue({ content: "ab" });
  await vi.advanceTimersByTimeAsync(800);
  expect(save).toHaveBeenCalledTimes(1);
  finish[0]({ version: 2 });
  await vi.advanceTimersByTimeAsync(0);
  expect(save.mock.calls[1]).toEqual([2, { content: "ab" }]);
});

test("a failed save keeps the edits so a retry can send them", async () => {
  const save = vi
    .fn(async (_v: number, _c: DocumentChanges) => ({ version: 2 }))
    .mockRejectedValueOnce(new ApiError("offline", 0));
  const onStatus = vi.fn();
  const saver = new Autosaver(1, save, onStatus);
  saver.queue({ content: "a" });
  expect(await saver.flush()).toBe(false);
  expect(onStatus).toHaveBeenLastCalledWith("error", "offline");
  expect(await saver.flush()).toBe(true);
  expect(save.mock.calls[1]).toEqual([1, { content: "a" }]);
});

test("a conflict stops saving", async () => {
  const save = vi.fn(async (_v: number, _c: DocumentChanges): Promise<{ version: number }> => {
    throw new ApiError("changed", 409);
  });
  const onStatus = vi.fn();
  const saver = new Autosaver(1, save, onStatus);
  saver.queue({ content: "a" });
  expect(await saver.flush()).toBe(false);
  saver.queue({ content: "ab" });
  await vi.advanceTimersByTimeAsync(5000);
  expect(save).toHaveBeenCalledTimes(1);
  expect(onStatus).toHaveBeenLastCalledWith("conflict");
});
