"use client";
import { useEffect, useState } from "react";
import { btn, btnQuiet, Nav } from "@/components/ui/nav";
import { ProfileFields, toPayload, type ProfileDraft } from "@/components/ui/profile-fields";
import { useMe } from "@/hooks/use-me";
import { API_URL, createMcpToken, revokeToken, updateProfile } from "@/lib/api/client";

// shortcut: the server has no "list my tokens" route, so this browser remembers the ones it made; add GET /api/me/tokens if users need it elsewhere.
const TOKENS_KEY = "twiggy.mcpTokens";
type Saved = { id: string; created_at: string };

function Copyable({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{label}</span>
        <button
          type="button"
          className="text-sm font-medium text-leaf-700 hover:underline"
          onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-lg bg-neutral-100 p-3 text-sm">{text}</pre>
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
      <div className="flex flex-col gap-1">
        <Copyable label="MCP Inspector" text="npx @modelcontextprotocol/inspector" />
        <p className="text-sm text-neutral-600">
          Choose Streamable HTTP, enter {url} as the URL, and add the header Authorization with the value Bearer and your token.
        </p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const [me, setMe] = useMe();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [tokens, setTokens] = useState<Saved[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);

  useEffect(() => {
    if (me) setDraft(me.profile);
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
    <>
      <Nav me={me} />
      <main className="mx-auto grid max-w-5xl gap-10 px-4 py-8 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Profile</h1>
          {me && <p className="text-neutral-600">Signed in as {me.email}</p>}
          {draft && (
            <form onSubmit={save} className="flex flex-col gap-4">
              <ProfileFields value={draft} onChange={setDraft} />
              <div className="flex items-center gap-3">
                <button className={btn}>Save profile</button>
                <p aria-live="polite" className="text-sm text-leaf-700">
                  {saved}
                </p>
              </div>
            </form>
          )}
          {error && <p role="alert" className="text-chilli-700">{error}</p>}
        </section>
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Use Twiggy from Claude, Cursor or Inspector</h2>
          <p className="text-neutral-700">
            An MCP token lets an AI app search, fill your cart and order as you, with the same allergy and diet checks. It
            stays valid until you revoke it.
          </p>
          <button className={`${btn} self-start`} onClick={create}>
            Create MCP token
          </button>
          {fresh && (
            <div className="flex flex-col gap-4 rounded-xl border border-leaf-700/30 bg-leaf-50 p-4">
              <Copyable label="Your new token (shown only once)" text={fresh} />
              <Setup token={fresh} />
            </div>
          )}
          {tokens.length > 0 && (
            <div>
              <h3 className="font-semibold">Tokens made in this browser</h3>
              <ul className="mt-2 divide-y divide-neutral-200">
                {tokens.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm tabular-nums">
                      Created {new Date(t.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    <button className={btnQuiet} onClick={() => revoke(t.id)}>
                      Revoke token
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
