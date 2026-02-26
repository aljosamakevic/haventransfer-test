import { describe, it, expect, beforeAll } from "vitest";
import { HavenTransferClient } from "../src/client.js";
import {
  getClient,
  createTextFile,
  createMinimalPng,
  createZeroFile,
} from "../src/helpers.js";

const API_URL = "https://haventransferapp.vercel.app/api/v1/agent/upload";

describe("POST /api/v1/agent/upload", () => {
  let client: HavenTransferClient;

  beforeAll(() => {
    client = getClient();
  });

  describe("happy path", () => {
    it("uploads a text file and returns 201 with correct shape", async () => {
      const file = createTextFile(256);
      const res = await client.uploadRaw(file, "hello.txt");

      if (res.status === 429) {
        console.log("Skipping: upload quota exhausted");
        return;
      }

      expect(res.status).toBe(201);

      const body = await res.json();
      expect(body).toHaveProperty("uploadId");
      expect(body).toHaveProperty("downloadUrl");
      expect(body).toHaveProperty("expiresAt");
      expect(typeof body.uploadId).toBe("string");
      expect(body.uploadId.length).toBeGreaterThan(0);
      expect(body.downloadUrl).toMatch(/^https?:\/\//);

      const expiresAt = new Date(body.expiresAt);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it("uploads a PNG image file", async () => {
      const file = createMinimalPng();
      const res = await client.uploadRaw(file, "pixel.png");

      if (res.status === 429) {
        console.log("Skipping: upload quota exhausted");
        return;
      }

      expect(res.status).toBe(201);

      const body = await res.json();
      expect(body).toHaveProperty("uploadId");
      expect(body).toHaveProperty("downloadUrl");
    });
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
    it("returns 413 when file exceeds the size limit", async () => {
      const file = createZeroFile(5 * 1024 * 1024);
      const res = await client.uploadRaw(file, "toobig.bin");
      expect(res.status).toBe(413);
    }, 60_000);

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
