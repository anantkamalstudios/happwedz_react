import { useEffect } from "react";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A dropped connection or a busy server is worth another try; a refusal is not. */
export const worthRetrying = (error) => {
  const status = error?.response?.status ?? error?.status;
  return !status || status === 408 || status === 429 || status >= 500;
};

/** Run `load`, trying again after a short wait when it fails for a passing reason. */
export async function retryLoad(load, { waits = [800, 2500], wait = pause } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      if (attempt >= waits.length || !worthRetrying(error)) throw error;
      await wait(waits[attempt]);
    }
  }
}

/** While `failed`, load again when the vendor comes back to the tab or the internet returns. */
export function useReloadOnReturn(failed, reload) {
  useEffect(() => {
    if (!failed) return undefined;
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    return () => {
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
    };
  }, [failed, reload]);
}
