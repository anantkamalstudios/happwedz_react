import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { CheckCircle, HardDrive, Upload } from "lucide-react";
import { toast } from "react-toastify";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./tokens-sharing.css";
import SectionHead from "./SectionHead";
import LimitButton from "./LimitButton";
import UploadModal from "./UploadModal";
import StatusChip from "../shared/StatusChip";
import { CodeListPager, CodeListToolbar, useCodeList } from "./CodeListControls";
import {
  CODE_STATUS_LABEL,
  CODE_STATUS_TONE,
  codeStatus,
  eventName,
  formatDay,
  formatStorage,
  plural,
  storageLine,
} from "./momentsFormat";

/**
 * Upload media. The form lives in a modal (UploadModal), opened by the button
 * in the header or by "Upload" on one access code. The page itself only lists
 * where photos can go: the access codes, ten at a time, active ones first, with
 * a search box, so it stays the same length however many codes there are.
 */
const UploadMedia = ({ initialParams, onNavigate }) => {
  const { vendor } = useSelector((state) => state.vendorAuth);
  const [tokens, setTokens] = useState([]);
  const [events, setEvents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [quota, setQuota] = useState(null);
  const [modal, setModal] = useState(null); // null, or { eventId?, token? }
  const [lastUpload, setLastUpload] = useState(null);

  const eventsById = useMemo(() => new Map(events.map((e) => [Number(e.id), e])), [events]);
  const list = useCodeList(tokens, eventsById, { defaultStatus: "active" });

  const fetchAll = () => {
    axiosInstance.get("/events").then((r) => r.data?.success && setEvents(r.data.events || [])).catch(() => toast.error("We couldn't load your events"));
    axiosInstance.get("/vendor/dashboard/analytics").then((r) => r.data?.success && setAnalytics(r.data)).catch(() => null);
    axiosInstance.get("/vendor/me/moments-quota").then((r) => r.data?.success && setQuota(r.data)).catch(() => null);
    if (vendor?.id) {
      axiosInstance
        .get(`/token/vendor/${vendor.id}`)
        .then((r) => r.data?.success && setTokens(r.data.tokens || []))
        .catch(() => toast.error("We couldn't load your access codes"));
    }
  };

  useEffect(fetchAll, [vendor?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arrived from an event's "Upload" button: open the form for that event.
  useEffect(() => {
    if (initialParams?.eventId) setModal({ eventId: initialParams.eventId });
  }, [initialParams]);

  const pkg = analytics?.package;
  const viewPlans = onNavigate ? () => onNavigate("packages-storage") : undefined;

  return (
    <div className="tokens-container">
      <SectionHead
        title="Upload media"
        sub="Add photos and videos to an event's album. They are shared through the event's access code."
        actions={
          <LimitButton quota={quota} limitKey="mediaFiles" onClick={() => setModal({})} onViewPlans={viewPlans}>
            <Upload size={16} aria-hidden="true" />
            Upload photos
          </LimitButton>
        }
      />

      {pkg && (
        <p className="mp-storage-line">
          <HardDrive size={16} aria-hidden="true" />
          <span>
            <strong>{storageLine(pkg.usedMB, pkg.limitMB)}</strong> storage used
            {quota?.quotas?.mediaFiles && !quota.quotas.mediaFiles.unlimited && (
              <>
                {" · "}
                {plural(quota.quotas.mediaFiles.used, "file")} of{" "}
                {Number(quota.quotas.mediaFiles.limit).toLocaleString("en-IN")}
              </>
            )}
          </span>
        </p>
      )}

      {lastUpload && (
        <div className="mp-success-line" role="status">
          <CheckCircle size={16} aria-hidden="true" />
          Uploaded {plural(lastUpload.count, "file")} ({formatStorage(lastUpload.sizeMB)}).
          {onNavigate && (
            <button type="button" className="mp-link-btn" onClick={() => onNavigate("galleries")}>
              See them in Galleries
            </button>
          )}
        </div>
      )}

      <div className="table-card">
        <div className="mp-card-head">
          <h3 className="mp-card-title">Where photos can go</h3>
          <p className="mp-section-sub">Each access code belongs to one event. Pick one to upload under it.</p>
        </div>
        <CodeListToolbar list={list} />
        {list.view.total === 0 ? (
          <div className="mp-list-empty">
            {tokens.length === 0 ? (
              <>
                No access codes yet. Photos are filed under a code, so generate one first.{" "}
                {onNavigate && (
                  <button type="button" className="mp-link-btn" onClick={() => onNavigate("tokens-sharing")}>
                    Generate access code
                  </button>
                )}
              </>
            ) : (
              "No access codes match. Try another search or status."
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="mp-code-table">
              <thead>
                <tr>
                  <th scope="col">Access code</th>
                  <th scope="col">Event</th>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                  <th scope="col">Expires</th>
                  <th scope="col"><span className="visually-hidden">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {list.view.items.map((t) => {
                  const status = codeStatus(t);
                  return (
                    <tr key={t.id}>
                      <td><code>{t.token}</code></td>
                      <td>{eventName(t, eventsById)}</td>
                      <td className="mp-cell-muted">{t.type === "public" ? "Public" : "Private"}</td>
                      <td>
                        <StatusChip label={CODE_STATUS_LABEL[status]} tone={CODE_STATUS_TONE[status]} />
                      </td>
                      <td className="mp-cell-muted">{t.expires_at ? formatDay(t.expires_at) : "No expiry"}</td>
                      <td className="mp-cell-action">
                        <button
                          type="button"
                          className="vd-btn vd-btn-outline vd-btn-sm"
                          onClick={() => setModal({ token: t.token })}
                          disabled={status !== "active"}
                          title={status !== "active" ? `This code is ${CODE_STATUS_LABEL[status].toLowerCase()}` : undefined}
                          aria-label={`Upload under ${t.token}`}
                        >
                          <Upload size={14} aria-hidden="true" />
                          Upload
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <CodeListPager list={list} />
      </div>

      <UploadModal
        show={!!modal}
        onHide={() => setModal(null)}
        initial={modal}
        events={events}
        tokens={tokens}
        analytics={analytics}
        quota={quota}
        onNavigate={onNavigate}
        onUploaded={(u) => {
          setLastUpload(u);
          fetchAll();
        }}
      />
    </div>
  );
};

export default UploadMedia;
