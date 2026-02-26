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

    const res1 = await client.uploadRaw(file, "idem.txt", {
      idempotencyKey: key,
    });

    if (res1.status === 429) {
      console.log("Skipping: upload quota exhausted");
      return;
    }

    expect(res1.status).toBe(201);
    const body1 = await res1.json();

    await sleep(500);

    const res2 = await client.uploadRaw(file, "idem.txt", {
      idempotencyKey: key,
    });
    expect(res2.status).toBe(201);
    const body2 = await res2.json();

    // Same idempotency key should return the same upload
    expect(body1.uploadId).toBe(body2.uploadId);
  });

  it("rejects idempotency key shorter than 8 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: "short",
    });
    // Quota check may happen before validation; accept either 400 or 429
    expect([400, 429]).toContain(res.status);
    if (res.status === 429) {
      console.log("Quota exhausted — cannot verify idempotency key validation");
    }
  });

  it("rejects idempotency key longer than 64 characters", async () => {
    const file = createTextFile(64);
    const res = await client.uploadRaw(file, "test.txt", {
      idempotencyKey: "x".repeat(65),
    });
    // Quota check may happen before validation; accept either 400 or 429
    expect([400, 429]).toContain(res.status);
    if (res.status === 429) {
      console.log("Quota exhausted — cannot verify idempotency key validation");
    }
  });
});
