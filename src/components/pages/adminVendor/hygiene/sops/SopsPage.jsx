// SOPs (HygieneTrack sops-screen.tsx): the list (search; filters department, status, property; 50 per page), "New SOP"
// (details first, then the builder), "From Library" (ready-made SOPs) and "Quick SOP" (create, publish and schedule in
// one go). ?id=… opens the builder; ?new=1 opens Quick SOP.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import SopBuilder, { DetailsFields } from "./SopBuilder";
import LibraryBrowser from "./LibraryBrowser";
import QuickWizard from "./QuickWizard";
import {
  DEPARTMENT_KEYS,
  departmentLabel,
  detailsProblems,
  errText,
  fieldErrors,
  plural,
  SOP_STATUS_LABELS,
  SOP_STATUSES,
  toDetailsInput,
  useAction,
  useDebounced,
  useLoad,
} from "./sopShared";
import { Alert, Badge, Btn, Empty, ErrorBox, Loading, Pager, Select, Sheet, StatusBadge, TextInput } from "./sopUi";

const PAGE_SIZE = 50;

function NewSopSheet({ options, onClose, onCreated }) {
  const firstKey = options.manage[0]?.department_keys[0] || DEPARTMENT_KEYS[0];
  const [value, setValue] = useState(() => {
    const ids = options.manage.filter((m) => m.department_keys.includes(firstKey)).map((m) => m.property_id);
    return {
      name: "",
      department_key: firstKey,
      description: "",
      property_ids: ids.length === 1 ? ids : [],
      expected_minutes: "",
      requires_verification: false,
    };
  });
  const [problems, setProblems] = useState({});
  const create = useAction((body) => hygieneApi.post("sops", body));
  const server = fieldErrors(create.error);

  const submit = async (e) => {
    e.preventDefault();
    const found = detailsProblems(value);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await create.run({ ...toDetailsInput(value), items: [] });
    if (r.ok) onCreated(r.data.sop.id);
  };

  return (
    <Sheet
      title="New SOP"
      onClose={onClose}
      footer={
        <>
          <Btn variant="primary" type="submit" form="hy-sop-new-form" busy={create.busy}>
            Create And Add Items
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <form id="hy-sop-new-form" onSubmit={submit} noValidate>
        <p className="hy-muted hy-small">Start with the details. You add the items in the next step.</p>
        {create.error && Object.keys(server).length === 0 ? <Alert>{errText(create.error)}</Alert> : null}
        <DetailsFields
          value={value}
          options={options}
          errors={{ ...server, ...problems }}
          disabled={false}
          onChange={(v) => {
            // A new department may fit other properties: keep only those that still fit.
            const fits = (id) =>
              options.manage.some(
                (m) => m.property_id === id && (v.department_key == null || m.department_keys.includes(v.department_key))
              );
            setValue({ ...v, property_ids: v.property_ids.filter(fits) });
          }}
        />
      </form>
    </Sheet>
  );
}

function SopList({ go }) {
  const [filters, setFilters] = useState({ q: "", department_key: "", status: "", property_id: "", page: 1 });
  const q = useDebounced(filters.q, 300);
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (filters.department_key) params.set("department_key", filters.department_key);
  if (filters.status) params.set("status", filters.status);
  if (filters.property_id) params.set("property_id", filters.property_id);
  params.set("page", String(filters.page));
  params.set("page_size", String(PAGE_SIZE));
  const query = params.toString();
  const options = useLoad(() => hygieneApi.get("sops/options"), "options");
  const list = useLoad(() => hygieneApi.get(`sops?${query}`), query);
  const [sheet, setSheet] = useState(null);

  if ((options.loading && !options.data) || (list.loading && !list.data)) return <Loading />;
  if (options.error || (list.error && !list.data)) {
    return (
      <ErrorBox
        error={options.error || list.error}
        onRetry={() => {
          options.reload();
          list.reload();
        }}
      />
    );
  }
  const opts = options.data;
  const data = list.data;
  const filtered = Boolean(filters.q.trim() || filters.department_key || filters.status || filters.property_id);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
  const to = Math.min(data.total, data.page * data.page_size);
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div>
      {opts.can_create ? (
        <div className="hy-sop-actions">
          <Btn variant="primary" onClick={() => setSheet("new")}>
            + New SOP
          </Btn>
          <Btn onClick={() => setSheet("library")}>From Library</Btn>
          <Btn onClick={() => go("sops", { new: "1" })}>Quick SOP</Btn>
        </div>
      ) : null}

      <div className="hy-card">
        <div className="hy-sop-filters" role="search" aria-label="Search and filter SOPs">
          <TextInput label="Search By Name" type="search" maxLength={100} value={filters.q} onChange={(e) => set({ q: e.target.value })} />
          <Select label="Department" value={filters.department_key} onChange={(e) => set({ department_key: e.target.value })}>
            <option value="">All Departments</option>
            {DEPARTMENT_KEYS.map((k) => (
              <option key={k} value={k}>
                {departmentLabel(k)}
              </option>
            ))}
          </Select>
          <Select label="Status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All Statuses</option>
            {SOP_STATUSES.map((s) => (
              <option key={s} value={s}>
                {SOP_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          <Select label="Property" value={filters.property_id} onChange={(e) => set({ property_id: e.target.value })}>
            <option value="">All Properties</option>
            {opts.properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {list.error ? <Alert>{errText(list.error)}</Alert> : null}

      {data.total === 0 ? (
        filtered ? (
          <Empty title="No SOPs Match" body="Try another search or filter." />
        ) : opts.properties.length === 0 ? (
          <Empty
            title="No Property Yet"
            body="SOPs apply to properties. Add a property first."
            action={
              <Btn variant="primary" onClick={() => go("properties")}>
                Go To Venues &amp; Areas
              </Btn>
            }
          />
        ) : (
          <Empty
            title="No SOPs yet"
            body={opts.can_create ? "Copy a ready-made SOP from the library or create a new one." : "No SOPs for your properties yet."}
          />
        )
      ) : (
        <div className="hy-card">
          <p className="hy-muted hy-small" aria-live="polite" style={{ marginTop: 0 }}>
            {from}–{to} of {data.total}
            {list.loading ? " · Loading…" : ""}
          </p>
          <ul className="hy-sop-list">
            {data.sops.map((sop) => {
              const names = sop.property_ids.map((id) => opts.properties.find((p) => p.id === id)?.name).filter(Boolean);
              return (
                <li key={sop.id}>
                  <div className="hy-sop-list-main">
                    <p className="hy-sop-item-title">
                      <button type="button" className="hy-link" style={{ textAlign: "left" }} onClick={() => go("sops", { id: sop.id })}>
                        {sop.name}
                      </button>
                    </p>
                    <p className="hy-small">
                      {sop.department_key ? `${departmentLabel(sop.department_key)} · ` : ""}
                      <span className="hy-muted">{plural(sop.item_count, "item", "items")}</span>
                    </p>
                    {names.length > 0 ? <p className="hy-muted hy-small">{names.join(", ")}</p> : null}
                  </div>
                  <div className="hy-sop-list-side">
                    <StatusBadge status={sop.status} />
                    {sop.current_version_number != null ? <Badge>Version {sop.current_version_number}</Badge> : null}
                    {sop.status === "published" && sop.draft_version_number != null ? <Badge tone="amber">Draft Changes</Badge> : null}
                    {!sop.can_manage && sop.status !== "archived" ? <Badge>View Only</Badge> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pager page={data.page} pages={pages} onPage={(page) => set({ page })} />
        </div>
      )}

      {sheet === "new" ? (
        <NewSopSheet options={opts} onClose={() => setSheet(null)} onCreated={(id) => go("sops", { id })} />
      ) : null}
      {sheet === "library" ? (
        <Sheet title="Ready-Made SOPs" onClose={() => setSheet(null)} wide>
          <p className="hy-muted hy-small">
            Pick an SOP from the starter library and add it as a draft. You can change everything before you publish it.
          </p>
          <LibraryBrowser options={opts} onCopied={(id) => go("sops", { id })} />
        </Sheet>
      ) : null}
    </div>
  );
}

export default function SopsPage({ go, params }) {
  const id = params.get("id");
  if (id) return <SopBuilder key={id} id={id} go={go} created={params.get("created") === "1"} />;
  if (params.get("new") === "1") return <QuickWizard go={go} starter={params.get("starter")} />;
  return <SopList go={go} />;
}
