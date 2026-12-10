// Reports → Inspector pack: what an FDA food safety officer asks for at a
// venue, on one page (read only): licence and documents, the latest FSSAI
// self-audit score, open Improvement Notices, the registers' alerts and the
// recent submitted checklists, each linked to its page; plus the whole pack
// as one PDF.
// HygieneTrack: GET fssai/properties/:id/documents, GET fssai/properties/:id/inspections,
// GET registers/properties/:id/alerts, GET score/summary, GET runs?tab=submitted&property_id&page&page_size,
// GET fssai/documents/:id/file, GET fssai/notices/:id/pack.pdf, GET fssai/properties/:id/inspector-pack.pdf.
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  useProperties,
  Loading,
  ErrorBox,
  Empty,
  Field,
  DownloadButton,
  fmtDay,
  fmtDateTime,
  errorText,
  readBlobError,
  qs,
} from "../settings/common";
import { RunStatusBadge, Section } from "./reportParts";

const enc = encodeURIComponent;
const RECENT = 10;

const LICENCE_TYPES = { registration: "Registration", state: "State licence", central: "Central licence" };
const LICENCE_STATUSES = { active: "Active", suspended: "Suspended", cancelled: "Cancelled" };
const KINDS = {
  fssai_licence: "FSSAI licence",
  licence_display_photo: "Photo of the displayed licence",
  water_test_report: "Water test report (IS 10500)",
  pest_control_contract: "Pest control contract",
  medical_certificate: "Medical fitness certificate",
  fostac_certificate: "FoSTaC certificate",
  other: "Other document",
};
const DOC_STATES = { valid: ["Valid", "hy-badge-green"], due_soon: ["Due soon", "hy-badge-amber"], overdue: ["Overdue", "hy-badge-red"] };
const REGISTER_TABS = [
  ["suppliers", "Suppliers"],
  ["batches", "Purchases & batches"],
  ["complaints", "Complaints"],
  ["training", "Training"],
  ["oil", "Frying oil & RUCO"],
  ["additives", "Additives"],
  ["equipment", "Equipment"],
];

/** How many entries of each register need attention (HygieneTrack's own rule). */
function attentionOf(a) {
  return {
    suppliers: a ? a.suppliers.due_soon + a.suppliers.overdue + a.suppliers.no_licence : 0,
    batches: a ? a.batches.expiring + a.batches.expired : 0,
    complaints: a ? a.complaints.open : 0,
    training: a ? a.training.untrained_food_handlers : 0,
    oil: a ? a.oil.handover_overdue + a.oil.over_limit : 0,
    additives: 0,
    equipment: a ? a.equipment.due_soon + a.equipment.overdue : 0,
  };
}

/** The areas of the pack, each opening its records. */
const AREAS = [
  ["Licence & documents", "FSSAI licence or registration, photo of the displayed licence, water test, pest contract.", "settings", { page: "documents" }, true],
  ["Temperature logs", "Fridge, freezer and hot-holding readings against the limits.", "reports", { tab: "logs", category: "temperature" }, true],
  ["Process logs", "Receiving, thawing, cooking, cooling, reheating, holding and transport.", "reports", { tab: "logs", category: "cooking" }, true],
  ["Cleaning & sanitation", "Cleaning checklists with photos, missed and late tasks.", "reports", { tab: "logs", category: "cleaning" }, true],
  ["Water reports", "IS 10500 lab reports, test dates and tank cleaning.", "reports", { tab: "logs", category: "water" }, true],
  ["Pest control", "Contractor visits, pest checks and sightings.", "reports", { tab: "logs", category: "pest" }, true],
  ["Staff health & training", "Medical fitness certificates, training attendance, FoSTaC.", "settings", { page: "registers", tab: "training" }, true],
  ["Complaints & actions", "Complaints, root causes and corrective actions with their closure.", "settings", { page: "registers", tab: "complaints" }, true],
  ["Full edit history", "Who created, changed or approved each record, and when.", "settings", { page: "audit-log" }, false],
];

/** A small loader for one card: loading / error / body. */
function Part({ q, children }) {
  if (q.loading && q.data === undefined) return <p className="hy-muted hy-small" style={{ margin: 0 }}>Loading…</p>;
  if (q.error && q.data === undefined) {
    return (
      <p className="hy-small" style={{ margin: 0, color: "var(--hy-red)" }}>
        {errorText(q.error)}{" "}
        <button type="button" className="hy-link" onClick={() => q.reload()}>Try again</button>
      </p>
    );
  }
  return children(q.data);
}

function OpenLink({ onClick, children = "Open →" }) {
  return <button type="button" className="hy-link hy-small" onClick={onClick}>{children}</button>;
}

/** Opens a stored file (needs the login header) in a new tab. */
function ViewFile({ path, label }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="hy-link hy-small"
      disabled={busy}
      aria-label={`View file: ${label}`}
      onClick={async () => {
        const win = window.open("", "_blank");
        setBusy(true);
        try {
          const url = await hygieneApi.blobUrl(path);
          if (win) win.location.href = url;
          else window.location.href = url;
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
          if (win) win.close();
          window.alert(errorText(await readBlobError(err), "Could not open the file."));
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Opening…" : "View file"}
    </button>
  );
}

const rowStyle = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: "1px solid var(--hy-line)", fontSize: 14 };

function Pack({ property, go }) {
  const pid = property.id;
  const docs = useLoad(() => hygieneApi.get(`fssai/properties/${enc(pid)}/documents`), [pid]);
  const inspections = useLoad(() => hygieneApi.get(`fssai/properties/${enc(pid)}/inspections`), [pid]);
  const alerts = useLoad(() => hygieneApi.get(`registers/properties/${enc(pid)}/alerts`), [pid]);
  const summary = useLoad(() => hygieneApi.get("score/summary"), []);
  const runs = useLoad(() => hygieneApi.get(`runs${qs({ tab: "submitted", property_id: pid, page: 1, page_size: 50 })}`), [pid]);

  if (docs.data && !docs.data.food_business) {
    return <Empty title="Not a food business">The licence and document vault is for businesses that serve food.</Empty>;
  }
  const open = (section, p) => go(section, p);

  return (
    <>
      <p className="hy-muted hy-small" style={{ margin: "0 0 10px" }}>At {property.name}</p>
      <div className="hy-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))" }}>
        <Section title="Licence and documents" aside={<OpenLink onClick={() => open("settings", { page: "documents", property: pid })} />}>
          <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>Current documents and their state</p>
          <Part q={docs}>
            {(d) => {
              const current = (d.documents || []).filter((x) => x.current);
              return (
                <>
                  <dl className="hy-set-kv" style={{ marginBottom: 8 }}>
                    <dt>Licence type</dt>
                    <dd>{d.property.licence_type ? LICENCE_TYPES[d.property.licence_type] || d.property.licence_type : "Not set"}</dd>
                    <dt>Licence status</dt>
                    <dd>{LICENCE_STATUSES[d.property.licence_status] || d.property.licence_status || "—"}</dd>
                  </dl>
                  {current.length === 0 ? (
                    <p className="hy-muted hy-small" style={{ margin: 0 }}>No FSSAI licence uploaded yet for this venue.</p>
                  ) : (
                    <ul className="hy-list">
                      {current.map((doc) => {
                        const [stLabel, stTone] = DOC_STATES[doc.status.state] || [doc.status.state, ""];
                        const kind = KINDS[doc.kind] || doc.kind;
                        return (
                          <li key={doc.id} style={rowStyle}>
                            <span style={{ flex: "1 1 160px", minWidth: 0, fontWeight: 600 }}>
                              {kind}
                              {doc.number ? <span className="hy-muted" style={{ fontWeight: 400 }}> · {doc.number}</span> : null}
                            </span>
                            <span className={`hy-badge ${stTone}`}>{stLabel}</span>
                            <span className="hy-muted" style={{ fontSize: 12 }}>
                              {doc.status.perpetual
                                ? "Perpetual (issued on or after 1 April 2026)"
                                : doc.status.due_on
                                  ? `due ${fmtDay(doc.status.due_on)}`
                                  : "No expiry date"}
                            </span>
                            <ViewFile path={`fssai/documents/${enc(doc.id)}/file`} label={kind} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              );
            }}
          </Part>
        </Section>

        <Section title="FSSAI score" aside={<OpenLink onClick={() => open("settings", { page: "self-audit", property: pid })} />}>
          <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>The latest self-audit</p>
          <Part q={summary}>
            {(s) => {
              const score = (s?.properties || []).find((p) => p.property_id === pid) || null;
              if (!score?.latest) {
                return (
                  <p className="hy-muted hy-small" style={{ margin: 0 }}>
                    {score?.in_progress_id ? "A self-audit is in progress." : "No self-audit yet. Start one: it fills itself in from your records and logs."}
                  </p>
                );
              }
              const l = score.latest;
              return (
                <div className="hy-small">
                  <p className="hy-stat" style={{ margin: 0 }}>{l.scaled} of {l.set_total}</p>
                  <p style={{ margin: "2px 0", fontWeight: 700, color: l.non_compliance ? "var(--hy-red)" : "var(--hy-green)" }}>
                    {l.non_compliance || !l.grade ? l.label : `${l.grade} · ${l.label}`}
                  </p>
                  <p className="hy-muted" style={{ margin: 0 }}>Self-audit of {fmtDay(l.created_at)}</p>
                  {l.risk_count > 0 ? (
                    <p style={{ margin: "4px 0 0", color: "var(--hy-red)" }}>
                      {l.risk_count} {l.risk_count === 1 ? "question" : "questions"} to fix
                    </p>
                  ) : null}
                </div>
              );
            }}
          </Part>
        </Section>

        <Section title="Inspections and notices" aside={<OpenLink onClick={() => open("settings", { page: "inspections", property: pid })} />}>
          <Part q={inspections}>
            {(ins) => {
              const openNotices = (ins.notices || []).filter((n) => n.status === "open");
              const lastVisit = (ins.visits || [])[0] || null;
              return (
                <>
                  <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>
                    {lastVisit ? `Last inspection ${fmtDay(lastVisit.visited_on)} by ${lastVisit.officer_name}` : "No inspection recorded"}
                  </p>
                  {openNotices.length === 0 ? (
                    <p className="hy-small" style={{ margin: 0, color: "var(--hy-green)", fontWeight: 600 }}>✓ No open Improvement Notice.</p>
                  ) : (
                    <ul className="hy-list">
                      {openNotices.map((n) => (
                        <li key={n.id} style={rowStyle}>
                          <button type="button" className="hy-link" style={{ flex: "1 1 160px", textAlign: "left" }} onClick={() => open("settings", { page: "inspection", id: n.id })}>
                            Improvement Notice {n.notice_number}
                          </button>
                          <span className={`hy-badge ${n.progress?.red ? "hy-badge-red" : "hy-badge-amber"}`}>
                            {n.progress?.fixed ?? 0} of {n.progress?.total ?? 0} fixed
                          </span>
                          <span className="hy-muted" style={{ fontSize: 12 }}>deadline {fmtDay(n.deadline_on)}</span>
                          <DownloadButton className="hy-link hy-small" path={`fssai/notices/${enc(n.id)}/pack.pdf`} name={`re-inspection-pack-${n.notice_number}.pdf`}>
                            Re-inspection pack (PDF)
                          </DownloadButton>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              );
            }}
          </Part>
        </Section>

        <Section title="Registers" aside={<OpenLink onClick={() => open("settings", { page: "registers", property: pid })} />}>
          <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>What needs attention in each register</p>
          <Part q={alerts}>
            {(a) => {
              const counts = attentionOf(a);
              return (
                <ul className="hy-list">
                  {REGISTER_TABS.map(([tab, label]) => (
                    <li key={tab} style={rowStyle}>
                      <button type="button" className="hy-link" style={{ flex: 1, textAlign: "left" }} onClick={() => open("settings", { page: "registers", tab, property: pid })}>
                        {label}
                      </button>
                      {counts[tab] > 0 ? (
                        <span className="hy-badge hy-badge-amber">{counts[tab]} to check</span>
                      ) : (
                        <span className="hy-badge hy-badge-green">Up to date</span>
                      )}
                    </li>
                  ))}
                </ul>
              );
            }}
          </Part>
        </Section>
      </div>

      <Section title="Recent checklists" aside={<OpenLink onClick={() => go("reports")}>Reports and PDFs →</OpenLink>}>
        <Part q={runs}>
          {(r) => {
            const list = (r?.runs || []).slice(0, RECENT);
            return (
              <>
                <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>
                  {r?.total ?? 0} submitted {(r?.total ?? 0) === 1 ? "checklist" : "checklists"}
                </p>
                {list.length === 0 ? (
                  <p className="hy-muted hy-small" style={{ margin: 0 }}>No submitted checklists yet.</p>
                ) : (
                  <ul className="hy-list">
                    {list.map((run) => (
                      <li key={run.id} style={rowStyle}>
                        <button type="button" className="hy-link" style={{ flex: "1 1 160px", textAlign: "left" }} onClick={() => go("checklists", { id: run.id })}>
                          {run.sop_name}
                        </button>
                        <span className="hy-muted" style={{ fontSize: 12 }}>
                          {[run.employee?.full_name, run.submitted_at ? fmtDateTime(run.submitted_at) : null].filter(Boolean).join(" · ")}
                        </span>
                        <RunStatusBadge status={run.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            );
          }}
        </Part>
      </Section>

      <section aria-label="What the pack covers">
        <h3 className="hy-set-h3">What the pack covers</h3>
        <ul className="hy-set-menu">
          {AREAS.map(([title, body, section, p, withProperty]) => (
            <li key={title}>
              <button
                type="button"
                className="hy-set-menu-item"
                onClick={() => go(section, withProperty ? { ...p, property: pid } : p)}
              >
                <span style={{ minWidth: 0 }}>
                  <span className="hy-set-menu-title">{title}</span>
                  <span className="hy-set-menu-body">{body}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function InspectorPack({ params, go }) {
  const props = useProperties();
  const [chosen, setChosen] = useState(params?.get("property") || "");

  if (props.loading && !props.data) return <Loading />;
  if (props.error && !props.data) return <ErrorBox error={props.error} onRetry={props.reload} />;
  const list = props.data || [];
  const property = list.find((p) => p.id === chosen) || list[0] || null;
  if (!property) {
    return (
      <Empty
        title="No venue yet"
        action={<button type="button" className="hy-btn" onClick={() => go("properties")}>Venues &amp; areas</button>}
      >
        Add a venue to see its inspector pack.
      </Empty>
    );
  }

  return (
    <>
      <div className="hy-card">
        <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
          What an FDA food safety officer asks for, on one page: licence and documents, score, notices, registers and recent checklists.
        </p>
        <div className="hy-set-head-row" style={{ alignItems: "flex-end" }}>
          {list.length > 1 ? (
            <div style={{ flex: "1 1 220px", maxWidth: 360 }}>
              <Field label="Venue" htmlFor="insp-prop">
                <select id="insp-prop" className="hy-select" value={property.id} onChange={(e) => setChosen(e.target.value)}>
                  {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            </div>
          ) : null}
          <DownloadButton
            className="hy-btn hy-btn-primary"
            path={`fssai/properties/${enc(property.id)}/inspector-pack.pdf`}
            name={`inspector-pack-${property.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`}
          >
            Download report (PDF)
          </DownloadButton>
        </div>
      </div>
      <Pack key={property.id} property={property} go={go} />
    </>
  );
}
