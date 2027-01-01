// Fines: pending, approved, cancelled and paid. A fine only counts after the owner's Approve (in the job).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Empty, Loaded, fmtDay, useLoad } from "../settings/common";
import JobSheet from "./JobSheet";
import { rupees } from "./cleaningUtil";

const STATUS = [
  ["pending", "To approve"],
  ["approved", "Approved"],
  ["paid", "Paid"],
  ["cancelled", "Cancelled"],
];

export default function FinesTab({ overview, reload }) {
  const { property } = overview;
  const [status, setStatus] = useState("pending");
  const [openId, setOpenId] = useState(null);
  const q = useLoad(() => hygieneApi.get(`cleaning/properties/${property.id}/fines`, { status }), [property.id, status]);
  return (
    <>
      <div className="hy-set-tabs">
        {STATUS.map(([id, label]) => (
          <button key={id} type="button" className={`hy-set-tab ${id === status ? "is-active" : ""}`} onClick={() => setStatus(id)}>{label}</button>
        ))}
      </div>
      <Loaded q={q}>
        {(fines) =>
          fines.length ? (
            <section className="hy-card">
              {fines.map((f) => (
                <div key={f.id} className="hy-set-item">
                  <div className="hy-set-item-main">
                    <div className="hy-set-item-title">{f.company.name}: {rupees(f.amount_rupees)}</div>
                    <div className="hy-set-item-meta">{f.area} · {fmtDay(f.date)}{f.note ? ` · ${f.note}` : ""}</div>
                  </div>
                  <div className="hy-set-item-side">
                    <button type="button" className="hy-btn hy-btn-sm" onClick={() => setOpenId(f.job_id)}>Open</button>
                  </div>
                </div>
              ))}
            </section>
          ) : (
            <Empty title="No fines here" />
          )
        }
      </Loaded>
      {openId ? (
        <JobSheet
          jobId={openId}
          zone={property.time_zone}
          onClose={() => setOpenId(null)}
          onChanged={() => {
            q.reload(true);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
