export type InteractionMode = "avatar" | "voice" | "chat";

export interface StoryRequest {
  topic: string;
  context?: string;
  mode?: InteractionMode;
}

export interface Story {
  id: string;
  title: string;
  content: string;
  excerpt?: string;
  hero_image_url?: string;
  diagram_svg_url?: string;
  diagram_json?: NanoBananaSchema;
  status: "pending" | "generating" | "complete" | "error";
  created_at: string;
  updated_at?: string;
  provider?: string;
  model?: string;
}

export interface StoryResponse {
  story: Story;
  message?: string;
}

export interface ShareData {
  story: Story;
  share_url: string;
  og_image_url?: string;
}

export interface NanoBananaNode {
  id: string;
  type: string;
  label: string;
  description?: string;
  color?: string;
  position?: { x: number; y: number };
}

export interface NanoBananaEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: string;
}

export interface NanoBananaSchema {
  nodes: NanoBananaNode[];
  edges: NanoBananaEdge[];
  metadata?: Record<string, unknown>;
}

export interface ProviderConfig {
  name: string;
  display_name: string;
  configured: boolean;
  is_default: boolean;
  api_key_masked?: string;
  additional_config?: Record<string, string>;
}

export interface ChatMessage {
  id: string;
  role: "user" | "sage";
  content: string;
  timestamp: Date;
  story_id?: string;
}

export interface AdminAuth {
  token: string;
  authenticated: boolean;
}
