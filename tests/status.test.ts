import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient, uploadTestFile, pollUntilStatus } from "../src/helpers.js";

describe("GET /api/v1/agent/upload/{id}/status", () => {
  let client: HavenTransferClient;
  let uploadId: string;

  beforeAll(async () => {
    client = getClient();
    uploadId = await uploadTestFile(client);
  });

  it("returns 200 with correct response shape after upload", async () => {
    const res = await client.getStatusRaw(uploadId);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.uploadId).toBe(uploadId);
    expect(["uploaded", "ready", "failed", "deleted"]).toContain(body.status);
    expect(typeof body.ready).toBe("boolean");
    expect(body).toHaveProperty("updatedAt");
  });

  it("transitions to 'ready' status after processing", async () => {
    const status = await pollUntilStatus(client, uploadId, ["ready"], {
      timeoutMs: 15_000,
      intervalMs: 1_000,
    });
    expect(status.status).toBe("ready");
    expect(status.ready).toBe(true);
  });

  it("returns 404 for a non-existent upload ID", async () => {
    const res = await client.getStatusRaw("up_000000000000000000");
    expect(res.status).toBe(404);

    const body = await res.json();
    expect(body.error).toHaveProperty("code");
  });

  it("returns 401 when queried without auth header", async () => {
    const res = await fetch(
      `https://haventransfer.com/api/v1/agent/upload/${uploadId}/status`
    );
    expect(res.status).toBe(401);
  });
});
