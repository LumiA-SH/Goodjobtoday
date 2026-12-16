import { useEffect, useState } from "react";
import { client } from "../services";
export function useIdentity() {
  const [id, set] = useState<string | null | undefined>(client ? undefined : null);
  useEffect(() => {
    const listener = client?.auth.onAuthStateChange((_, session) => set(session?.user.id ?? null));
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  return id;
}
