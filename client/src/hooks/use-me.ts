"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, getMe, getToken, setToken } from "@/lib/api/client";
import type { Me } from "@/types/api";

/** The signed-in user. `null` means signed out; `required` sends signed-out visitors to /login. */
export function useMe(required = true) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    if (!getToken()) {
      setMe(null);
      return;
    }
    getMe()
      .then(setMe)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setToken(null);
        setMe(null);
      });
  }, []);
  useEffect(() => {
    if (required && me === null) router.replace("/login");
  }, [required, me, router]);
  return [me, setMe] as const;
}
