import type {
  Cart,
  ChatSummary,
  HealthResponse,
  LoginIn,
  McpToken,
  Me,
  MenuOut,
  Order,
  Preview,
  ProfileUpdate,
  SearchOut,
  Session,
  SignupIn,
  Transcript,
  TtsIn,
  GroupCart,
  GroupChat,
  Joined,
  ShareLink,
} from "@/types/api";

// The only place the server URL and the bearer token are read. Everything else goes through here.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

const TOKEN_KEY = "twiggy.token";
export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);
export const authHeaders = (): Record<string, string> => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Fetch with the bearer token; throws ApiError with the server's `{error: {code, message}}`. */
export async function apiRaw(path: string, init?: RequestInit): Promise<Response> {
  const json = typeof init?.body === "string";
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...(json ? { "Content-Type": "application/json" } : {}), ...authHeaders(), ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const err = body?.error;
    throw new ApiError(res.status, err?.message ?? `${res.status} ${res.statusText}`, err?.code);
  }
  return res;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiRaw(path, init);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const post = (body?: unknown): RequestInit => ({ method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const getHealth = () => apiFetch<HealthResponse>("/api/health");
export const signup = (body: SignupIn) => apiFetch<Session>("/api/auth/signup", post(body));
export const login = (body: LoginIn) => apiFetch<Session>("/api/auth/login", post(body));
export const logout = () => apiFetch<void>("/api/auth/logout", post());
export const getMe = () => apiFetch<Me>("/api/me");
export const updateProfile = (body: ProfileUpdate) =>
  apiFetch<Me>("/api/me/profile", { method: "PUT", body: JSON.stringify(body) });
export const createMcpToken = () => apiFetch<McpToken>("/api/me/tokens", post());
export const revokeToken = (id: string) => apiFetch<void>(`/api/me/tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
export const getCart = () => apiFetch<Cart>("/api/cart");
export const addToCart = (dish_id: string, quantity = 1, replace_cart = false) =>
  apiFetch<Cart>("/api/cart/items", post({ dish_id, quantity, replace_cart }));
export const updateCartQty = (dish_id: string, quantity: number) =>
  apiFetch<Cart>(`/api/cart/items/${encodeURIComponent(dish_id)}`, { method: "PATCH", body: JSON.stringify({ quantity }) });
export const removeCartItem = (dish_id: string) =>
  apiFetch<Cart>(`/api/cart/items/${encodeURIComponent(dish_id)}`, { method: "DELETE" });
export const clearCart = () => apiFetch<Cart>("/api/cart", { method: "DELETE" });
// Group orders: the owner shares their cart; members add through /api/group/<cart_id>.
export const shareCart = () => apiFetch<ShareLink>("/api/cart/share", post());
export const stopSharing = () => apiFetch<void>("/api/cart/share", { method: "DELETE" });
export const getMyGroup = () => apiFetch<GroupCart>("/api/cart/group");
export const joinGroup = (token: string) => apiFetch<Joined>("/api/group/join", post({ token }));
const groupPath = (id: string) => `/api/group/${encodeURIComponent(id)}`;
export const getGroup = (id: string) => apiFetch<GroupCart>(groupPath(id));
export const addGroupItem = (id: string, dish_id: string, quantity = 1) =>
  apiFetch<GroupCart>(`${groupPath(id)}/items`, post({ dish_id, quantity }));
export const updateGroupItem = (id: string, dish_id: string, quantity: number) =>
  apiFetch<GroupCart>(`${groupPath(id)}/items/${encodeURIComponent(dish_id)}`, { method: "PATCH", body: JSON.stringify({ quantity }) });
export const removeGroupItem = (id: string, dish_id: string) =>
  apiFetch<GroupCart>(`${groupPath(id)}/items/${encodeURIComponent(dish_id)}`, { method: "DELETE" });
export const getGroupMessages = (id: string) => apiFetch<GroupChat>(`${groupPath(id)}/messages`);
export const postGroupMessage = (id: string, body: string) => apiFetch<GroupChat>(`${groupPath(id)}/messages`, post({ body }));
export const previewOrder = () => apiFetch<Preview>("/api/orders/preview", post());
export const placeOrder = (
  confirmation_id: string,
  confirm_high_value = false,
  confirm_over_budget = false,
) => apiFetch<Order>("/api/orders", post({ confirmation_id, confirm_high_value, confirm_over_budget }));
export const getOrder = (id: string) => apiFetch<Order>(`/api/orders/${encodeURIComponent(id)}`);
export const listOrders = () => apiFetch<Order[]>("/api/orders");
export const cancelOrder = (id: string) => apiFetch<Order>(`/api/orders/${encodeURIComponent(id)}/cancel`, post());
export const searchRestaurants = (params: Record<string, string>) =>
  apiFetch<SearchOut>(`/api/restaurants?${new URLSearchParams(params)}`);
export const getMenu = (id: string) => apiFetch<MenuOut>(`/api/restaurants/${encodeURIComponent(id)}/menu`);

export const listChats = (limit = 20) => apiFetch<ChatSummary[]>(`/api/chats?limit=${limit}`);
/** AI SDK UI messages; the caller types them (stores/genie owns the message type). */
export const getChatMessages = <T>(id: string) => apiFetch<T[]>(`/api/chats/${encodeURIComponent(id)}/messages`);

export function transcribe(audio: Blob) {
  const form = new FormData();
  form.append("file", audio, "voice.webm");
  return apiFetch<Transcript>("/api/voice/transcribe", { method: "POST", body: form });
}
export const tts = (body: TtsIn) => apiRaw("/api/tts", post(body)).then((r) => r.blob());

/** Reads an SSE endpoint with the bearer header (EventSource can't send one). Returns a stop function. */
export function subscribe(path: string, onEvent: (event: string, data: string) => void): () => void {
  const ctrl = new AbortController();
  (async () => {
    const res = await apiRaw(path, { signal: ctrl.signal, headers: { Accept: "text/event-stream" } });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      buf += value.replace(/\r\n/g, "\n");
      let end;
      while ((end = buf.indexOf("\n\n")) >= 0) {
        const block = buf.slice(0, end);
        buf = buf.slice(end + 2);
        let event = "message";
        const data: string[] = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
        }
        if (data.length) onEvent(event, data.join("\n"));
      }
    }
  })().catch(() => {}); // shortcut: no reconnect after a dropped stream; the page shows the last status
  return () => ctrl.abort();
}
