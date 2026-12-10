// Hygiene → Settings → Registers (port of HygieneTrack's Settings → Registers).
// Per venue, one tab per register an FDA inspector asks for: suppliers,
// purchases and batches, complaints, training, frying oil and RUCO, additives,
// equipment, each tab showing how many entries need attention. Food
// businesses only. URL: ?section=settings&page=registers&tab=oil&property=<id>
// (&new=1 opens the tab's add form).
import React, { useCallback, useState } from "react";
import { PageHead, useLoad, useProperties, Loading, ErrorBox, Empty } from "../common";
import { registersApi } from "./shared";
import SuppliersTab from "./SuppliersTab";
import BatchesTab from "./BatchesTab";
import ComplaintsTab from "./ComplaintsTab";
import TrainingTab from "./TrainingTab";
import OilTab from "./OilTab";
import AdditivesTab from "./AdditivesTab";
import EquipmentTab from "./EquipmentTab";
import "./registers.css";

const TABS = [
  { id: "suppliers", label: "Suppliers", Component: SuppliersTab },
  { id: "batches", label: "Purchases & batches", Component: BatchesTab },
  { id: "complaints", label: "Complaints", Component: ComplaintsTab },
  { id: "training", label: "Training", Component: TrainingTab },
  { id: "oil", label: "Frying oil & RUCO", Component: OilTab },
  { id: "additives", label: "Additives", Component: AdditivesTab },
  { id: "equipment", label: "Equipment", Component: EquipmentTab },
];

/**
 * How many entries of each register need attention (a complaint counts while
 * it is not closed; frying oil counts handovers past 7 days and oil over the
 * TPC limit).
 */
export function attentionOf(a) {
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

function PropertyRegisters({ propertyId, tab, onTab, openAdd, go }) {
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const alerts = useLoad(() => registersApi.list(propertyId, "alerts"), [propertyId, version]);
  const counts = attentionOf(alerts.data);
  const current = TABS.find((t) => t.id === tab) || TABS[0];
  const { Component } = current;
  return (
    <>
      <div className="hy-set-tabs" role="tablist" aria-label="Registers">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === current.id}
            className={`hy-set-tab ${t.id === current.id ? "is-active" : ""}`}
            onClick={() => onTab(t.id)}
          >
            {counts[t.id] > 0 ? `${t.label} (${counts[t.id]})` : t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={current.label}>
        <Component
          key={`${propertyId}-${current.id}`}
          propertyId={propertyId}
          canEdit
          version={version}
          changed={changed}
          openAdd={openAdd}
          go={go}
        />
      </div>
    </>
  );
}

export default function RegistersSettings({ go, params, open, back }) {
  const properties = useProperties();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "suppliers";
  const wanted = params.get("property") || "";
  const openAdd = params.get("new") === "1";
  const nav = (extra) => {
    const next = { tab, ...(wanted ? { property: wanted } : {}), ...extra };
    Object.keys(next).forEach((k) => next[k] === "" && delete next[k]);
    open("registers", next);
  };

  const head = <PageHead title="Registers" onBack={back} backLabel="Settings" />;
  let body;
  if (properties.loading && !properties.data) body = <Loading />;
  else if (properties.error && !properties.data) body = <ErrorBox error={properties.error} onRetry={properties.reload} />;
  else {
    const list = properties.data || [];
    const propertyId = (list.some((p) => p.id === wanted) ? wanted : list[0]?.id) || null;
    body = (
      <>
        <p className="hy-set-reg-intro">
          The registers an FDA inspector asks for: suppliers, purchases and batches, complaints, training, frying oil, additives and equipment. Entries are kept: deactivate or archive one instead of deleting it.
        </p>
        {list.length > 1 ? (
          <div className="hy-field" style={{ maxWidth: 420 }}>
            <label className="hy-label" htmlFor="registers-property">Venue</label>
            <select
              id="registers-property"
              className="hy-select"
              value={propertyId || ""}
              onChange={(e) => nav({ property: e.target.value })}
            >
              {list.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        ) : null}
        {propertyId === null ? (
          <Empty title="No venue yet" action={<button type="button" className="hy-btn" onClick={() => go("properties")}>Add a venue</button>}>
            Add a venue first.
          </Empty>
        ) : (
          <PropertyRegisters
            key={propertyId}
            propertyId={propertyId}
            tab={tab}
            onTab={(t) => nav({ tab: t, new: "" })}
            openAdd={openAdd}
            go={go}
          />
        )}
      </>
    );
  }
  return (
    <div className="hy-set-reg">
      {head}
      {body}
    </div>
  );
}
