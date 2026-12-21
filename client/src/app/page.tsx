import { ServerStatus } from "@/components/ui/server-status";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-semibold">Twiggy Genie</h1>
      <p className="text-neutral-600">Chat-based food ordering is coming soon.</p>
      <ServerStatus />
    </main>
  );
}
