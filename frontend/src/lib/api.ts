import type {
  Story,
  StoryRequest,
  StoryResponse,
  ShareData,
  ProviderConfig,
} from "./types";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  const token =
    typeof window !== "undefined" ? localStorage.getItem("sage_admin_token") : null;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${body || res.statusText}`);
  }

  return res.json();
}

export async function createStory(req: StoryRequest): Promise<StoryResponse> {
  return request<StoryResponse>("/stories", {
    method: "POST",
    body: JSON.stringify(req),
  });
}

export async function getStory(id: string): Promise<StoryResponse> {
  return request<StoryResponse>(`/stories/${id}`);
}

export async function getStories(): Promise<Story[]> {
  return request<Story[]>("/stories");
}

export async function getShareData(id: string): Promise<ShareData> {
  return request<ShareData>(`/share/${id}`);
}

export async function adminLogin(
  secretKey: string
): Promise<{ token: string }> {
  const result = await request<{ token: string }>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ secret_key: secretKey }),
  });
  if (typeof window !== "undefined") {
    localStorage.setItem("sage_admin_token", result.token);
  }
  return result;
}

export function adminLogout(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("sage_admin_token");
  }
}

export async function getProviders(): Promise<ProviderConfig[]> {
  return request<ProviderConfig[]>("/admin/providers");
}

export async function updateProvider(
  name: string,
  config: { api_key?: string; is_default?: boolean; additional_config?: Record<string, string> }
): Promise<ProviderConfig> {
  return request<ProviderConfig>(`/admin/providers/${name}`, {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem("sage_admin_token");
}
