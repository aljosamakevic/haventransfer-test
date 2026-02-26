import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import { getClient, createTextFile } from "../src/helpers.js";

describe("Full file lifecycle", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  it("upload → check status → get download URL → verify page loads", async () => {
    const file = createTextFile(128);
    const res = await client.uploadRaw(file, "lifecycle.txt");

    if (res.status === 429) {
      console.log("Skipping: upload quota exhausted");
      return;
    }

    expect(res.status).toBe(201);
    const uploadResult = await res.json();

    expect(uploadResult.uploadId).toBeDefined();
    expect(uploadResult.uploadId).toMatch(/^up_/);
    expect(uploadResult.downloadUrl).toMatch(/^https?:\/\//);
    expect(uploadResult.expiresAt).toBeDefined();

    // Check status
    const status = await client.getStatus(uploadResult.uploadId);
    expect(status.uploadId).toBe(uploadResult.uploadId);
    expect(["uploaded", "ready"]).toContain(status.status);

    // Get fresh download URL
    const dlResult = await client.getDownloadUrl(uploadResult.uploadId);
    expect(dlResult.uploadId).toBe(uploadResult.uploadId);
    expect(dlResult.downloadUrl).toMatch(/^https?:\/\//);

    // Verify the download page loads
    const pageRes = await fetch(dlResult.downloadUrl);
    expect(pageRes.ok).toBe(true);

    // Verify initial upload URL also works
    const initialPageRes = await fetch(uploadResult.downloadUrl);
    expect(initialPageRes.ok).toBe(true);
  });
});
