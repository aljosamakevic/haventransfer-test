/** POST /api/v1/agent/upload — 201 response */
export interface UploadResponse {
  uploadId: string;
  downloadUrl: string;
  expiresAt: string;
}

/** GET /api/v1/agent/upload/{id}/status — 200 response */
export interface StatusResponse {
  uploadId: string;
  status: "uploaded" | "ready" | "failed" | "deleted";
  ready: boolean;
  updatedAt: string;
}

/** POST /api/v1/agent/upload/{id}/download-url — 200 response */
export interface DownloadUrlResponse {
  uploadId: string;
  downloadUrl: string;
  expiresAt: string;
  ready: boolean;
}

/** Standard error envelope */
export interface ApiError {
  code: string;
  message: string;
  retryAfterSec?: number;
}
