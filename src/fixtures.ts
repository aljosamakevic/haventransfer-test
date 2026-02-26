import { HavenTransferClient } from "./client.js";
import type { UploadResponse } from "./types.js";
import { createTextFile, sleep } from "./helpers.js";
import { writeFileSync, readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const FIXTURE_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  ".last-upload.json"
);

/**
 * Shared upload fixture to minimize API quota usage.
 * Creates a single upload and caches it for reuse across test files.
 * Falls back to the last known upload ID when quota is exhausted.
 */
let _cachedUpload: UploadResponse | undefined;
let _uploadPromise: Promise<UploadResponse> | undefined;

export async function getSharedUpload(
  client: HavenTransferClient
): Promise<UploadResponse> {
  if (_cachedUpload) return _cachedUpload;

  if (!_uploadPromise) {
    _uploadPromise = createSharedUpload(client);
  }

  _cachedUpload = await _uploadPromise;
  return _cachedUpload;
}

async function createSharedUpload(
  client: HavenTransferClient
): Promise<UploadResponse> {
  const file = createTextFile(256);

  // Try to create a new upload
  const res = await client.uploadRaw(file, "shared-fixture.txt");
  if (res.status === 201) {
    const upload = (await res.json()) as UploadResponse;
    // Save for future use when quota is exhausted
    saveLastUpload(upload);
    return upload;
  }

  // Quota exhausted — try to use the last known upload
  if (res.status === 429) {
    const lastUpload = loadLastUpload();
    if (lastUpload) {
      // Verify it's still accessible
      const statusRes = await client.getStatusRaw(lastUpload.uploadId);
      if (statusRes.ok) {
        return lastUpload;
      }
    }
  }

  const body = await res.text();
  throw new Error(
    `Shared upload failed (${res.status}): ${body}. ` +
      "If quota is exhausted, run tests again after quota resets."
  );
}

function saveLastUpload(upload: UploadResponse): void {
  try {
    writeFileSync(FIXTURE_FILE, JSON.stringify(upload, null, 2));
  } catch {
    // Ignore write errors
  }
}

function loadLastUpload(): UploadResponse | undefined {
  try {
    if (existsSync(FIXTURE_FILE)) {
      return JSON.parse(readFileSync(FIXTURE_FILE, "utf-8"));
    }
  } catch {
    // Ignore read errors
  }
  return undefined;
}
