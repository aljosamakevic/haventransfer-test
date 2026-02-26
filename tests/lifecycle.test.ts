import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import {
  getClient,
  createMinimalPng,
  pollUntilStatus,
} from "../src/helpers.js";

describe("Full file lifecycle", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  it("text file: upload → poll ready → get download URL → verify content", async () => {
    const content = "Hello, HavenTransfer! This is a lifecycle test.";
    const file = Buffer.from(content);

    // 1. Upload
    const uploadResult = await client.upload(file, "lifecycle.txt");
    expect(uploadResult.uploadId).toBeDefined();
    expect(uploadResult.downloadUrl).toMatch(/^https?:\/\//);

    // 2. Poll until ready
    const status = await pollUntilStatus(
      client,
      uploadResult.uploadId,
      ["ready"]
    );
    expect(status.ready).toBe(true);

    // 3. Get fresh download URL
    const dlResult = await client.getDownloadUrl(uploadResult.uploadId);
    expect(dlResult.ready).toBe(true);
    expect(dlResult.downloadUrl).toMatch(/^https?:\/\//);

    // 4. Download and verify content matches exactly
    const downloadRes = await fetch(dlResult.downloadUrl);
    expect(downloadRes.ok).toBe(true);
    const downloadedContent = await downloadRes.text();
    expect(downloadedContent).toBe(content);
  });

  it("binary PNG: upload → poll ready → download → verify bytes", async () => {
    const originalPng = createMinimalPng();

    // Upload
    const uploadResult = await client.upload(originalPng, "lifecycle.png");

    // Poll until ready
    await pollUntilStatus(client, uploadResult.uploadId, ["ready"]);

    // Download
    const dlResult = await client.getDownloadUrl(uploadResult.uploadId);
    const downloadRes = await fetch(dlResult.downloadUrl);
    const downloadedBytes = Buffer.from(await downloadRes.arrayBuffer());

    // Verify PNG magic bytes
    expect(downloadedBytes[0]).toBe(0x89);
    expect(downloadedBytes[1]).toBe(0x50); // P
    expect(downloadedBytes[2]).toBe(0x4e); // N
    expect(downloadedBytes[3]).toBe(0x47); // G

    // Verify exact byte-for-byte match
    expect(downloadedBytes.equals(originalPng)).toBe(true);
  });

  it("initial download URL from upload response works", async () => {
    const content = "Direct download test";
    const file = Buffer.from(content);

    const uploadResult = await client.upload(file, "direct.txt");

    // Wait for ready
    await pollUntilStatus(client, uploadResult.uploadId, ["ready"]);

    // Use URL returned directly from the upload response
    const downloadRes = await fetch(uploadResult.downloadUrl);
    expect(downloadRes.ok).toBe(true);

    const downloadedContent = await downloadRes.text();
    expect(downloadedContent).toBe(content);
  });
});
