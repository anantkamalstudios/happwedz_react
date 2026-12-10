import React, { useEffect, useState } from "react";
import hygieneApi from "../hygieneApi";

/** An image served by HygieneTrack (needs the login header, so fetched as a blob). */
export default function HygieneImage({ src, alt = "", className, style }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!src) return undefined;
    let made = null;
    let cancelled = false;
    hygieneApi
      .blobUrl(src)
      .then((u) => {
        made = u;
        if (!cancelled) setUrl(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [src]);
  if (!url) return <span className={`hy-img-placeholder ${className || ""}`} style={style} />;
  return <img src={url} alt={alt} className={className} style={style} />;
}
