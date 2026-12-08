// The page a wedding guest lands on after scanning the QR code printed on the
// invitation. /album/:token - the URL the backend's albumUrlFor builds.
//
// Mobile first, and not as a style preference: essentially everyone who opens
// this is standing at a reception holding a phone, on wi-fi shared with two
// hundred other people. So: one column, large touch targets, a real progress
// number rather than a spinner, and every refusal the server can give said in
// a sentence that tells the guest what to do about it.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  FiCamera,
  FiCheckCircle,
  FiDownload,
  FiHeart,
  FiImage,
  FiLock,
  FiUploadCloud,
  FiX,
} from "react-icons/fi";
import { weddingAlbumApi } from "../../../services/api/weddingAlbumApi";
import NoIndex from "../../common/NoIndex";

const MB = 1024 * 1024;

/** The headline for each way a link can refuse to open. */
const REFUSAL_TITLES = {
  not_found: "This album link is not valid",
  revoked: "This link has been turned off",
  expired: "This link has expired",
  closed: "The album is closed",
};

const coupleNames = (album) => {
  const names = [album?.brideName, album?.groomName].filter(Boolean);
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return names[0] || album?.title || "the happy couple";
};

const prettyDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const GuestAlbumUpload = () => {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [album, setAlbum] = useState(null);
  const [refusal, setRefusal] = useState(null);

  const [picked, setPicked] = useState([]);
  const [uploaderName, setUploaderName] = useState("");
  const [progress, setProgress] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");

  const [photos, setPhotos] = useState([]);
  const [galleryHidden, setGalleryHidden] = useState(false);
  const [allowDownload, setAllowDownload] = useState(false);

  // Photographer mode: the same QR, unlocked with the couple's code.
  const [showUnlock, setShowUnlock] = useState(false);
  const [code, setCode] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [photographer, setPhotographer] = useState(null);

  const fileInputRef = useRef(null);
  // Object URLs have to be revoked by hand or every batch leaks a few MB of a
  // phone's memory, which on a mid-range Android is the difference between the
  // page working and the browser killing the tab.
  const previewUrls = useRef([]);

  const limits = useMemo(
    () =>
      photographer?.limits || album?.limits || { maxFilesPerBatch: 10, maxFileSizeMb: 15 },
    [photographer, album]
  );

  const loadPhotos = useCallback(async () => {
    try {
      const data = await weddingAlbumApi.getAlbumPhotos(token);
      setPhotos(data.photos || []);
      setGalleryHidden(Boolean(data.hidden));
      setAllowDownload(Boolean(data.allowDownload));
    } catch {
      // A gallery that will not load is not a reason to stop someone
      // uploading, which is what they scanned the code for.
      setPhotos([]);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await weddingAlbumApi.resolveAlbumLink(token);
        if (cancelled) return;
        setAlbum(data.album);
        await loadPhotos();
      } catch (err) {
        if (cancelled) return;
        setRefusal({
          reason: err.reason || "not_found",
          message: err.message,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, loadPhotos]);

  /**
   * At a reception several people are adding photos at once, so the gallery
   * fills itself rather than making a guest reload the page they scanned
   * their way onto. Skipped while the tab is hidden, and while the refusal
   * screen is up - there is nothing to poll for a link that was turned off.
   *
   * loadPhotos already swallows its own failures, so a dropped request on a
   * venue wi-fi changes nothing on screen.
   */
  useEffect(() => {
    if (refusal) return undefined;
    const id = setInterval(() => {
      if (!document.hidden) loadPhotos();
    }, 15000);
    return () => clearInterval(id);
  }, [refusal, loadPhotos]);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  const clearPicked = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
    setPicked([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /**
   * Everything the server would refuse, refused here first. A guest on a slow
   * connection should not wait three minutes to be told the eleventh photo
   * was one too many.
   */
  const handlePick = (event) => {
    const chosen = Array.from(event.target.files || []);
    if (!chosen.length) return;
    setError("");
    setNotice(null);

    const tooBig = chosen.filter((f) => f.size > limits.maxFileSizeMb * MB);
    const fits = chosen.filter((f) => f.size <= limits.maxFileSizeMb * MB);

    const messages = [];
    if (tooBig.length) {
      messages.push(
        `${tooBig.length} photo${tooBig.length === 1 ? " was" : "s were"} larger than ${limits.maxFileSizeMb} MB and ${tooBig.length === 1 ? "was" : "were"} left out.`
      );
    }
    let keep = fits;
    if (keep.length > limits.maxFilesPerBatch) {
      keep = keep.slice(0, limits.maxFilesPerBatch);
      messages.push(
        `You can send ${limits.maxFilesPerBatch} photos at a time - the first ${limits.maxFilesPerBatch} are ready, send the rest straight after.`
      );
    }
    if (messages.length) setError(messages.join(" "));

    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = keep.map((f) => URL.createObjectURL(f));
    setPicked(keep);
  };

  const removePicked = (index) => {
    URL.revokeObjectURL(previewUrls.current[index]);
    previewUrls.current = previewUrls.current.filter((_, i) => i !== index);
    setPicked((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (!picked.length || progress !== null) return;
    setError("");
    setNotice(null);
    setProgress(0);
    try {
      const data = await weddingAlbumApi.uploadAlbumPhotos(token, {
        files: picked,
        uploaderName: uploaderName.trim() || undefined,
        photographerToken: photographer?.photographerToken,
        onProgress: setProgress,
      });
      setProgress(100);
      setNotice({
        kind: data.skipped > 0 ? "partial" : "success",
        message: data.message,
        needsApproval: data.needsApproval,
      });
      clearPicked();
      // The room left is taken from the upload's own answer rather than by
      // re-opening the link, which would count another scan against a guest
      // who only pressed send.
      if (data.space) {
        setAlbum((prev) =>
          prev
            ? { ...prev, remainingMb: data.space.remainingMb, spaceFull: data.space.remainingMb <= 0 }
            : prev
        );
      }
      // Nothing to show in the gallery yet if the couple is moderating.
      if (!data.needsApproval) await loadPhotos();
    } catch (err) {
      setError(err.message);
      // A full album is not a transient failure: say so on the page itself,
      // not only in the line above the button.
      if (err.reason === "space_full" || err.reason === "batch_too_large") {
        setAlbum((prev) => (prev ? { ...prev, spaceFull: err.reason === "space_full" } : prev));
      }
    } finally {
      setProgress(null);
    }
  };

  const handleUnlock = async (event) => {
    event.preventDefault();
    if (!code.trim() || unlocking) return;
    setUnlocking(true);
    setError("");
    try {
      const data = await weddingAlbumApi.unlockPhotographer(token, code.trim());
      setPhotographer(data);
      setShowUnlock(false);
      setCode("");
      setNotice({
        kind: "success",
        message: "Photographer upload unlocked. You can send larger photos, and more at a time.",
      });
      clearPicked();
    } catch (err) {
      setError(err.message);
    } finally {
      setUnlocking(false);
    }
  };

  if (loading) {
    return (
      <div className="guest-album guest-album--centre">
        <div className="spinner-border text-light" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
        <Styles />
      </div>
    );
  }

  if (refusal) {
    return (
      <div className="guest-album guest-album--centre">
        <NoIndex />
        <div className="ga-card ga-card--message">
          <FiLock className="ga-message-icon" />
          <h1 className="ga-message-title">
            {REFUSAL_TITLES[refusal.reason] || REFUSAL_TITLES.not_found}
          </h1>
          <p className="ga-message-text">{refusal.message}</p>
          {refusal.reason === "closed" ? (
            <p className="ga-message-text">
              Have a word with the couple - they can open it again from their dashboard.
            </p>
          ) : null}
        </div>
        <Styles />
      </div>
    );
  }

  const full = Boolean(album?.spaceFull);
  const uploading = progress !== null;

  return (
    <div className="guest-album">
      {/* A wedding album is for the people who were there, not for search
          engines, and the token in the URL is the only thing protecting it. */}
      <NoIndex />

      <header className="ga-header">
        <FiHeart className="ga-header-heart" />
        <p className="ga-header-kicker">Add your photos to</p>
        <h1 className="ga-header-names">{coupleNames(album)}</h1>
        {prettyDate(album?.weddingDate) ? (
          <p className="ga-header-date">{prettyDate(album.weddingDate)}</p>
        ) : null}
      </header>

      <main className="ga-main">
        {album?.photosNeedApproval ? (
          // Said before anyone uploads anything. "Waiting for approval" after
          // sending forty photos reads like something went wrong.
          <div className="ga-banner ga-banner--info">
            The couple looks at each photo before it appears in the album, so yours will not
            show up straight away.
          </div>
        ) : null}

        {full ? (
          <div className="ga-banner ga-banner--full">
            <strong>This album is full.</strong> No more photos can be added right now. Please
            let the couple know - they can make more room for them.
          </div>
        ) : null}

        {notice ? (
          <div
            className={`ga-banner ${notice.kind === "partial" ? "ga-banner--warn" : "ga-banner--ok"}`}
          >
            <FiCheckCircle /> {notice.message}
          </div>
        ) : null}

        {error ? <div className="ga-banner ga-banner--error">{error}</div> : null}

        {!full ? (
          <section className="ga-card">
            {photographer ? (
              <p className="ga-photographer-flag">
                <FiCheckCircle /> Photographer upload - up to {limits.maxFilesPerBatch} photos a
                batch, {limits.maxFileSizeMb} MB each.
              </p>
            ) : null}

            <input
              ref={fileInputRef}
              id="ga-file"
              className="ga-file-input"
              type="file"
              accept="image/*"
              multiple
              onChange={handlePick}
              disabled={uploading}
            />
            <label htmlFor="ga-file" className="ga-pick-btn">
              <FiCamera />
              {picked.length ? "Choose different photos" : "Choose photos"}
            </label>
            <p className="ga-hint">
              Up to {limits.maxFilesPerBatch} photos at a time, {limits.maxFileSizeMb} MB each.
              {album?.remainingMb !== undefined ? (
                <> There is room for about {Math.round(album.remainingMb)} MB more.</>
              ) : null}
            </p>

            {picked.length ? (
              <>
                <div className="ga-previews">
                  {picked.map((file, index) => (
                    <div className="ga-preview" key={`${file.name}-${index}`}>
                      <img src={previewUrls.current[index]} alt={file.name} />
                      {!uploading ? (
                        <button
                          type="button"
                          className="ga-preview-remove"
                          onClick={() => removePicked(index)}
                          aria-label={`Remove ${file.name}`}
                        >
                          <FiX />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>

                <label className="ga-label" htmlFor="ga-name">
                  Your name (optional)
                </label>
                <input
                  id="ga-name"
                  className="ga-text-input"
                  type="text"
                  value={uploaderName}
                  maxLength={120}
                  placeholder="So the couple knows who to thank"
                  onChange={(event) => setUploaderName(event.target.value)}
                  disabled={uploading}
                />

                {uploading ? (
                  <div className="ga-progress">
                    <div className="ga-progress-bar" style={{ width: `${progress}%` }} />
                    <span className="ga-progress-text">Sending… {progress}%</span>
                  </div>
                ) : null}

                <button
                  type="button"
                  className="ga-send-btn"
                  onClick={handleUpload}
                  disabled={uploading}
                >
                  <FiUploadCloud />
                  {uploading
                    ? "Sending…"
                    : `Send ${picked.length} photo${picked.length === 1 ? "" : "s"}`}
                </button>
              </>
            ) : null}
          </section>
        ) : null}

        {album?.photographerAccess && !photographer ? (
          <section className="ga-card ga-card--quiet">
            {showUnlock ? (
              <form onSubmit={handleUnlock}>
                <label className="ga-label" htmlFor="ga-code">
                  Photographer code
                </label>
                <input
                  id="ga-code"
                  className="ga-text-input ga-text-input--code"
                  type="text"
                  value={code}
                  maxLength={32}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="From the couple"
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                />
                <div className="ga-row">
                  <button type="submit" className="ga-send-btn ga-send-btn--small" disabled={unlocking}>
                    {unlocking ? "Checking…" : "Unlock"}
                  </button>
                  <button
                    type="button"
                    className="ga-link-btn"
                    onClick={() => {
                      setShowUnlock(false);
                      setCode("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="ga-link-btn" onClick={() => setShowUnlock(true)}>
                <FiLock /> I am the photographer
              </button>
            )}
          </section>
        ) : null}

        <section className="ga-gallery-section">
          <h2 className="ga-gallery-title">
            <FiImage /> In the album
          </h2>
          {galleryHidden ? (
            <p className="ga-gallery-empty">
              The couple is keeping these photos private, so only they can see the album. Yours
              still reaches them.
            </p>
          ) : photos.length === 0 ? (
            <p className="ga-gallery-empty">
              Nothing here yet. Be the first to add a photo.
            </p>
          ) : (
            <div className="ga-gallery">
              {photos.map((photo) => (
                <figure className="ga-gallery-item" key={photo.id}>
                  <img src={photo.url} alt={photo.uploaderName || "Wedding photo"} loading="lazy" />
                  {/* The couple's answer to "may people save these?". It is
                      what the page offers, not a guarantee - anything a
                      browser can show it can also save. */}
                  {allowDownload ? (
                    <a
                      className="ga-gallery-download"
                      href={photo.url}
                      download
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Download this photo"
                    >
                      <FiDownload />
                    </a>
                  ) : null}
                </figure>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="ga-footer">Guest photos by HappyWedz</footer>
      <Styles />
    </div>
  );
};

// Kept in one place at the bottom so the markup above reads as the page, the
// way the other wedding-website screens in this folder are written.
const Styles = () => (
  <style>{`
    .guest-album {
      min-height: 100vh;
      background: linear-gradient(180deg, #2b1221 0%, #5c1f3b 45%, #8c2f52 100%);
      color: #fff;
      padding: 0 0 40px;
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    .guest-album--centre {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .guest-album .ga-header { text-align: center; padding: 34px 20px 24px; }
    .guest-album .ga-header-heart { font-size: 2rem; color: #ffb3c9; }
    .guest-album .ga-header-kicker {
      margin: 10px 0 2px; font-size: 0.9rem; letter-spacing: 0.08em;
      text-transform: uppercase; opacity: 0.75;
    }
    .guest-album .ga-header-names {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 2rem; margin: 0; line-height: 1.2;
    }
    .guest-album .ga-header-date { margin: 8px 0 0; opacity: 0.8; font-size: 0.95rem; }

    .guest-album .ga-main {
      max-width: 620px; margin: 0 auto; padding: 0 16px;
      display: flex; flex-direction: column; gap: 16px;
    }

    .guest-album .ga-card {
      background: rgba(255,255,255,0.09);
      border: 1px solid rgba(255,255,255,0.16);
      border-radius: 18px;
      padding: 20px;
      backdrop-filter: blur(6px);
    }
    .guest-album .ga-card--quiet { padding: 14px 20px; text-align: center; }
    .guest-album .ga-card--message { max-width: 420px; text-align: center; }
    .guest-album .ga-message-icon { font-size: 2.2rem; color: #ffb3c9; }
    .guest-album .ga-message-title { font-size: 1.4rem; margin: 14px 0 10px; }
    .guest-album .ga-message-text { opacity: 0.85; margin: 0 0 8px; line-height: 1.5; }

    .guest-album .ga-banner {
      border-radius: 14px; padding: 13px 16px; font-size: 0.95rem; line-height: 1.5;
      display: flex; gap: 9px; align-items: flex-start;
    }
    .guest-album .ga-banner svg { flex-shrink: 0; margin-top: 3px; }
    .guest-album .ga-banner--info { background: rgba(255,255,255,0.14); }
    .guest-album .ga-banner--ok { background: rgba(31,160,96,0.28); border: 1px solid rgba(90,220,150,0.4); }
    .guest-album .ga-banner--warn { background: rgba(214,148,0,0.28); border: 1px solid rgba(255,200,80,0.4); }
    .guest-album .ga-banner--full { background: rgba(214,148,0,0.3); border: 1px solid rgba(255,200,80,0.45); display: block; }
    .guest-album .ga-banner--error { background: rgba(200,40,60,0.32); border: 1px solid rgba(255,120,140,0.45); display: block; }

    .guest-album .ga-file-input {
      position: absolute; width: 1px; height: 1px; opacity: 0;
      overflow: hidden; clip: rect(0 0 0 0);
    }
    .guest-album .ga-pick-btn,
    .guest-album .ga-send-btn {
      display: flex; align-items: center; justify-content: center; gap: 10px;
      width: 100%; border: none; border-radius: 14px; cursor: pointer;
      /* 54px because this is pressed with a thumb, often one-handed, often
         holding a drink. */
      min-height: 54px; font-size: 1.03rem; font-weight: 600;
    }
    .guest-album .ga-pick-btn {
      background: rgba(255,255,255,0.95); color: #8c2f52; margin: 0;
    }
    .guest-album .ga-send-btn {
      background: linear-gradient(135deg, #ff6b9d 0%, #e91e63 100%);
      color: #fff; margin-top: 14px;
    }
    .guest-album .ga-send-btn:disabled { opacity: 0.6; cursor: default; }
    .guest-album .ga-send-btn--small { min-height: 46px; width: auto; padding: 0 22px; margin-top: 0; }

    .guest-album .ga-hint { margin: 10px 0 0; font-size: 0.85rem; opacity: 0.75; line-height: 1.5; }
    .guest-album .ga-photographer-flag {
      display: flex; gap: 8px; align-items: center; margin: 0 0 14px;
      font-size: 0.9rem; color: #b9f3d0;
    }

    .guest-album .ga-previews {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
      gap: 8px; margin: 16px 0 4px;
    }
    .guest-album .ga-preview { position: relative; aspect-ratio: 1; border-radius: 10px; overflow: hidden; }
    .guest-album .ga-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .guest-album .ga-preview-remove {
      position: absolute; top: 4px; right: 4px; width: 26px; height: 26px;
      border: none; border-radius: 50%; background: rgba(0,0,0,0.6); color: #fff;
      display: flex; align-items: center; justify-content: center; cursor: pointer;
    }

    .guest-album .ga-label {
      display: block; margin: 16px 0 6px; font-size: 0.85rem;
      letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.8;
    }
    .guest-album .ga-text-input {
      width: 100%; min-height: 48px; border-radius: 12px; padding: 10px 14px;
      border: 1px solid rgba(255,255,255,0.3); background: rgba(0,0,0,0.22);
      color: #fff; font-size: 1rem;
    }
    .guest-album .ga-text-input::placeholder { color: rgba(255,255,255,0.55); }
    .guest-album .ga-text-input--code { letter-spacing: 0.22em; text-transform: uppercase; text-align: center; }

    .guest-album .ga-row { display: flex; gap: 12px; align-items: center; margin-top: 14px; }
    .guest-album .ga-link-btn {
      background: none; border: none; color: #ffc8d9; font-weight: 600;
      cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
      padding: 8px 4px; font-size: 0.95rem;
    }

    .guest-album .ga-progress {
      position: relative; height: 34px; border-radius: 10px; margin-top: 16px;
      background: rgba(0,0,0,0.3); overflow: hidden;
    }
    .guest-album .ga-progress-bar {
      height: 100%; background: linear-gradient(90deg, #ff6b9d, #e91e63);
      transition: width 0.2s ease;
    }
    .guest-album .ga-progress-text {
      position: absolute; inset: 0; display: flex; align-items: center;
      justify-content: center; font-size: 0.88rem; font-weight: 600;
    }

    .guest-album .ga-gallery-section { margin-top: 10px; }
    .guest-album .ga-gallery-title {
      display: flex; align-items: center; gap: 9px; font-size: 1.05rem;
      letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.85; margin: 0 0 12px;
    }
    .guest-album .ga-gallery-empty { opacity: 0.75; font-size: 0.95rem; }
    .guest-album .ga-gallery {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px;
    }
    .guest-album .ga-gallery-item {
      position: relative; margin: 0; aspect-ratio: 1; border-radius: 12px;
      overflow: hidden; background: rgba(0,0,0,0.25);
    }
    .guest-album .ga-gallery-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .guest-album .ga-gallery-download {
      position: absolute; bottom: 6px; right: 6px; width: 32px; height: 32px;
      border-radius: 50%; background: rgba(0,0,0,0.58); color: #fff;
      display: flex; align-items: center; justify-content: center;
    }

    .guest-album .ga-footer {
      text-align: center; margin-top: 34px; font-size: 0.8rem;
      letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.5;
    }

    @media (min-width: 720px) {
      .guest-album .ga-header-names { font-size: 2.6rem; }
    }
  `}</style>
);

export default GuestAlbumUpload;
