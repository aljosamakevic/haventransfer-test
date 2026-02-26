import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient } from "../src/helpers.js";
import { getSharedUpload } from "../src/fixtures.js";

describe("POST /api/v1/agent/upload/{id}/download-url", () => {
  let client: HavenTransferClient;
  let uploadId: string;

  beforeAll(async () => {
    client = getClient();
    const upload = await getSharedUpload(client);
    uploadId = upload.uploadId;
  });

  it("returns a fresh download URL with correct shape", async () => {
    const res = await client.getDownloadUrlRaw(uploadId);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.uploadId).toBe(uploadId);
    expect(body.downloadUrl).toMatch(/^https?:\/\//);
    expect(typeof body.ready).toBe("boolean");
    expect(body).toHaveProperty("expiresAt");
  });

  it("returns a URL that loads a download page", async () => {
    const body = await client.getDownloadUrl(uploadId);
    const pageRes = await fetch(body.downloadUrl);
    expect(pageRes.ok).toBe(true);
    expect(pageRes.status).toBe(200);
  });

  it("generates valid URLs on subsequent calls", async () => {
    const url1 = (await client.getDownloadUrl(uploadId)).downloadUrl;
    const url2 = (await client.getDownloadUrl(uploadId)).downloadUrl;
    expect(url1).toMatch(/^https?:\/\//);
    expect(url2).toMatch(/^https?:\/\//);
  });

  it("returns 404 for a non-existent upload ID", async () => {
    const res = await client.getDownloadUrlRaw("up_000000000000000000");
    expect(res.status).toBe(404);
  });

  it("returns 400 without Content-Type application/json", async () => {
    const res = await fetch(
      `https://haventransferapp.vercel.app/api/v1/agent/upload/${uploadId}/download-url`,
      {
        method: "POST",
        headers: { "X-Agent-Key": process.env.HAVENTRANSFER_API_KEY! },
      }
    );
    expect(res.status).toBe(400);
  });

  it("returns 401 without auth header", async () => {
    const res = await fetch(
      `https://haventransferapp.vercel.app/api/v1/agent/upload/${uploadId}/download-url`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }
    );
    expect(res.status).toBe(401);
  });
});
