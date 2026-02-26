import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import {
  getClient,
  createTextFile,
  createMinimalPng,
  createZeroFile,
} from "../src/helpers.js";

const API_URL = "https://haventransfer.com/api/v1/agent/upload";

describe("POST /api/v1/agent/upload", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  describe("happy path", () => {
    it("uploads a small text file and returns 201 with correct shape", async () => {
      const file = createTextFile(256);
      const res = await client.uploadRaw(file, "hello.txt");

      expect(res.status).toBe(201);

      const body = await res.json();
      expect(body).toHaveProperty("uploadId");
      expect(body).toHaveProperty("downloadUrl");
      expect(body).toHaveProperty("expiresAt");
      expect(typeof body.uploadId).toBe("string");
      expect(body.uploadId.length).toBeGreaterThan(0);
      expect(body.downloadUrl).toMatch(/^https?:\/\//);

      // expiresAt should be a valid ISO date roughly 24h from now
      const expiresAt = new Date(body.expiresAt);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it("uploads a PNG image file", async () => {
      const file = createMinimalPng();
      const res = await client.uploadRaw(file, "pixel.png");
      expect(res.status).toBe(201);

      const body = await res.json();
      expect(body).toHaveProperty("uploadId");
      expect(body).toHaveProperty("downloadUrl");
    });

    it("uploads a file just under the 10 MB limit", async () => {
      const file = createZeroFile(9.9 * 1024 * 1024);
      const res = await client.uploadRaw(file, "big.bin");
      expect(res.status).toBe(201);
    }, 60_000);
  });

  describe("authentication errors", () => {
    it("returns 401 when no API key is provided", async () => {
      const form = new FormData();
      form.append("file", new Blob(["test"]), "test.txt");

      const res = await fetch(API_URL, {
        method: "POST",
        body: form,
      });
      expect(res.status).toBe(401);

      const body = await res.json();
      expect(body.error).toHaveProperty("code");
      expect(body.error).toHaveProperty("message");
    });

    it("returns 401 when an invalid API key is provided", async () => {
      const file = createTextFile(64);
      const res = await client.uploadRaw(file, "test.txt", {
        apiKeyOverride: "invalid-key-value",
      });
      expect(res.status).toBe(401);

      const body = await res.json();
      expect(body.error).toHaveProperty("code");
    });
  });

  describe("validation errors", () => {
    it("returns 413 when file exceeds 10 MB", async () => {
      const file = createZeroFile(11 * 1024 * 1024);
      const res = await client.uploadRaw(file, "toobig.bin");
      expect(res.status).toBe(413);

      const body = await res.json();
      expect(body.error).toHaveProperty("code");
    }, 60_000);

    it("returns 415 for blocked .exe file", async () => {
      const file = createTextFile(64);
      const res = await client.uploadRaw(file, "malware.exe");
      expect(res.status).toBe(415);
    });

    it("returns 415 for blocked .bat file", async () => {
      const file = createTextFile(64);
      const res = await client.uploadRaw(file, "script.bat");
      expect(res.status).toBe(415);
    });

    it("returns 415 for blocked .msi file", async () => {
      const file = createTextFile(64);
      const res = await client.uploadRaw(file, "installer.msi");
      expect(res.status).toBe(415);
    });

    it("returns 400 when no file is attached", async () => {
      const form = new FormData();

      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "X-Agent-Key": process.env.HAVENTRANSFER_API_KEY! },
        body: form,
      });
      expect(res.status).toBe(400);
    });
  });
});
