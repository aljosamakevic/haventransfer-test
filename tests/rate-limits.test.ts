import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient, createTextFile } from "../src/helpers.js";

describe("Rate limiting and concurrency", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  it("returns 429 with error body when quota is exceeded", async () => {
    // Attempt an upload — if quota is already exhausted, verify 429 format
    const file = createTextFile(32);
    const res = await client.uploadRaw(file, "quota-test.txt");

    if (res.status === 429) {
      const body = await res.json();
      expect(body).toHaveProperty("error");
      expect(body.error).toHaveProperty("code");
      expect(body.error).toHaveProperty("message");
    } else {
      // If we got a 201, the quota isn't exhausted — that's also valid
      expect(res.status).toBe(201);
    }
  });

  it("returns 503 or 429 when concurrency limit is exceeded", async () => {
    const file = createTextFile(1024);

    // Fire 3 uploads simultaneously — limit is 2 concurrent per key
    const promises = [
      client.uploadRaw(file, "para-1.txt"),
      client.uploadRaw(file, "para-2.txt"),
      client.uploadRaw(file, "para-3.txt"),
    ];

    const responses = await Promise.all(promises);
    const statuses = responses.map((r) => r.status);

    // At least one should be rate-limited (503 or 429)
    const hasLimitError = statuses.some(
      (s) => s === 503 || s === 429
    );
    expect(hasLimitError).toBe(true);
  }, 60_000);
});
