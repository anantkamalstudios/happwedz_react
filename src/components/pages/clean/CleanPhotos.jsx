// The private photo page a caterer, decorator or cleaning person opens from WhatsApp: /clean/:token. No account.
// It shows only their own work. Built for a phone in one hand: one column, large buttons, three languages.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import NoIndex from "../../common/NoIndex";
import { API_BASE_URL } from "../../../config/constants";
import shrinkPhoto from "../../../utils/shrinkPhoto";
import { LANGUAGES, problemKey, readyAreas, textOf } from "./cleanText";
import "./clean.css";

// Plain axios: this page must never send a login, and never send a person to a login page.
const linkUrl = (token, rest = "") => `${API_BASE_URL.replace(/\/+$/, "")}/cleaning-links/${encodeURIComponent(token)}${rest}`;
const LOCALES = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

function PhotoButtons({ t, busy, has, onFile }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const pick = (source) => (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onFile(file, source);
  };
  if (busy) return <p className="cl-status" role="status">{t("uploading")}</p>;
  return (
    <div className="cl-buttons">
      <button type="button" className={`cl-btn ${has ? "" : "cl-btn-main"}`} onClick={() => camera.current?.click()}>{t("camera")}</button>
      <button type="button" className="cl-btn" onClick={() => gallery.current?.click()}>{t("gallery")}</button>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label={t("camera")} onChange={pick("camera")} />
      <input ref={gallery} type="file" accept="image/*" hidden aria-label={t("gallery")} onChange={pick("gallery")} />
    </div>
  );
}

function View({ t, token, job, task, view, number, upload, uploading, previews }) {
  const title = view.label || (task.views.length > 1 ? t("view", { n: number }) : "");
  const key = (stage) => `${view.id}-${stage}`;
  const canAfter = job.can_finish && !task.closed && !task.checking && ["none", "ready", "again"].includes(view.after);
  const status = { ready: "ready", sent: "sent", clean: "clean", again: "again" }[view.after];
  return (
    <div className="cl-view">
      {title ? <h3>{title}</h3> : null}
      <figure>
        <img src={linkUrl(token, `/samples/${view.id}`)} alt={t("example")} loading="lazy" />
        <figcaption>{t("example")}</figcaption>
      </figure>
      {task.can_add_before && !job.can_finish ? (
        <div className="cl-stage">
          <h4>{t("before")}</h4>
          <p className="cl-muted">{view.before ? `✓ ${t("added")}` : t("beforeHint")}</p>
          {previews[key("before")] ? <img src={previews[key("before")]} alt={t("before")} /> : null}
          <PhotoButtons t={t} has={view.before} busy={uploading === key("before")} onFile={(f, s) => upload(task, view, "before", f, s)} />
        </div>
      ) : null}
      {job.can_finish && !task.closed ? (
        <div className="cl-stage">
          <h4>{t("after")}</h4>
          {status ? <p className={`cl-status is-${view.after}`}>{view.after === "ready" || view.after === "clean" ? "✓ " : ""}{t(status)}</p> : null}
          {previews[key("after")] && view.after !== "again" ? <img src={previews[key("after")]} alt={t("after")} /> : null}
          {canAfter ? <PhotoButtons t={t} has={view.after === "ready"} busy={uploading === key("after")} onFile={(f, s) => upload(task, view, "after", f, s)} /> : null}
        </div>
      ) : null}
    </div>
  );
}

export default function CleanPhotos() {
  const { token } = useParams();
  const [job, setJob] = useState(null);
  const [stopped, setStopped] = useState(null);
  const [language, setLanguage] = useState(null);
  const [message, setMessage] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [sending, setSending] = useState(false);
  const [previews, setPreviews] = useState({});
  const made = useRef([]);

  const t = textOf(language || job?.language || "en");

  /** A refusal that ends the page (finished, cancelled, wrong link) or one sentence above the button. */
  const refuse = useCallback((err, first = false) => {
    const key = problemKey(err);
    if (first || ["completed", "cancelled", "expired", "wrong"].includes(key)) setStopped(key || "failed");
    else setMessage(key ? { key } : { words: err.response.data?.error?.message || err.response.data?.message });
  }, []);

  const load = useCallback(async () => {
    setStopped(null);
    try {
      setJob((await axios.get(linkUrl(token))).data.data);
    } catch (err) {
      refuse(err, true);
    }
  }, [token, refuse]);
  useEffect(() => {
    load();
    const urls = made.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [load]);

  const upload = async (task, view, stage, file, source) => {
    const key = `${view.id}-${stage}`;
    setMessage(null);
    setUploading(key);
    try {
      const photo = await shrinkPhoto(file);
      const query = new URLSearchParams({ task: task.id, spot: view.id, stage, source });
      const res = await axios.post(linkUrl(token, `/photos?${query}`), photo, { headers: { "Content-Type": photo.type || "image/jpeg" } });
      const url = URL.createObjectURL(photo);
      made.current.push(url);
      setPreviews((p) => ({ ...p, [key]: url }));
      setJob(res.data.data);
    } catch (err) {
      refuse(err);
    } finally {
      setUploading(null);
    }
  };

  const send = async () => {
    setMessage(null);
    setSending(true);
    try {
      setJob((await axios.post(linkUrl(token, "/submit"))).data.data);
      window.scrollTo({ top: 0 });
    } catch (err) {
      refuse(err);
    } finally {
      setSending(false);
    }
  };

  const shownLanguage = language || job?.language || "en";
  const languages = (
    <div className="cl-langs" role="group" aria-label="Language">
      {LANGUAGES.map(([id, label]) => (
        <button key={id} type="button" lang={id} aria-pressed={id === shownLanguage} className={id === shownLanguage ? "is-on" : ""} onClick={() => setLanguage(id)}>{label}</button>
      ))}
    </div>
  );

  if (stopped || !job) {
    return (
      <main className="cl-page" lang={shownLanguage}>
        <NoIndex />
        {languages}
        <div className="cl-card cl-center">
          <p>{t(stopped || "loading")}</p>
          {["offline", "failed", "busy"].includes(stopped) ? <button type="button" className="cl-btn cl-btn-main" onClick={load}>{t("retry")}</button> : null}
        </div>
      </main>
    );
  }

  const when = (iso) =>
    new Date(iso).toLocaleString(LOCALES[shownLanguage], { timeZone: job.time_zone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const day = new Date(`${job.date}T00:00:00Z`).toLocaleDateString(LOCALES[shownLanguage], { timeZone: "UTC", day: "numeric", month: "long" });
  const open = job.tasks.filter((x) => !x.closed);
  const allSent = open.length > 0 && open.every((x) => x.checking);
  const ready = readyAreas(job).length;

  return (
    <main className="cl-page" lang={shownLanguage}>
      <NoIndex />
      {languages}
      <header className="cl-card">
        <h1>{job.venue}</h1>
        {job.person ? <p>{t("hello", { name: job.person })}{job.company ? ` (${job.company})` : ""}</p> : null}
        <p>{t(job.kind === "event" ? "event" : "daily", { date: day })}{job.shift ? ` · ${job.shift}` : ""}</p>
        {allSent ? <p className="cl-status is-clean">{t("sentAll")}</p> : <p className="cl-due">{t("cleanBy", { time: when(job.due_at) })}</p>}
        {job.can_finish ? null : <p className="cl-muted">{t("finishFrom", { time: when(job.starts_at) })}</p>}
        <p className="cl-muted">{t("rule")}</p>
      </header>

      {job.tasks.map((task) => (
        <section key={task.id} className="cl-card">
          <h2>{task.area}</h2>
          {task.closed ? <p className={`cl-status ${task.status === "clean" ? "is-clean" : ""}`}>{task.status === "clean" ? `✓ ${t("clean")}` : t("closed")}</p> : null}
          {!task.closed && task.problem ? <p className="cl-status is-again">{t("problem", { problem: task.problem })}</p> : null}
          {!task.closed && task.due_at !== job.due_at ? <p className="cl-due">{t("cleanBy", { time: when(task.due_at) })}</p> : null}
          {!task.closed && task.fine_rupees ? <p className="cl-muted">{t("fine", { amount: `₹${task.fine_rupees.toLocaleString("en-IN")}` })}</p> : null}
          {task.closed
            ? null
            : task.views.map((view, i) => (
                <View key={view.id} t={t} token={token} job={job} task={task} view={view} number={i + 1} upload={upload} uploading={uploading} previews={previews} />
              ))}
        </section>
      ))}

      {message ? <p className="cl-error" role="alert">{message.key ? t(message.key) : message.words || t("failed")}</p> : null}
      {job.can_finish && open.length && !allSent ? (
        <div className="cl-send">
          {ready ? null : <p className="cl-muted">{t("missing")}</p>}
          <button type="button" className="cl-btn cl-btn-main" disabled={!ready || sending || Boolean(uploading)} onClick={send}>{sending ? t("sending") : t("send")}</button>
        </div>
      ) : null}
    </main>
  );
}
