// The couple's side of Moments+: the QR code to print, the three choices the
// client insisted on, the photographer's code, and the queue of photos waiting
// for them.
//
// One screen rather than a tab buried in the website editor, because these
// are things a couple comes back to on the morning after the wedding, when the
// website itself is finished and the only question is what to do with eighty
// new photos.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { QRCodeCanvas } from "qrcode.react";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiCheck,
  FiCopy,
  FiDownload,
  FiKey,
  FiPrinter,
  FiRefreshCw,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import Swal from "sweetalert2";
import { weddingAlbumApi } from "../../../services/api/weddingAlbumApi";
import { loadRazorpayScript } from "../../../services/api/cabApi";
import UserDashboardNavbar from "../../layouts/UserDashboardNavbar";
import NoIndex from "../../common/NoIndex";

/** The QR is printed, so it is rendered big enough to survive being printed. */
const QR_PIXELS = 320;

const WeddingAlbumDashboard = () => {
  const { websiteId } = useParams();
  const navigate = useNavigate();
  const { token } = useSelector((state) => state.auth);

  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState("");

  // Shown once, right after it is issued. The server never returns it again.
  const [freshCode, setFreshCode] = useState("");

  const [queueStatus, setQueueStatus] = useState("pending");
  const [media, setMedia] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0 });
  const [mediaLoading, setMediaLoading] = useState(true);
  const [busyIds, setBusyIds] = useState([]);

  const qrRef = useRef(null);

  // Buying more space. Packs load with the page; buyingPack is the one whose
  // payment window is open, so its button can say so.
  const [packs, setPacks] = useState([]);
  const [buyingPack, setBuyingPack] = useState("");
  const [spaceNotice, setSpaceNotice] = useState("");

  const loadPacks = useCallback(async () => {
    try {
      const data = await weddingAlbumApi.getSpacePacks(websiteId, token);
      setPacks(data.packs || []);
    } catch {
      // The album works without them; only the buy buttons go missing.
      setPacks([]);
    }
  }, [websiteId, token]);

  useEffect(() => {
    if (websiteId && token) loadPacks();
  }, [websiteId, token, loadPacks]);

  const buyPack = async (pack) => {
    setSpaceNotice("");
    setBuyingPack(pack.id);
    try {
      if (!(await loadRazorpayScript())) {
        throw new Error("The payment window could not open. Please check your connection and try again.");
      }
      const { razorpay } = await weddingAlbumApi.checkoutSpacePack(websiteId, pack.id, token);
      const result = await new Promise((resolve, reject) => {
        const popup = new window.Razorpay({
          key: razorpay.keyId,
          order_id: razorpay.orderId,
          amount: razorpay.amount,
          currency: razorpay.currency,
          name: razorpay.name,
          description: razorpay.description,
          prefill: razorpay.prefill,
          theme: { color: "#ed1173" },
          handler: async (response) => {
            try {
              resolve(await weddingAlbumApi.verifySpacePayment(websiteId, response, token));
            } catch (error) {
              // Razorpay's webhook still confirms a real payment.
              reject(new Error(`${error.message} If money was taken, the space will be added shortly.`));
            }
          },
          modal: { ondismiss: () => resolve(null) },
        });
        popup.open();
      });
      if (result) {
        setSpaceNotice(result.message || `${pack.storageGb} GB added to your album.`);
        await loadAlbum();
      }
    } catch (err) {
      setSpaceNotice(err.message);
    } finally {
      setBuyingPack("");
    }
  };

  const loadAlbum = useCallback(async () => {
    setLoadError("");
    try {
      const data = await weddingAlbumApi.getAlbum(websiteId, token);
      setAlbum(data.album);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [websiteId, token]);

  const loadMedia = useCallback(
    async (status) => {
      setMediaLoading(true);
      try {
        const data = await weddingAlbumApi.listAlbumMedia(websiteId, { status }, token);
        setMedia(data.media || []);
        setCounts(data.counts || { pending: 0, approved: 0 });
      } catch (err) {
        setMedia([]);
        setLoadError(err.message);
      } finally {
        setMediaLoading(false);
      }
    },
    [websiteId, token]
  );

  useEffect(() => {
    loadAlbum();
  }, [loadAlbum]);

  useEffect(() => {
    loadMedia(queueStatus);
  }, [loadMedia, queueStatus]);

  /**
   * Photos arrive while the couple is looking at this page - that is the whole
   * point of it during a reception - so the queue checks for itself rather
   * than waiting to be reloaded.
   *
   * Quietly: loadMedia raises the spinner and can set loadError, which would
   * make the page flicker and could replace a working screen with an error
   * over one dropped request. A background tab is skipped, so a page left
   * open overnight is not polling until morning.
   */
  useEffect(() => {
    const tick = async () => {
      if (document.hidden) return;
      try {
        const [list, fresh] = await Promise.all([
          weddingAlbumApi.listAlbumMedia(websiteId, { status: queueStatus }, token),
          weddingAlbumApi.getAlbum(websiteId, token),
        ]);
        setMedia(list.media || []);
        setCounts(list.counts || { pending: 0, approved: 0 });
        // The space meter moves as photos land, so it is refreshed with them.
        if (fresh?.album) setAlbum(fresh.album);
      } catch {
        // A failed poll changes nothing on screen; the next one will do.
      }
    };
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [websiteId, token, queueStatus]);

  const settings = album?.settings;
  const space = album?.space;
  const link = album?.link;

  const spaceLabel = useMemo(() => {
    if (!space) return "";
    const used = space.usedMb >= 1024 ? `${(space.usedMb / 1024).toFixed(2)} GB` : `${Math.round(space.usedMb)} MB`;
    const limit = space.limitMb >= 1024 ? `${(space.limitMb / 1024).toFixed(0)} GB` : `${space.limitMb} MB`;
    return `${used} of ${limit} used`;
  }, [space]);

  const patchSettings = async (patch, label) => {
    setSaving(label);
    try {
      const data = await weddingAlbumApi.updateAlbumSettings(websiteId, patch, token);
      setAlbum(data.album);
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setSaving("");
    }
  };

  const handleCreateLink = async (replace) => {
    if (replace) {
      const confirmed = await Swal.fire({
        icon: "warning",
        title: "Make a new QR code?",
        text: "Anything already printed with the old code will stop working. Photos already uploaded are kept.",
        showCancelButton: true,
        confirmButtonText: "Yes, make a new one",
        confirmButtonColor: "#dc3545",
      });
      if (!confirmed.isConfirmed) return;
    }
    setSaving("link");
    try {
      await weddingAlbumApi.createAlbumLink(websiteId, { replace }, token);
      await loadAlbum();
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setSaving("");
    }
  };

  const handleIssueCode = async () => {
    if (album?.photographerCodeSet) {
      const confirmed = await Swal.fire({
        icon: "warning",
        title: "Issue a new code?",
        text: "The code you gave your photographer will stop working straight away.",
        showCancelButton: true,
        confirmButtonText: "Yes, issue a new code",
      });
      if (!confirmed.isConfirmed) return;
    }
    setSaving("code");
    try {
      const data = await weddingAlbumApi.issuePhotographerCode(websiteId, token);
      setFreshCode(data.code);
      await loadAlbum();
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setSaving("");
    }
  };

  const handleRevealCode = async () => {
    setSaving("code");
    try {
      const data = await weddingAlbumApi.revealPhotographerCode(websiteId, token);
      setFreshCode(data.code);
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setSaving("");
    }
  };

  const handleClearCode = async () => {
    setSaving("code");
    try {
      await weddingAlbumApi.clearPhotographerCode(websiteId, token);
      setFreshCode("");
      await loadAlbum();
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setSaving("");
    }
  };

  const moderate = async (ids, action) => {
    if (action === "reject") {
      const confirmed = await Swal.fire({
        icon: "warning",
        title: ids.length === 1 ? "Remove this photo?" : `Remove ${ids.length} photos?`,
        text: "The file is deleted, so you are not charged for the space it was using. This cannot be undone.",
        showCancelButton: true,
        confirmButtonText: "Yes, remove",
        confirmButtonColor: "#dc3545",
      });
      if (!confirmed.isConfirmed) return;
    }
    setBusyIds((prev) => [...prev, ...ids]);
    try {
      const data = await weddingAlbumApi.moderateAlbumMedia(websiteId, { ids, action }, token);
      // The space figure moves when a photo is removed, so the bar at the top
      // has to be re-read rather than left showing the old number.
      await Promise.all([loadMedia(queueStatus), loadAlbum()]);
      Swal.fire({ icon: "success", text: data.message, timer: 1800, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", text: err.message });
    } finally {
      setBusyIds((prev) => prev.filter((id) => !ids.includes(id)));
    }
  };

  const copyLink = () => {
    if (!link?.url) return;
    navigator.clipboard?.writeText(link.url);
    Swal.fire({ icon: "success", text: "Album link copied.", timer: 1400, showConfirmButton: false });
  };

  /** The canvas as a PNG - what a couple sends to whoever prints the signage. */
  const downloadQr = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const anchor = document.createElement("a");
    anchor.href = canvas.toDataURL("image/png");
    anchor.download = "wedding-album-qr.png";
    anchor.click();
  };

  /**
   * A printable card rather than window.print() on this page, which would put
   * the whole dashboard - navbar, switches, approval queue - on the paper.
   */
  const printQr = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const sheet = window.open("", "_blank", "width=680,height=860");
    if (!sheet) return;
    sheet.document.write(`<!doctype html><html><head><title>Scan to share your photos</title>
      <style>
        body { font-family: Georgia, serif; text-align: center; padding: 56px 32px; color: #2d2d2d; }
        h1 { font-size: 30px; margin: 0 0 8px; }
        p { font-size: 17px; color: #555; margin: 0 0 28px; }
        img { width: 340px; height: 340px; }
        small { display: block; margin-top: 26px; font-size: 13px; color: #888; word-break: break-all; }
      </style></head><body>
      <h1>Share your photos with us</h1>
      <p>Scan this code with your phone camera</p>
      <img src="${canvas.toDataURL("image/png")}" alt="Album QR code" />
      <small>${link?.url || ""}</small>
      <script>window.onload = function () { window.print(); };</script>
      </body></html>`);
    sheet.document.close();
  };

  if (loading) {
    return (
      <>
        <UserDashboardNavbar />
        <div className="d-flex justify-content-center align-items-center" style={{ minHeight: "60vh" }}>
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading</span>
          </div>
        </div>
      </>
    );
  }

  // No album means the load itself failed - a website id that is not this
  // couple's, or an API that could not be reached. Telling them that beats
  // rendering a dashboard full of empty switches.
  if (!album) {
    return (
      <>
        <NoIndex />
        <UserDashboardNavbar />
        <div className="album-dash">
          <div className="container">
            <button type="button" className="ad-back" onClick={() => navigate("/my-wedding-websites")}>
              <FiArrowLeft /> Back to my websites
            </button>
            <section className="ad-card">
              <h2 className="ad-card-title">
                <FiAlertCircle /> We could not open this album
              </h2>
              <p className="ad-note">{loadError || "Please try again in a moment."}</p>
              <button type="button" className="ad-btn ad-btn--primary" onClick={loadAlbum}>
                Try again
              </button>
            </section>
          </div>
        </div>
        <Styles />
      </>
    );
  }

  return (
    <>
      <NoIndex />
      <UserDashboardNavbar />
      <div className="album-dash">
        <div className="container">
          <button type="button" className="ad-back" onClick={() => navigate("/my-wedding-websites")}>
            <FiArrowLeft /> Back to my websites
          </button>

          <header className="ad-header">
            <h1 className="ad-title">Guest photos</h1>
            <p className="ad-sub">
              Print the code below and your guests can add their photos to your website by
              scanning it. No app, no account.
            </p>
          </header>

          {loadError ? (
            <div className="ad-alert">
              <FiAlertCircle /> {loadError}{" "}
              <button type="button" className="ad-inline-btn" onClick={loadAlbum}>
                Try again
              </button>
            </div>
          ) : null}

          {space ? (
            <section className="ad-card">
              <div className="ad-space-head">
                <h2 className="ad-card-title">Space</h2>
                <span className="ad-space-label">{spaceLabel}</span>
              </div>
              <div className="ad-meter">
                <div
                  className={`ad-meter-fill ${space.percentUsed >= 90 ? "ad-meter-fill--full" : ""}`}
                  style={{ width: `${Math.min(100, space.percentUsed)}%` }}
                />
              </div>
              <p className="ad-note">
                {space.remainingMb <= 0
                  ? "Your album is full, so new photos are being refused rather than added. Removing photos you do not want frees the space back up."
                  : `About ${
                      space.remainingMb >= 1024
                        ? `${Number((space.remainingMb / 1024).toFixed(1))} GB`
                        : `${Math.round(space.remainingMb)} MB`
                    } left. You are never charged for a photo you remove.`}
              </p>

              {packs.length ? (
                <div className="ad-packs">
                  <div className="ad-packs-title">Need more room? Space you buy is yours for good - it never expires.</div>
                  <div className="ad-packs-row">
                    {packs.map((pack) => (
                      <button
                        type="button"
                        key={pack.id}
                        className="ad-pack"
                        disabled={Boolean(buyingPack)}
                        onClick={() => buyPack(pack)}
                      >
                        <span className="ad-pack-size">+{pack.storageGb} GB</span>
                        <span className="ad-pack-price">
                          {buyingPack === pack.id ? "Opening…" : `₹${Number(pack.price).toLocaleString("en-IN")}`}
                        </span>
                      </button>
                    ))}
                  </div>
                  {space.purchasedGb ? (
                    <div className="ad-note">
                      Your space: {space.freeGb} GB free + {space.purchasedGb} GB bought ={" "}
                      {Number(space.freeGb) + Number(space.purchasedGb)} GB.
                    </div>
                  ) : null}
                </div>
              ) : null}
              {spaceNotice ? <div className="ad-note ad-packs-notice">{spaceNotice}</div> : null}
            </section>
          ) : null}

          <div className="ad-grid">
            <section className="ad-card">
              <h2 className="ad-card-title">Your QR code</h2>
              {link ? (
                <>
                  <div className="ad-qr" ref={qrRef}>
                    <QRCodeCanvas
                      value={link.url}
                      size={QR_PIXELS}
                      level="M"
                      includeMargin
                      bgColor="#ffffff"
                      fgColor="#2d2d2d"
                    />
                  </div>
                  <div className="ad-qr-actions">
                    <button type="button" className="ad-btn ad-btn--primary" onClick={downloadQr}>
                      <FiDownload /> Download
                    </button>
                    <button type="button" className="ad-btn" onClick={printQr}>
                      <FiPrinter /> Print
                    </button>
                    <button type="button" className="ad-btn" onClick={copyLink}>
                      <FiCopy /> Copy link
                    </button>
                  </div>
                  <p className="ad-link-text">{link.url}</p>
                  <p className="ad-note">
                    Scanned {link.viewCount} time{link.viewCount === 1 ? "" : "s"},{" "}
                    {link.uploadCount} photo{link.uploadCount === 1 ? "" : "s"} uploaded.
                  </p>
                  <button
                    type="button"
                    className="ad-inline-btn ad-inline-btn--danger"
                    onClick={() => handleCreateLink(true)}
                    disabled={saving === "link"}
                  >
                    <FiRefreshCw /> Make a new code
                  </button>
                </>
              ) : (
                <>
                  <p className="ad-note">
                    You do not have a code yet. Create one and it never changes unless you
                    replace it, so it is safe to print on your invitations.
                  </p>
                  <button
                    type="button"
                    className="ad-btn ad-btn--primary"
                    onClick={() => handleCreateLink(false)}
                    disabled={saving === "link"}
                  >
                    {saving === "link" ? "Creating…" : "Create my QR code"}
                  </button>
                </>
              )}
            </section>

            <div className="ad-stack">
              <section className="ad-card">
                <h2 className="ad-card-title">Settings</h2>

                <Switch
                  label="Collecting photos"
                  hint="Turn this off to stop new photos without changing your printed code."
                  checked={settings.isOpen}
                  busy={saving === "isOpen"}
                  onChange={(value) => patchSettings({ isOpen: value }, "isOpen")}
                />
                <Switch
                  label="Show guest photos on my website"
                  hint="Off keeps the album collecting, but only you can see it."
                  checked={settings.showOnWebsite}
                  busy={saving === "showOnWebsite"}
                  onChange={(value) => patchSettings({ showOnWebsite: value }, "showOnWebsite")}
                />
                <Switch
                  label="Let people download photos"
                  hint="Off hides the download button. Anyone who can see a photo can still screenshot it."
                  checked={settings.allowDownload}
                  busy={saving === "allowDownload"}
                  onChange={(value) => patchSettings({ allowDownload: value }, "allowDownload")}
                />

                <div className="ad-field">
                  <span className="ad-field-label">New photos</span>
                  <div className="ad-choices">
                    <button
                      type="button"
                      className={`ad-choice ${settings.moderationMode === "auto" ? "ad-choice--on" : ""}`}
                      onClick={() => patchSettings({ moderationMode: "auto" }, "moderationMode")}
                      disabled={saving === "moderationMode"}
                    >
                      Appear straight away
                    </button>
                    <button
                      type="button"
                      className={`ad-choice ${settings.moderationMode === "review" ? "ad-choice--on" : ""}`}
                      onClick={() => patchSettings({ moderationMode: "review" }, "moderationMode")}
                      disabled={saving === "moderationMode"}
                    >
                      Wait for my approval
                    </button>
                  </div>
                </div>
              </section>

              <section className="ad-card">
                <h2 className="ad-card-title">
                  <FiKey /> Your photographer
                </h2>
                <p className="ad-note">
                  Your photographer scans the same code as everyone else, then types this to
                  upload full-size photos in bulk. Nobody else can.
                </p>

                {freshCode ? (
                  <div className="ad-code-box">
                    <code>{freshCode}</code>
                    <button
                      type="button"
                      className="ad-inline-btn"
                      onClick={() => {
                        navigator.clipboard?.writeText(freshCode);
                        Swal.fire({ icon: "success", text: "Code copied.", timer: 1200, showConfirmButton: false });
                      }}
                    >
                      <FiCopy /> Copy
                    </button>
                    <p className="ad-note">
                      Give this to your photographer. It stays here, so you can come back for
                      it - issue a new one only if you want the old one to stop working.
                    </p>
                  </div>
                ) : (
                  <p className="ad-note">
                    {album.photographerCodeSet
                      ? "A code is set. Show it whenever you need to read it out."
                      : "No code set, so nobody has bulk upload."}
                  </p>
                )}

                <div className="ad-qr-actions">
                  {album.photographerCodeSet && !freshCode ? (
                    <button
                      type="button"
                      className="ad-btn ad-btn--primary"
                      onClick={handleRevealCode}
                      disabled={saving === "code"}
                    >
                      Show my code
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={
                      album.photographerCodeSet ? "ad-btn" : "ad-btn ad-btn--primary"
                    }
                    onClick={handleIssueCode}
                    disabled={saving === "code"}
                  >
                    {album.photographerCodeSet ? "Issue a new code" : "Create a code"}
                  </button>
                  {album.photographerCodeSet ? (
                    <button
                      type="button"
                      className="ad-btn"
                      onClick={handleClearCode}
                      disabled={saving === "code"}
                    >
                      <FiTrash2 /> Turn off
                    </button>
                  ) : null}
                </div>
              </section>
            </div>
          </div>

          <section className="ad-card">
            <div className="ad-queue-head">
              <h2 className="ad-card-title">
                Photos
                {counts.pending > 0 ? <span className="ad-badge">{counts.pending} waiting</span> : null}
              </h2>
              <div className="ad-tabs">
                {[
                  ["pending", `Waiting (${counts.pending})`],
                  ["approved", `In the album (${counts.approved})`],
                  ["rejected", "Removed"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`ad-tab ${queueStatus === value ? "ad-tab--on" : ""}`}
                    onClick={() => setQueueStatus(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {queueStatus === "pending" && media.length > 1 ? (
              <button
                type="button"
                className="ad-btn ad-btn--primary ad-approve-all"
                onClick={() => moderate(media.map((m) => m.id), "approve")}
                disabled={busyIds.length > 0}
              >
                <FiCheck /> Approve all {media.length} on this page
              </button>
            ) : null}

            {mediaLoading ? (
              <p className="ad-note">Loading photos…</p>
            ) : media.length === 0 ? (
              <p className="ad-note">
                {queueStatus === "pending"
                  ? "Nothing waiting. Photos your guests add will appear here for you to approve."
                  : queueStatus === "approved"
                    ? "No photos in your album yet."
                    : "You have not removed any photos."}
              </p>
            ) : (
              <div className="ad-media-grid">
                {media.map((item) => (
                  <figure className="ad-media" key={item.id}>
                    {item.fileDeleted ? (
                      <div className="ad-media-gone">Removed</div>
                    ) : (
                      <img src={item.url} alt={item.uploaderName || "Guest photo"} loading="lazy" />
                    )}
                    <figcaption className="ad-media-meta">
                      {item.uploaderKind === "photographer" ? "Photographer" : item.uploaderName || "A guest"}
                      {" · "}
                      {Number(item.fileSizeMb).toFixed(1)} MB
                    </figcaption>
                    {!item.fileDeleted ? (
                      <div className="ad-media-actions">
                        {item.moderationStatus !== "approved" ? (
                          <button
                            type="button"
                            className="ad-media-btn ad-media-btn--yes"
                            onClick={() => moderate([item.id], "approve")}
                            disabled={busyIds.includes(item.id)}
                            aria-label="Approve this photo"
                          >
                            <FiCheck />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="ad-media-btn ad-media-btn--no"
                          onClick={() => moderate([item.id], "reject")}
                          disabled={busyIds.includes(item.id)}
                          aria-label="Remove this photo"
                        >
                          <FiX />
                        </button>
                      </div>
                    ) : null}
                  </figure>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      <Styles />
    </>
  );
};

/** A switch with its reason written next to it, because these three decide what strangers can see. */
const Switch = ({ label, hint, checked, busy, onChange }) => (
  <div className="ad-switch-row">
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`ad-switch ${checked ? "ad-switch--on" : ""}`}
      onClick={() => onChange(!checked)}
      disabled={busy}
    >
      <span className="ad-switch-knob" />
    </button>
    <div>
      <span className="ad-switch-label">{label}</span>
      <span className="ad-switch-hint">{hint}</span>
    </div>
  </div>
);

const Styles = () => (
  <style>{`
    .album-dash { background: linear-gradient(135deg, #fdfbfb 0%, #f8f4f1 100%); min-height: 100vh; padding: 28px 0 60px; }
    .album-dash .ad-back {
      background: none; border: none; color: #e91e63; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 7px; padding: 6px 0; margin-bottom: 12px;
    }
    .album-dash .ad-header { margin-bottom: 22px; }
    .album-dash .ad-title { font-family: Georgia, serif; font-size: 2.1rem; font-weight: 700; color: #2d2d2d; margin: 0 0 8px; }
    .album-dash .ad-sub { color: #666; max-width: 640px; margin: 0; line-height: 1.6; }

    .album-dash .ad-alert {
      background: #fdecea; border: 1px solid #f5c2c0; color: #8c1c13;
      border-radius: 12px; padding: 12px 16px; margin-bottom: 18px;
      display: flex; align-items: center; gap: 9px;
    }

    .album-dash .ad-card {
      background: #fff; border-radius: 18px; box-shadow: 0 8px 30px rgba(0,0,0,0.07);
      padding: 24px; margin-bottom: 20px;
    }
    .album-dash .ad-card-title {
      font-size: 1.12rem; font-weight: 700; color: #2d2d2d; margin: 0 0 14px;
      display: flex; align-items: center; gap: 9px;
    }
    .album-dash .ad-grid { display: grid; grid-template-columns: 1fr; gap: 20px; }
    .album-dash .ad-stack { display: flex; flex-direction: column; }
    .album-dash .ad-note { color: #666; font-size: 0.92rem; line-height: 1.6; margin: 0 0 14px; }
    .album-dash .ad-note--warn { color: #8a6100; margin-top: 10px; margin-bottom: 0; }

    .album-dash .ad-space-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; }
    .album-dash .ad-space-label { color: #666; font-size: 0.92rem; }
    .album-dash .ad-meter { height: 12px; border-radius: 99px; background: #f0ecec; overflow: hidden; margin: 6px 0 12px; }
    .album-dash .ad-meter-fill { height: 100%; background: linear-gradient(90deg, #ff6b9d, #e91e63); transition: width 0.3s ease; }
    .album-dash .ad-meter-fill--full { background: linear-gradient(90deg, #f0a93c, #dc3545); }

    .album-dash .ad-packs { margin-top: 16px; padding-top: 14px; border-top: 1px dashed #efe9e9; }
    .album-dash .ad-packs-title { font-size: 14px; font-weight: 600; color: #4a1035; margin-bottom: 10px; }
    .album-dash .ad-packs-row { display: flex; flex-wrap: wrap; gap: 10px; }
    .album-dash .ad-pack { flex: 1 1 120px; display: flex; flex-direction: column; align-items: center; gap: 2px;
      padding: 12px 10px; border: 1px solid #f3c6dc; border-radius: 12px; background: #fff7fb; cursor: pointer; }
    .album-dash .ad-pack:hover:not(:disabled) { border-color: #ed1173; }
    .album-dash .ad-pack:disabled { opacity: 0.6; cursor: wait; }
    .album-dash .ad-pack-size { font-size: 18px; font-weight: 700; color: #ed1173; }
    .album-dash .ad-pack-price { font-size: 14px; color: #4a1035; }
    .album-dash .ad-packs-notice { margin-top: 10px; font-weight: 600; }

    .album-dash .ad-qr { background: #fff; padding: 8px; display: inline-block; border-radius: 12px; border: 1px solid #efe9e9; }
    .album-dash .ad-qr canvas { display: block; max-width: 100%; height: auto; }
    .album-dash .ad-qr-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 12px; }
    .album-dash .ad-link-text { font-size: 0.8rem; color: #999; word-break: break-all; margin: 0 0 10px; }

    .album-dash .ad-btn {
      border: 1px solid #e3dcdc; background: #fff; color: #333; border-radius: 11px;
      padding: 10px 16px; font-weight: 600; font-size: 0.92rem; cursor: pointer;
      display: inline-flex; align-items: center; gap: 7px;
    }
    .album-dash .ad-btn--primary { background: linear-gradient(135deg, #ff6b9d 0%, #e91e63 100%); color: #fff; border: none; }
    .album-dash .ad-btn:disabled { opacity: 0.6; cursor: default; }
    .album-dash .ad-inline-btn {
      background: none; border: none; color: #e91e63; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 0; font-size: 0.9rem;
    }
    .album-dash .ad-inline-btn--danger { color: #b02a37; }

    .album-dash .ad-switch-row { display: flex; gap: 14px; align-items: flex-start; padding: 13px 0; border-top: 1px solid #f3eeee; }
    .album-dash .ad-switch-row:first-of-type { border-top: none; padding-top: 0; }
    .album-dash .ad-switch {
      flex-shrink: 0; width: 50px; height: 28px; border-radius: 99px; border: none;
      background: #d9d2d2; position: relative; cursor: pointer; transition: background 0.2s ease;
    }
    .album-dash .ad-switch--on { background: #e91e63; }
    .album-dash .ad-switch-knob {
      position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%;
      background: #fff; transition: transform 0.2s ease;
    }
    .album-dash .ad-switch--on .ad-switch-knob { transform: translateX(22px); }
    .album-dash .ad-switch-label { display: block; font-weight: 600; color: #2d2d2d; font-size: 0.97rem; }
    .album-dash .ad-switch-hint { display: block; color: #777; font-size: 0.86rem; line-height: 1.5; margin-top: 2px; }

    .album-dash .ad-field { padding-top: 16px; border-top: 1px solid #f3eeee; margin-top: 4px; }
    .album-dash .ad-field-label { display: block; font-weight: 600; color: #2d2d2d; margin-bottom: 9px; font-size: 0.97rem; }
    .album-dash .ad-choices { display: flex; gap: 8px; flex-wrap: wrap; }
    .album-dash .ad-choice {
      border: 1px solid #e3dcdc; background: #fff; border-radius: 11px; padding: 9px 15px;
      font-size: 0.9rem; font-weight: 600; color: #555; cursor: pointer;
    }
    .album-dash .ad-choice--on { border-color: #e91e63; background: #fff0f5; color: #e91e63; }

    .album-dash .ad-code-box { background: #fff8e8; border: 1px solid #f3dca6; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px; }
    .album-dash .ad-code-box code { font-size: 1.5rem; letter-spacing: 0.2em; font-weight: 700; color: #2d2d2d; margin-right: 12px; }

    .album-dash .ad-queue-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .album-dash .ad-badge { background: #e91e63; color: #fff; border-radius: 99px; padding: 2px 10px; font-size: 0.75rem; }
    .album-dash .ad-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .album-dash .ad-tab {
      border: none; background: #f4efef; border-radius: 99px; padding: 7px 14px;
      font-size: 0.86rem; font-weight: 600; color: #666; cursor: pointer;
    }
    .album-dash .ad-tab--on { background: #2d2d2d; color: #fff; }
    .album-dash .ad-approve-all { margin: 16px 0 4px; }

    .album-dash .ad-media-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 12px; margin-top: 16px;
    }
    .album-dash .ad-media { margin: 0; border: 1px solid #f0eaea; border-radius: 14px; overflow: hidden; background: #faf7f7; }
    .album-dash .ad-media img { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; }
    .album-dash .ad-media-gone {
      width: 100%; aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
      color: #aaa; font-size: 0.85rem; background: #f2eded;
    }
    .album-dash .ad-media-meta { font-size: 0.78rem; color: #777; padding: 8px 10px 0; }
    .album-dash .ad-media-actions { display: flex; gap: 6px; padding: 8px 10px 10px; }
    .album-dash .ad-media-btn {
      flex: 1; border: none; border-radius: 9px; min-height: 34px; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .album-dash .ad-media-btn--yes { background: #d4edda; color: #155724; }
    .album-dash .ad-media-btn--no { background: #f8d7da; color: #721c24; }
    .album-dash .ad-media-btn:disabled { opacity: 0.5; cursor: default; }

    @media (min-width: 992px) {
      .album-dash .ad-grid { grid-template-columns: minmax(340px, 400px) 1fr; align-items: start; }
    }
  `}</style>
);

export default WeddingAlbumDashboard;
