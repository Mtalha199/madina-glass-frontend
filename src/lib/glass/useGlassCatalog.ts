"use client";
import { useEffect, useMemo, useState } from "react";
import { glassRatesApi, GlassRate } from "@/lib/api/glassRates";
import { buildCatalog } from "./lines";

/** The glass rate list for a bill form. Without it the form still works with the built-in glasses. */
export function useGlassCatalog(active = true) {
  const [rates, setRates] = useState<GlassRate[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    glassRatesApi
      .list()
      .then((list) => { if (!cancelled) setRates(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setRates([]); })
      .finally(() => { if (!cancelled) setLoaded(true); });
    return () => { cancelled = true; };
  }, [active]);

  const catalog = useMemo(() => buildCatalog(rates), [rates]);
  return { catalog, rates, loaded };
}
