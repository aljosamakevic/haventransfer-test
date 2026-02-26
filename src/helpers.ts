import { HavenTransferClient } from "./client.js";
import type { StatusResponse } from "./types.js";

/** Create a text file Buffer of the specified size. */
export function createTextFile(sizeBytes: number): Buffer {
  const line = "The quick brown fox jumps over the lazy dog.\n";
  const repetitions = Math.ceil(sizeBytes / line.length);
  return Buffer.from(line.repeat(repetitions).slice(0, sizeBytes));
}

/** Create a minimal valid PNG (1x1 transparent pixel). */
export function createMinimalPng(): Buffer {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4" +
      "nGMAAQAABQABDQottQAAAABJRU5ErkJggg==",
    "base64"
  );
}

/** Create a zero-filled Buffer of exact byte size. */
export function createZeroFile(sizeBytes: number): Buffer {
  return Buffer.alloc(sizeBytes);
}

/** Generate a random idempotency key (alphanumeric). */
export function randomIdempotencyKey(length = 16): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
}

/**
 * Poll the status endpoint until the status matches one of the
 * expected values, or until the timeout is reached.
 */
export async function pollUntilStatus(
  client: HavenTransferClient,
  uploadId: string,
  expectedStatuses: StatusResponse["status"][],
  options?: { timeoutMs?: number; intervalMs?: number }
): Promise<StatusResponse> {
  const timeout = options?.timeoutMs ?? 15_000;
  const interval = options?.intervalMs ?? 1_000;
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const status = await client.getStatus(uploadId);
    if (expectedStatuses.includes(status.status)) {
      return status;
    }
    await sleep(interval);
  }

  throw new Error(
    `Timed out after ${timeout}ms waiting for status ` +
      `${expectedStatuses.join("|")} on upload ${uploadId}`
  );
}

/**
 * Upload a small test file and return its uploadId.
 * Retries automatically on 429 rate limit errors.
 */
export async function uploadTestFile(
  client: HavenTransferClient,
  filename = "test.txt"
): Promise<string> {
  const file = createTextFile(256);
  const maxRetries = 3;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await client.uploadRaw(file, filename);
    if (res.status === 201) {
      const body = await res.json();
      return body.uploadId;
    }
    if (res.status === 429 && attempt < maxRetries) {
      const body = await res.json();
      const waitSec = body.error?.retryAfterSec ?? 10;
      await sleep(waitSec * 1000);
      continue;
    }
    const body = await res.json();
    throw new Error(`Upload failed: ${res.status} ${JSON.stringify(body)}`);
  }

  throw new Error("Upload failed after max retries");
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Shared client instance for tests. */
let _sharedClient: HavenTransferClient | undefined;
export function getClient(): HavenTransferClient {
  if (!_sharedClient) {
    _sharedClient = new HavenTransferClient();
  }
  return _sharedClient;
}
