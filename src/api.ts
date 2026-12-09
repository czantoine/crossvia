export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export function spaceApiUrl(url: string, spaceId: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}space=${encodeURIComponent(spaceId)}`;
}

export function spaceApiRequest<T>(url: string, spaceId: string, options?: RequestInit) {
  return apiRequest<T>(spaceApiUrl(url, spaceId), options);
}
