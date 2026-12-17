import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { Upload, AlertCircle, Video, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import axiosInstance from "../../../../services/api/axiosInstance";
import { codesForEvent, formatDay, formatStorage, limitState, plural } from "./momentsFormat";

const MAX_FILE_MB = 100;
const isMedia = (f) => f.type.startsWith("image/") || f.type.startsWith("video/");
const sizeMB = (files) => files.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024);

const FilePreview = ({ file, index, onReplace, onRemove, disabled }) => {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file.type.startsWith("image/")) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="preview-card">
      <div className="preview-image-wrapper">
        {file.type.startsWith("image/") ? (
          <img src={preview} alt={file.name} className="preview-image" />
        ) : (
          <div className="d-flex flex-column align-items-center">
            <Video size={40} className="text-muted mb-2" aria-hidden="true" />
            <span className="small text-muted text-truncate" style={{ maxWidth: 120 }}>
              {file.name}
            </span>
          </div>
        )}
      </div>
      <div className="preview-actions">
        <button type="button" className="preview-btn replace" onClick={() => onReplace(index)} disabled={disabled}>
          <RefreshCw size={14} aria-hidden="true" /> Replace
        </button>
        <button type="button" className="preview-btn remove" onClick={() => onRemove(index)} disabled={disabled}>
          <Trash2 size={14} aria-hidden="true" /> Remove
        </button>
      </div>
    </div>
  );
};

/**
 * The upload form, in a modal opened from the Upload page (or from an event's
 * "Upload" button, with that event chosen). Order: event, then that event's
 * access code (chosen for you when there is only one), then the album, then
 * the files.
 *
 * Whether the photos are public or private is not asked: the server files them
 * by the access code's type and ignores anything else, so the form only says
 * which it will be.
 */
const UploadModal = ({ show, onHide, events, tokens, analytics, quota, initial, onUploaded, onNavigate }) => {
  const [eventId, setEventId] = useState("");
  const [code, setCode] = useState("");
  const [album, setAlbum] = useState("");
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [replacing, setReplacing] = useState(null);
  const fileInput = useRef(null);
  const replaceInput = useRef(null);

  // Fresh form each time it opens, with the event or code it was opened for.
  useEffect(() => {
    if (!show) return;
    const t = initial?.token ? tokens.find((x) => x.token === initial.token) : null;
    setEventId(String(t?.event_id || initial?.eventId || ""));
    setCode(t?.token || "");
    setAlbum("");
    setFiles([]);
    setErrors({});
    setProgress(null);
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  const eventCodes = useMemo(() => codesForEvent(tokens, eventId), [tokens, eventId]);
  // One code for the event: use it without asking.
  useEffect(() => {
    if (eventCodes.length === 1) setCode(eventCodes[0].token);
    else if (!eventCodes.some((t) => t.token === code)) setCode("");
  }, [eventCodes]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = eventCodes.find((t) => t.token === code);
  const albums = (analytics?.media?.byCollection || []).map((c) => c.collection).filter(Boolean);
  const remainingMB = analytics?.package?.remainingMB;
  const canStore = analytics?.usage?.canUpload !== false;
  const filesLimit = limitState(quota, "mediaFiles", Math.max(1, files.length));

  const addFiles = (incoming) => {
    const ok = incoming.filter((f) => isMedia(f) && f.size / (1024 * 1024) <= MAX_FILE_MB);
    if (ok.length < incoming.length) toast.warning(`Skipped ${plural(incoming.length - ok.length, "file")}: only photos and videos up to ${MAX_FILE_MB} MB.`);
    const next = [...files, ...ok];
    // remainingMB is null on an unlimited plan.
    if (remainingMB !== null && remainingMB !== undefined && sizeMB(next) > remainingMB) {
      setErrors((e) => ({ ...e, files: `These files need ${formatStorage(sizeMB(next))}; your plan has ${formatStorage(remainingMB)} left.` }));
      return;
    }
    const lim = limitState(quota, "mediaFiles", next.length);
    if (lim.blocked) {
      setErrors((e) => ({ ...e, files: `${lim.message} Remove some files or upgrade your plan.` }));
      return;
    }
    setFiles(next);
    setErrors((e) => ({ ...e, files: "" }));
  };

  const replaceFile = (e) => {
    const f = e.target.files[0];
    if (f && replacing !== null) {
      if (isMedia(f) && f.size / (1024 * 1024) <= MAX_FILE_MB) {
        setFiles((prev) => prev.map((x, i) => (i === replacing ? f : x)));
      } else toast.warning(`Only photos and videos up to ${MAX_FILE_MB} MB.`);
    }
    setReplacing(null);
    e.target.value = "";
  };

  const validate = () => {
    const e = {};
    if (!eventId) e.event = "Choose the event these photos are from.";
    if (eventId && !code) e.code = eventCodes.length ? "Choose an access code." : "This event has no active access code yet.";
    if (!album.trim()) e.album = "Name the album, for example Haldi or Reception.";
    if (!files.length) e.files = "Add at least one photo or video.";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const upload = async () => {
    if (!validate()) return;
    setUploading(true);
    setProgress(0);
    const body = new FormData();
    body.append("event_id", eventId);
    body.append("collection", album.trim());
    body.append("token", code);
    body.append("visibility", chosen?.type === "public" ? "public" : "private");
    files.forEach((f) => body.append("files", f));
    try {
      const res = await axiosInstance.post("/vendor/upload-media", body, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (p) => p.total && setProgress(Math.round((p.loaded * 100) / p.total)),
      });
      if (res.data?.success) {
        toast.success(`Uploaded ${plural(files.length, "file")}`);
        onUploaded?.({ count: files.length, sizeMB: sizeMB(files) });
        onHide();
      } else {
        toast.error(res.data?.message || "Upload failed. Please try again.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const event = events.find((e) => String(e.id) === String(eventId));

  return (
    <Modal show={show} onHide={uploading ? undefined : onHide} size="lg" centered scrollable backdrop={uploading ? "static" : true}>
      <Modal.Header closeButton={!uploading}>
        <Modal.Title as="h2" className="mp-modal-title">Upload photos</Modal.Title>
      </Modal.Header>
      <Modal.Body className="mp-upload-form">
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label" htmlFor="mp-up-event">Event</label>
            <select
              id="mp-up-event"
              className={`form-select ${errors.event ? "is-invalid" : ""}`}
              value={eventId}
              onChange={(e) => { setEventId(e.target.value); setErrors((x) => ({ ...x, event: "", code: "" })); }}
              disabled={uploading}
            >
              <option value="">Choose an event</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}{ev.event_date ? ` · ${formatDay(ev.event_date)}` : ""}
                </option>
              ))}
            </select>
            {errors.event && <div className="invalid-feedback d-block">{errors.event}</div>}
          </div>

          <div className="col-md-6">
            <label className="form-label" htmlFor="mp-up-code">Access code</label>
            {eventId && eventCodes.length === 0 ? (
              <div className="mp-inline-note">
                {event?.name || "This event"} has no active access code. Photos are filed under a code.{" "}
                {onNavigate && (
                  <button type="button" className="mp-link-btn" onClick={() => { onHide(); onNavigate("tokens-sharing"); }}>
                    Generate one
                  </button>
                )}
              </div>
            ) : (
              <select
                id="mp-up-code"
                className={`form-select ${errors.code ? "is-invalid" : ""}`}
                value={code}
                onChange={(e) => { setCode(e.target.value); setErrors((x) => ({ ...x, code: "" })); }}
                disabled={!eventId || uploading}
              >
                <option value="">{eventId ? "Choose an access code" : "Choose the event first"}</option>
                {eventCodes.map((t) => (
                  <option key={t.id} value={t.token}>
                    {t.token} · {t.type === "public" ? "Public" : "Private"}
                  </option>
                ))}
              </select>
            )}
            {errors.code && <div className="invalid-feedback d-block">{errors.code}</div>}
            {chosen && (
              <div className="form-text">
                {chosen.type === "public"
                  ? "Public: anyone with the gallery link can see these photos."
                  : "Private: only people with this access code can see these photos."}
              </div>
            )}
          </div>

          <div className="col-12">
            <label className="form-label" htmlFor="mp-up-album">Album</label>
            <input
              id="mp-up-album"
              className={`form-control ${errors.album ? "is-invalid" : ""}`}
              list="mp-up-albums"
              value={album}
              onChange={(e) => { setAlbum(e.target.value); setErrors((x) => ({ ...x, album: "" })); }}
              placeholder="For example Haldi, Wedding, Reception"
              maxLength={80}
              disabled={uploading}
            />
            <datalist id="mp-up-albums">
              {albums.map((a) => <option key={a} value={a} />)}
            </datalist>
            {errors.album && <div className="invalid-feedback d-block">{errors.album}</div>}
          </div>
        </div>

        <input ref={replaceInput} type="file" accept="image/*,video/*" onChange={replaceFile} className="d-none" />
        <div
          className={`upload-zone mt-3 ${dragging ? "active" : ""} ${errors.files ? "border-danger" : ""} ${!canStore ? "opacity-50" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); if (canStore && !uploading) addFiles(Array.from(e.dataTransfer.files)); }}
          onClick={() => canStore && !uploading && fileInput.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && canStore && !uploading && fileInput.current?.click()}
          role="button"
          tabIndex={0}
          aria-disabled={!canStore || uploading}
          style={{ cursor: canStore ? "pointer" : "not-allowed" }}
        >
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="image/*,video/*"
            onChange={(e) => { addFiles(Array.from(e.target.files)); e.target.value = ""; }}
            className="d-none"
            disabled={!canStore}
          />
          <div className="upload-content text-center">
            <Upload size={28} className="text-primary mb-2" aria-hidden="true" />
            <p className="mp-drop-title">Click or drag photos and videos here</p>
            <p className="text-muted small mb-0">Up to {MAX_FILE_MB} MB each</p>
            {!canStore && <p className="text-danger small fw-semibold mt-2 mb-0">Your storage is full</p>}
          </div>
        </div>
        {errors.files && (
          <div className="mp-form-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" /> {errors.files}
          </div>
        )}

        {files.length > 0 && (
          <div className="mt-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <strong className="small">
                {plural(files.length, "file")} · {formatStorage(sizeMB(files))}
              </strong>
              <button type="button" className="vd-btn vd-btn-ghost vd-btn-sm" onClick={() => setFiles([])} disabled={uploading}>
                Clear all
              </button>
            </div>
            <div className="upload-preview-grid">
              {files.map((f, i) => (
                <FilePreview
                  key={`${f.name}-${i}`}
                  file={f}
                  index={i}
                  onReplace={(idx) => { setReplacing(idx); replaceInput.current?.click(); }}
                  onRemove={(idx) => setFiles((prev) => prev.filter((_, j) => j !== idx))}
                  disabled={uploading}
                />
              ))}
            </div>
          </div>
        )}

        {progress !== null && (
          <div className="mt-3" aria-live="polite">
            <div className="d-flex justify-content-between small mb-1">
              <span>Uploading…</span>
              <span>{progress}%</span>
            </div>
            <div className="progress" style={{ height: 8 }}>
              <div className="progress-bar" role="progressbar" style={{ width: `${progress}%` }} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} />
            </div>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        {filesLimit.blocked && <span className="mp-limit-why me-auto mb-0">{filesLimit.message}</span>}
        <button type="button" className="vd-btn vd-btn-outline" onClick={onHide} disabled={uploading}>
          Cancel
        </button>
        <button
          type="button"
          className="vd-btn vd-btn-primary"
          onClick={upload}
          disabled={uploading || !canStore || filesLimit.blocked}
        >
          <Upload size={16} aria-hidden="true" />
          {uploading ? "Uploading…" : files.length ? `Upload ${plural(files.length, "file")}` : "Upload"}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default UploadModal;
