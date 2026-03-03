import type { UploadResponse, StatusResponse, DownloadUrlResponse, ApiError } from './types.js';

const BASE_URL = 'https://haventransferapp.vercel.app';

export class HavenTransferClient {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.HAVENTRANSFER_API_KEY ?? '';
    if (!this.apiKey) {
      throw new Error('API key required: set HAVENTRANSFER_API_KEY env var or pass to constructor');
    }
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    return {
      'X-Agent-Key': this.apiKey,
      ...extra,
    };
  }

  /**
   * Upload a file. Returns the raw Response so tests can inspect
   * status codes, headers, and parse the body themselves.
   */
  async uploadRaw(
    file: Buffer | Uint8Array,
    filename: string,
    options?: {
      idempotencyKey?: string;
      apiKeyOverride?: string;
    }
  ): Promise<Response> {
    const form = new FormData();
    const fileCopy = new Uint8Array(file); // copies bytes for both Buffer and Uint8Array
    const blob = new Blob([fileCopy]);
    form.append('file', blob, filename);

    const headers: Record<string, string> = {
      'X-Agent-Key': options?.apiKeyOverride ?? this.apiKey,
    };
    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    return fetch(`${BASE_URL}/api/v1/agent/upload`, {
      method: 'POST',
      headers,
      body: form,
    });
  }

  /**
   * Convenience: upload and parse the 201 response.
   * Throws on non-201 status.
   */
  async upload(
    file: Buffer | Uint8Array,
    filename: string,
    options?: { idempotencyKey?: string }
  ): Promise<UploadResponse> {
    const res = await this.uploadRaw(file, filename, options);
    if (res.status !== 201) {
      const body = (await res.json()) as { error: ApiError };
      throw new UploadError(res.status, body.error);
    }
    return res.json() as Promise<UploadResponse>;
  }

  /** Get upload status. Returns raw Response. */
  async getStatusRaw(uploadId: string): Promise<Response> {
    return fetch(`${BASE_URL}/api/v1/agent/upload/${uploadId}/status`, {
      headers: this.headers(),
    });
  }

  /** Convenience: get status and parse. */
  async getStatus(uploadId: string): Promise<StatusResponse> {
    const res = await this.getStatusRaw(uploadId);
    if (!res.ok) {
      const body = (await res.json()) as { error: ApiError };
      throw new UploadError(res.status, body.error);
    }
    return res.json() as Promise<StatusResponse>;
  }

  /** Get fresh download URL. Returns raw Response. */
  async getDownloadUrlRaw(uploadId: string): Promise<Response> {
    return fetch(`${BASE_URL}/api/v1/agent/upload/${uploadId}/download-url`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
    });
  }

  /** Convenience: get download URL and parse. */
  async getDownloadUrl(uploadId: string): Promise<DownloadUrlResponse> {
    const res = await this.getDownloadUrlRaw(uploadId);
    if (!res.ok) {
      const body = (await res.json()) as { error: ApiError };
      throw new UploadError(res.status, body.error);
    }
    return res.json() as Promise<DownloadUrlResponse>;
  }
}

export class UploadError extends Error {
  constructor(
    public status: number,
    public error: ApiError
  ) {
    super(`${status}: ${error.code} - ${error.message}`);
    this.name = 'UploadError';
  }
}
