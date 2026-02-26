import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient } from "../src/helpers.js";
import { getSharedUpload } from "../src/fixtures.js";

describe("GET /api/v1/agent/upload/{id}/status", () => {
  let client: HavenTransferClient;
  let uploadId: string;

  beforeAll(async () => {
    client = getClient();
    const upload = await getSharedUpload(client);
    uploadId = upload.uploadId;
  });

  it("returns 200 with correct response shape", async () => {
    const res = await client.getStatusRaw(uploadId);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.uploadId).toBe(uploadId);
    expect(["uploaded", "ready", "failed", "deleted"]).toContain(body.status);
    expect(typeof body.ready).toBe("boolean");
    expect(body).toHaveProperty("updatedAt");
  });

  it("returns a valid status value", async () => {
    const status = await client.getStatus(uploadId);
    expect(["uploaded", "ready"]).toContain(status.status);
  });

  it("returns consistent uploadId across calls", async () => {
    const status1 = await client.getStatus(uploadId);
    const status2 = await client.getStatus(uploadId);
    expect(status1.uploadId).toBe(uploadId);
    expect(status2.uploadId).toBe(uploadId);
  });

  it("returns 404 for a non-existent upload ID", async () => {
    const res = await client.getStatusRaw("up_000000000000000000");
    expect(res.status).toBe(404);

    const body = await res.json();
    expect(body.error).toHaveProperty("code");
  });

  it("returns 401 when queried without auth header", async () => {
    const res = await fetch(
      `https://haventransferapp.vercel.app/api/v1/agent/upload/${uploadId}/status`
    );
    expect(res.status).toBe(401);
  });
});
