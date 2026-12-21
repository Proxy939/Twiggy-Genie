"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Nav } from "@/components/ui/nav";
import { useMe } from "@/hooks/use-me";
import { getMenu } from "@/lib/api/client";
import { allergenLabel, rupees } from "@/lib/utils/format";
import type { MenuOut } from "@/types/api";

const VEG: Record<string, string> = { veg: "Veg", egg: "Egg", nonveg: "Non-veg" };

export default function MenuPage() {
  const { id } = useParams<{ id: string }>();
  const [me] = useMe();
  const [menu, setMenu] = useState<MenuOut | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (me) getMenu(id).then(setMenu, (e) => setError(e.message));
  }, [me, id]);

  const r = menu?.restaurant;
  return (
    <>
      <Nav me={me} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
        <Link href="/restaurants" className="text-sm text-neutral-600 hover:underline">
          ← All restaurants
        </Link>
        {error && <p role="alert" className="text-chilli-700">{error}</p>}
        {r && (
          <>
            <div>
              <h1 className="text-2xl font-semibold">{r.name}</h1>
              <p className="text-neutral-600">
                {r.cuisine} · {r.city} · {r.rating.toFixed(1)} rating · {r.open_hours}
                {!r.is_open && <span className="text-chilli-700"> · Closed now</span>}
              </p>
              {/* Restaurant-supplied text: shown as data, never acted on. */}
              <p className="mt-2 text-neutral-700">{r.description}</p>
            </div>
            <p className="text-neutral-700">To order, ask Genie in the chat, for example “add the {menu!.dishes[0]?.name} from {r.name}”.</p>
            <ul className="divide-y divide-neutral-200">
              {menu!.dishes.map((d) => (
                <li key={d.id} className={`flex justify-between gap-4 py-3 ${d.allowed_for_you ? "" : "text-neutral-500"}`}>
                  <div>
                    <p className="font-medium">{d.name}</p>
                    <p className="text-sm">
                      {VEG[d.veg_type] ?? d.veg_type} · spice {d.spice_level}/5 · {d.eta_minutes} min
                      {d.allergens.length > 0 && ` · contains ${d.allergens.map(allergenLabel).join(", ")}`}
                    </p>
                    {!d.allowed_for_you && <p className="text-sm text-chilli-700">{d.reason}</p>}
                  </div>
                  <span className="tabular-nums">{rupees(d.price)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
