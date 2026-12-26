import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { client } from "../services";
export function useIdentity() {
  const [id, set] = useState<string | null | undefined>(client ? undefined : null);
  useEffect(() => {
    const listener = client?.auth.onAuthStateChange((_, session) => set(session?.user.id ?? null));
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  return id;
}

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [query]);
  return matches;
}

export function useLayout() {
  const wide = useMedia("(min-width: 760px)");
  const split = useMedia("(min-width: 1080px)");
  return { wide, split };
}

export function useListSelection(split: boolean, initial = "") {
  const [selected, setSelected] = useState(initial);
  const listY = useRef<number | null>(null);
  const showingDetail = !split && !!selected;

  useLayoutEffect(() => {
    if (split) return;
    if (showingDetail) window.scrollTo(0, 0);
    else if (listY.current !== null) {
      window.scrollTo(0, listY.current);
      listY.current = null;
    }
  }, [split, showingDetail]);

  function select(id: string) {
    if (id && !split && !selected) listY.current = window.scrollY;
    setSelected(id);
  }

  return [selected, select] as const;
}
