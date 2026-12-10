// The evidence of a checklist item besides its photos: what the kitchen tablet told about its photos, other proof
// (video, audio, file, a shared location with a small OpenStreetMap map) and the references the staff member got.
import React from "react";
import { PROOF_KINDS, REFERENCE_KINDS } from "./labels";
import {
  Badge,
  PrivateMedia,
  DownloadLink,
} from "./common";
import {
  enc,
  dateTime,
  sizeText,
} from "./util";

/** What the kitchen tablet told about its photos (button, tablet clock, file date, location). */
export function TabletPhotoMeta({ photos }) {
  const shown = (photos || []).map((p, i) => ({ p, n: i + 1 })).filter(({ p }) => p.tablet);
  if (!shown.length) return null;
  const when = (iso) => dateTime(iso);
  return (
    <div className="hy-muted hy-cl-xs">
      <p style={{ fontWeight: 700, color: "var(--hy-ink)" }}>Taken on the kitchen tablet</p>
      <ul className="hy-list">
        {shown.map(({ p, n }) => {
          const m = p.tablet;
          const parts = [
            m.capture_source === "camera"
              ? "with the Take photo button (the browser opens the camera; not proof of a live photo)"
              : m.capture_source === "file"
                ? "chosen from the tablet's files"
                : null,
            m.device_time ? `tablet clock ${when(m.device_time)}` : null,
            m.file_modified_at ? `file dated ${when(m.file_modified_at)}` : null,
            m.latitude !== null && m.longitude !== null
              ? `location ${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)} (± ${Math.round(m.accuracy_m ?? 0)} m)`
              : "no location from the tablet",
          ].filter(Boolean);
          return (
            <li key={p.id}>
              Photo {n}: {parts.join(" · ")}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One proof other than a photo. */
function ProofView({ proof }) {
  const label = PROOF_KINDS[proof.kind] || proof.kind;
  if ((proof.kind === "video" || proof.kind === "audio") && proof.url) {
    return (
      <figure style={{ margin: 0 }}>
        <figcaption className="hy-small" style={{ fontWeight: 600 }}>
          {label}
        </figcaption>
        <PrivateMedia kind={proof.kind} src={proof.url} />
      </figure>
    );
  }
  if (proof.kind === "file" && proof.url) {
    return (
      <p className="hy-small">
        <strong>{label}: </strong>
        <DownloadLink path={proof.url} name={proof.file_name}>
          Download {proof.file_name || label}
        </DownloadLink>
        <span className="hy-muted"> · {sizeText(proof.size_bytes)}</span>
      </p>
    );
  }
  if (proof.latitude === null || proof.longitude === null || proof.latitude === undefined) return null;
  const lat = proof.latitude.toFixed(5);
  const lng = proof.longitude.toFixed(5);
  const d = 0.002;
  const bbox = [proof.longitude - d, proof.latitude - d, proof.longitude + d, proof.latitude + d].join(",");
  return (
    <div className="hy-cl-sub">
      <div className="hy-cl-inline hy-small">
        <strong>{label}</strong>
        <span className="hy-muted">
          {lat}, {lng}
        </span>
        {proof.distance_m !== null && proof.distance_m !== undefined && (
          <span className="hy-muted">· {Math.round(proof.distance_m)} m from the venue</span>
        )}
        {proof.within_fence === false && <Badge tone="amber">Outside the geo-fence</Badge>}
        {proof.within_fence === true && <Badge tone="green">Inside the geo-fence</Badge>}
      </div>
      <iframe
        title="Map of the shared location"
        className="hy-cl-map"
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${enc(bbox)}&layer=mapnik&marker=${lat}%2C${lng}`}
      />
      <p className="hy-muted hy-cl-xs">
        Map ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
      </p>
      <a
        className="hy-small"
        style={{ color: "var(--hy-brand)", fontWeight: 600 }}
        href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`}
        target="_blank"
        rel="noreferrer"
      >
        Open in OpenStreetMap
      </a>
    </div>
  );
}

export function ItemProofs({ item, label = true }) {
  if (!item.proofs?.length) return null;
  return (
    <div className="hy-cl-sub">
      {label && <span className="hy-cl-sub-label">Proof</span>}
      <ul className="hy-list" aria-label={`Proof of ${item.text?.en}`}>
        {item.proofs.map((p) => (
          <li key={p.id} style={{ marginBottom: 8 }}>
            <ProofView proof={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ItemReferences({ item, label = true }) {
  if (!item.references?.length) return null;
  return (
    <div className="hy-cl-sub">
      {label && <span className="hy-cl-sub-label">References</span>}
      <ul className="hy-cl-inline hy-list" aria-label={`References of ${item.text?.en}`}>
        {item.references.map((r, i) => (
          <li key={r.id}>
            {r.kind === "note" || !r.url ? (
              <span className="hy-cl-ref">{r.note_text}</span>
            ) : (
              <span className="hy-cl-ref">
                <DownloadLink path={r.url} name={r.file_name}>
                  {`${REFERENCE_KINDS[r.kind] || r.kind} ${i + 1}${r.file_name ? ` · ${r.file_name}` : ""}`}
                </DownloadLink>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

