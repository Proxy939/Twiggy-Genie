// Short names for the generated server types (src/types/api.gen.ts, `npm run gen:api`).
import type { components } from "./api.gen";

type S = components["schemas"];

export interface HealthResponse {
  status: "ok";
}
export type Me = S["MeOut"];
export type Profile = S["ProfileOut"];
export type ProfileUpdate = S["ProfileUpdate"];
export type SignupIn = S["SignupIn"];
export type LoginIn = S["LoginIn"];
export type Session = S["SessionOut"];
export type McpToken = S["McpTokenOut"];
export type Cart = S["CartOut"];
export type Preview = S["PreviewOut"];
export type Order = S["OrderOut"];
export type SearchOut = S["SearchOut"];
export type SearchResult = S["SearchResult"];
export type Recommendation = S["Recommendation"];
export type MenuOut = S["MenuOut"];
export type MenuDish = S["MenuDish"];
export type Transcript = S["TranscriptOut"];
export type TtsIn = S["TtsIn"];
export type ChatSummary = S["ChatOut"];
export type GroupCart = S["GroupCartOut"];
export type GroupItem = S["GroupItemOut"];
export type ShareLink = S["ShareOut"];
export type Joined = S["JoinOut"];
export type Receipt = S["Receipt"];
export type GroupChat = S["GroupChatOut"];
export type GroupMessage = S["GroupMessageOut"];
