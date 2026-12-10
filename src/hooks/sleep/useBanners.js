"use client";
/** Banners every sleep screen shows (07 "Global"): history cleared, update, storage full. */
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { banners } from "../../sleep/view";
import { patchLaunch } from "./engineStore";

/** @param {{ engine: any, launch: any, st: any }} input */
export default function useBanners({ engine, launch, st }) {
  const router = useRouter();
  const list = banners({
    historyCleared: !!launch.historyCleared,
    updatePending: !!engine?.sw?.pending?.(),
    codes: st.warnings.map((w) => w.code),
  });
  const onAction = useCallback(
    async (banner) => {
      if (banner.action === "dismiss" && banner.id === "historyCleared") {
        await engine?.eviction.dismiss();
        patchLaunch({ historyCleared: false });
      } else if (banner.action === "settings") router.push("/sleep/settings");
      else if (banner.action === "reload") window.location.reload();
    },
    [engine, router],
  );
  return { banners: list, onAction };
}
