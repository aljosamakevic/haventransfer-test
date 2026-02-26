import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient, createTextFile } from "../src/helpers.js";

describe("Rate limiting and concurrency", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  it("returns 429 when rate limit is exceeded", async () => {
    const file = createTextFile(32);
    const results: number[] = [];

    for (let i = 0; i < 12; i++) {
      const res = await client.uploadRaw(file, `rate-${i}.txt`);
      results.push(res.status);

      if (res.status === 429) {
        const body = await res.json();
        expect(body.error).toHaveProperty("code");
        expect(body.error).toHaveProperty("message");
        break;
      }
    }

    expect(results).toContain(429);
  }, 120_000);

  it("returns 503 when concurrency limit is exceeded", async () => {
    const file = createTextFile(1024);

    // Fire 3 uploads simultaneously — limit is 2 concurrent per key
    const promises = [
      client.uploadRaw(file, "para-1.txt"),
      client.uploadRaw(file, "para-2.txt"),
      client.uploadRaw(file, "para-3.txt"),
    ];

    const responses = await Promise.all(promises);
    const statuses = responses.map((r) => r.status);

    // At least one should be 503 (concurrency limit) or 429 (rate limit)
    const hasLimitError = statuses.some((s) => s === 503 || s === 429);
    expect(hasLimitError).toBe(true);
  }, 60_000);
});
