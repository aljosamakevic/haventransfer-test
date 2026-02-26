import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import {
  getClient,
  createTextFile,
  randomIdempotencyKey,
  sleep,
} from "../src/helpers.js";

describe("Idempotency-Key header", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  it("returns the same uploadId for duplicate requests with the same key", async () => {
    const key = randomIdempotencyKey();
    const file = createTextFile(128);

    const res1 = await client.upload(file, "idem.txt", {
      idempotencyKey: key,
    });

    await sleep(500);

    const res2 = await client.upload(file, "idem.txt", {
      idempotencyKey: key,
    });

    expect(res1.uploadId).toBe(res2.uploadId);
  });

  it("rejects idempotency key shorter than 8 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: "short",
    });
    expect(res.status).toBe(400);
  });

  it("rejects idempotency key longer than 64 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: "x".repeat(65),
    });
    expect(res.status).toBe(400);
  });

  it("accepts idempotency key at exactly 8 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: randomIdempotencyKey(8),
    });
    expect(res.status).toBe(201);
  });

  it("accepts idempotency key at exactly 64 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: randomIdempotencyKey(64),
    });
    expect(res.status).toBe(201);
  });
});
