/**
 * API service for Window Visualizer backend communication.
 * Handles file upload and text parsing via the backend server.
 */

export interface ParseResult {
  success: boolean;
  snapshot: any;
  timeline: any[];
  warnings: string[];
  errors: string[];
}

/**
 * Upload a dumpstate file to the backend for parsing.
 * Uses multipart form data upload.
 */
export async function uploadDumpstate(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ParseResult> {
  const formData = new FormData();
  formData.append('file', file);

  return new Promise<ParseResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/window-visualizer/upload-dumpstate');

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.success) {
          resolve(data as ParseResult);
        } else {
          reject(new Error(data.error || data.details || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Invalid response from server (${xhr.status})`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during upload'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload was aborted'));
    });

    xhr.send(formData);
  });
}

/**
 * Send dumpstate text to the backend for parsing.
 * For small text inputs (paste).
 */
export async function parseDumpstateText(text: string): Promise<ParseResult> {
  const response = await fetch('/api/window-visualizer/parse-dumpstate', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: text,
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error || data.details || `Parse failed (${response.status})`);
  }

  return data as ParseResult;
}
