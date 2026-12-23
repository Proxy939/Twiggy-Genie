"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { InlineAlert } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { btn, btnDark, btnQuiet, card } from "@/components/ui/styles";
import { ProfileFields, toPayload, type ProfileDraft } from "@/components/ui/profile-fields";
import { useMe } from "@/hooks/use-me";
import { API_URL, createMcpToken, listOrders, revokeToken, updateProfile } from "@/lib/api/client";
import { rupees, statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

// shortcut: the server has no "list my tokens" route, so this browser remembers the ones it made; add GET /api/me/tokens if users need it elsewhere.
const TOKENS_KEY = "twiggy.mcpTokens";
type Saved = { id: string; created_at: string };

function Copyable({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-meta font-semibold text-ink-900">{label}</span>
        <button
          type="button"
          className="min-h-9 rounded-full border border-line-200 bg-white px-3 text-meta font-semibold text-ink-900 hover:bg-surface-100"
          onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-thumb border border-line-200 bg-white p-3 text-meta text-ink-700">{text}</pre>
    </div>
  );
}

function Setup({ token }: { token: string }) {
  const url = `${API_URL}/mcp`;
  const auth = `Authorization: Bearer ${token}`;
  return (
    <div className="flex flex-col gap-4">
      <Copyable label="Claude Code (terminal)" text={`claude mcp add --transport http twiggy ${url} --header "${auth}"`} />
      <Copyable
        label="Claude Desktop (claude_desktop_config.json)"
        text={JSON.stringify({ mcpServers: { twiggy: { command: "npx", args: ["-y", "mcp-remote", url, "--header", auth] } } }, null, 2)}
      />
      <Copyable
        label="Cursor (.cursor/mcp.json)"
        text={JSON.stringify({ mcpServers: { twiggy: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2)}
      />
      <div className="flex flex-col gap-1.5">
        <Copyable label="MCP Inspector" text="npx @modelcontextprotocol/inspector" />
        <p className="text-meta text-ink-600">
          Choose Streamable HTTP, enter {url} as the URL, and add the header Authorization with the value Bearer and your token.
        </p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const [me, setMe] = useMe();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [tokens, setTokens] = useState<Saved[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    setDraft(me.profile);
    listOrders().then(setOrders).catch(() => {});
  }, [me]);

  useEffect(() => setTokens(JSON.parse(localStorage.getItem(TOKENS_KEY) ?? "[]")), []);
  const keep = (list: Saved[]) => {
    setTokens(list);
    localStorage.setItem(TOKENS_KEY, JSON.stringify(list));
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaved("");
    setError("");
    try {
      setMe(await updateProfile(toPayload(draft!)));
      setSaved("Saved. Genie uses the new details from your next message.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Try again.");
    }
  }

  async function create() {
    setError("");
    try {
      const t = await createMcpToken();
      setFresh(t.token);
      keep([{ id: t.id, created_at: t.created_at }, ...tokens]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create a token. Try again.");
    }
  }

  async function revoke(id: string) {
    try {
      await revokeToken(id);
    } catch (err) {
      // 404: already gone on the server, so forget it here too.
      if (!(err instanceof Error && "status" in err && err.status === 404)) {
        setError(err instanceof Error ? err.message : "Couldn't revoke the token.");
        return;
      }
    }
    keep(tokens.filter((t) => t.id !== id));
    setFresh(null);
  }

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container grid items-start gap-6 pt-6 pb-section lg:grid-cols-12 lg:gap-8">
        <GenerateReveal duration={1250} className="lg:col-span-7">
          <section className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
          <div>
            <h1 className="text-title font-bold text-ink-900">Profile</h1>
            {me && <p className="mt-1 text-body text-ink-600">Signed in as {me.email}</p>}
          </div>

          {draft && (
            <form onSubmit={save} className="flex flex-col gap-4">
              <ProfileFields value={draft} onChange={setDraft} />
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="submit" className={btn}>
                  Save profile
                </button>
                <p aria-live="polite" className="text-meta font-medium text-leaf-700">
                  {saved}
                </p>
              </div>
            </form>
          )}

          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          </section>
        </GenerateReveal>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <section id="orders" className={`${card} flex scroll-mt-[calc(var(--spacing-header)+1rem)] flex-col gap-3 p-5 sm:p-6`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-subhead font-bold text-ink-900">Recent orders</h2>
              {orders.length > 0 && <span className="text-meta font-medium tabular-nums text-ink-600">{orders.length} total</span>}
            </div>
            {orders.length === 0 ? (
              <p className="text-meta text-ink-600">
                No orders yet.{" "}
                <Link href="/restaurants" className="font-semibold text-brand-600 hover:underline">
                  Browse restaurants
                </Link>{" "}
                or{" "}
                <Link href="/genie" className="font-semibold text-brand-600 hover:underline">
                  order with Genie
                </Link>
                .
              </p>
            ) : (
              <ul className="divide-y divide-line-200">
                {orders.slice(0, 5).map((o) => (
                  <li key={o.id} className="py-3 first:pt-1 last:pb-0">
                    <Link href={`/orders/${o.id}`} className="group flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-body font-semibold text-ink-900 group-hover:text-brand-600">{o.restaurant.name}</p>
                        <p className="text-meta text-ink-600 tabular-nums">
                          {statusLabel(o.status)} ·{" "}
                          {new Date(o.placed_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface-100 px-3 py-1 text-meta font-bold tabular-nums text-ink-900 group-hover:bg-ink-900 group-hover:text-white">
                        {rupees(o.total_inr)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="mcp" className={`${card} flex scroll-mt-[calc(var(--spacing-header)+1rem)] flex-col gap-4 p-5 sm:p-6`}>
            <div>
              <h2 className="text-subhead font-bold text-ink-900">Use Twiggy from Claude, Cursor or Inspector</h2>
              <p className="mt-1 text-meta text-ink-600">
                An MCP token lets an AI app search, fill your cart and order as you, with the same allergy and diet checks. It stays
                valid until you revoke it.
              </p>
            </div>
            <button type="button" className={`${btnDark} self-start`} onClick={create}>
              Create MCP token
            </button>
            {fresh && (
              <div className="flex flex-col gap-4 rounded-card border border-line-200 bg-surface-50 p-4">
                <Copyable label="Your new token (shown only once)" text={fresh} />
                <Setup token={fresh} />
              </div>
            )}
            {tokens.length > 0 && (
              <div className="border-t border-line-200 pt-3">
                <h3 className="text-meta font-semibold text-ink-900">Tokens made in this browser</h3>
                <ul className="mt-2 divide-y divide-line-200">
                  {tokens.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-meta tabular-nums text-ink-600">
                        Created {new Date(t.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                      <button type="button" className={`${btnQuiet} min-h-9 px-3.5 text-meta`} onClick={() => revoke(t.id)}>
                        Revoke token
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
