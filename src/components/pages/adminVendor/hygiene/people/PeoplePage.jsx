// People (HygieneTrack people/people-screen.tsx + settings/team): two tabs.
//  - Staff: employees and their WhatsApp contacts. Search and filters (property, department, WhatsApp status), 50 per
//    page; add / edit / deactivate in a sheet, CSV import, the welcome message (per person, selected, or everyone
//    "Not invited"). The name opens the person's profile (?id=).
//  - Managers: General Managers, Department Heads and Auditors (team invitations).
// URL params: tab=managers, id=<employee id> (profile), new=1 (opens "Add Employee").
// GET employees/options, GET employees?q&property_id&department_id&whatsapp_status&page&page_size=50.
import React, { useMemo, useState } from "react";
import hygieneApi from "../hygieneApi";
import { WHATSAPP_STATUS_LABELS, WHATSAPP_STATUSES, initialsOf, useDebounced, useLoad } from "../sops/sopShared";
import { Badge, Btn, Empty, ErrorBox, Loading, Pager, Select, TextInput, WhatsappBadge } from "../sops/sopUi";
import EmployeeForm from "./EmployeeForm";
import ImportWizard from "./ImportWizard";
import Profile from "./Profile";
import TeamTab from "./TeamTab";
import { BulkWelcome, WelcomeButton, WelcomeNotice, WelcomeResultView, WhatsappDetail, useWelcomeReadiness, welcomeAction } from "./Welcome";
import "./people.css";

const PAGE_SIZE = 50;
const EMPTY_FILTERS = { q: "", property_id: "", department_id: "", whatsapp_status: "", page: 1 };

function EmployeeItem({ employee, options, onOpen, onEdit, welcome }) {
  const selectable = welcome && welcomeAction(employee) !== null;
  const names = (ids, list) =>
    ids
      .map((id) => list.find((x) => x.id === id)?.name)
      .filter(Boolean)
      .join(", ");
  const where = [names(employee.property_ids, options.properties), names(employee.department_ids, options.departments)]
    .filter(Boolean)
    .join(" · ");
  const role = employee.job_title?.name || employee.designation;
  return (
    <li className="hy-ppl-row">
      <div className="hy-ppl-row-main">
        <div className="hy-ppl-person">
          {welcome ? (
            <span className="hy-ppl-select">
              {selectable ? (
                <input
                  type="checkbox"
                  checked={welcome.selected}
                  aria-label={`Select ${employee.full_name}`}
                  onChange={(e) => welcome.onSelect(e.target.checked)}
                />
              ) : null}
            </span>
          ) : null}
          <span className="hy-ppl-avatar" aria-hidden="true">
            {initialsOf(employee.full_name)}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="hy-sop-inline" style={{ gap: 6 }}>
              <button type="button" className="hy-link hy-ppl-name" onClick={onOpen}>
                {employee.full_name}
              </button>
              {onEdit ? (
                <Btn small variant="ghost" aria-label={`Edit ${employee.full_name}`} onClick={onEdit}>
                  Edit
                </Btn>
              ) : null}
              {employee.status === "inactive" ? <Badge>Inactive</Badge> : null}
            </div>
            <div className="hy-small">
              {role ? <>{role} · </> : null}
              <span className="hy-muted">{employee.whatsapp_number}</span>
              {employee.employee_code ? <span className="hy-muted"> · {employee.employee_code}</span> : null}
            </div>
            {where ? <div className="hy-muted hy-small">{where}</div> : null}
          </div>
        </div>
        <div className="hy-ppl-status">
          {employee.channel === "tablet" ? (
            <Badge>Kitchen Tablet</Badge>
          ) : (
            <>
              <WhatsappBadge status={employee.whatsapp_status} />
              <WhatsappDetail employee={employee} />
            </>
          )}
          {welcome ? <WelcomeButton employee={employee} onResult={welcome.onResult} /> : null}
        </div>
      </div>
    </li>
  );
}

function StaffTab({ go, startAdding }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const q = useDebounced(filters.q, 300);
  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (filters.property_id) p.set("property_id", filters.property_id);
    if (filters.department_id) p.set("department_id", filters.department_id);
    if (filters.whatsapp_status) p.set("whatsapp_status", filters.whatsapp_status);
    p.set("page", String(filters.page));
    p.set("page_size", String(PAGE_SIZE));
    return p.toString();
  }, [q, filters.property_id, filters.department_id, filters.whatsapp_status, filters.page]);

  const options = useLoad(() => hygieneApi.get("employees/options"), "emp-options");
  const list = useLoad(() => hygieneApi.get(`employees?${query}`), query);
  const readiness = useWelcomeReadiness();
  const canManage = options.data?.can_manage !== false;
  const ready = canManage && readiness === "ready";
  const [notInvitedKey, setNotInvitedKey] = useState(0);
  const notInvited = useLoad(
    () => hygieneApi.get("employees?whatsapp_status=not_invited&page=1&page_size=1"),
    `not-invited-${notInvitedKey}`,
    ready,
  );
  const [selected, setSelected] = useState([]);
  const [single, setSingle] = useState(null);
  const [sheet, setSheet] = useState(startAdding ? { kind: "add" } : null);

  const refresh = () => {
    list.reload();
    setNotInvitedKey((k) => k + 1);
  };

  if ((options.loading && !options.data) || (list.loading && !list.data)) return <Loading />;
  if (options.error || (list.error && !list.data)) {
    return (
      <ErrorBox
        error={options.error || list.error}
        onRetry={() => {
          if (options.error) options.reload();
          list.reload();
        }}
      />
    );
  }

  const opts = options.data;
  const data = list.data;
  const filtered = Boolean(filters.q.trim() || filters.property_id || filters.department_id || filters.whatsapp_status);
  const departments = opts.departments.filter((d) => !filters.property_id || d.property_id === filters.property_id);
  const multi = opts.properties.length > 1;
  const propertyName = (id) => opts.properties.find((p) => p.id === id)?.name || "";
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
  const to = Math.min(data.total, data.page * data.page_size);
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const names = new Map(data.employees.map((e) => [e.id, e.full_name]));
  const noProperty = opts.properties.length === 0;

  return (
    <div>
      {canManage ? (
        <div className="hy-sop-inline" style={{ marginBottom: 12 }}>
          <Btn variant="primary" disabled={noProperty} onClick={() => setSheet({ kind: "add" })}>
            Add Employee
          </Btn>
          <Btn disabled={noProperty} onClick={() => setSheet({ kind: "import" })}>
            Import From CSV
          </Btn>
        </div>
      ) : (
        <p className="hy-muted hy-small">You can view the people of your departments.</p>
      )}
      {canManage ? <WelcomeNotice readiness={readiness} go={go} /> : null}
      {ready && data.total > 0 ? (
        <BulkWelcome
          selected={selected}
          names={names}
          notInvited={notInvited.data?.total ?? 0}
          onDone={() => {
            setSelected([]);
            setSingle(null);
            refresh();
          }}
        />
      ) : null}
      <div aria-live="polite">{single ? <WelcomeResultView result={single} names={names} /> : null}</div>

      <div className="hy-sop-filters hy-ppl-filters">
        <TextInput
          label="Search"
          type="search"
          hint="Name, designation, employee code or number"
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
        />
        <Select label="Property" value={filters.property_id} onChange={(e) => set({ property_id: e.target.value, department_id: "" })}>
          <option value="">All Properties</option>
          {opts.properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select label="Department" value={filters.department_id} onChange={(e) => set({ department_id: e.target.value })}>
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {multi && !filters.property_id ? `${d.name} · ${propertyName(d.property_id)}` : d.name}
            </option>
          ))}
        </Select>
        <Select label="WhatsApp Status" value={filters.whatsapp_status} onChange={(e) => set({ whatsapp_status: e.target.value })}>
          <option value="">All Statuses</option>
          {WHATSAPP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {WHATSAPP_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>

      {list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : null}

      {data.total === 0 ? (
        filtered ? (
          <Empty title="No One Matches" body="Change the search or the filters." />
        ) : noProperty && canManage ? (
          <Empty
            title="No Property Yet"
            body="Add a property before adding people."
            action={
              <Btn variant="primary" onClick={() => go("properties")}>
                Go To Properties
              </Btn>
            }
          />
        ) : (
          <Empty
            title="No people yet"
            body={
              canManage
                ? "Add your staff one by one or import them from a CSV file."
                : "No one in your departments yet."
            }
          />
        )
      ) : (
        <>
          <p className="hy-muted hy-small" aria-live="polite">
            {from}–{to} of {data.total}
          </p>
          <ul className="hy-card hy-ppl-rows" style={{ opacity: list.loading ? 0.6 : 1 }}>
            {data.employees.map((e) => (
              <EmployeeItem
                key={e.id}
                employee={e}
                options={opts}
                onOpen={() => go("people", { id: e.id })}
                onEdit={canManage ? () => setSheet({ kind: "edit", employee: e }) : null}
                welcome={
                  ready
                    ? {
                        selected: selected.includes(e.id),
                        onSelect: (on) => setSelected((s) => (on ? [...s, e.id] : s.filter((x) => x !== e.id))),
                        onResult: (r) => {
                          setSingle(r);
                          refresh();
                        },
                      }
                    : null
                }
              />
            ))}
          </ul>
          <Pager page={data.page} pages={pages} onPage={(page) => set({ page })} />
        </>
      )}

      {sheet?.kind === "add" && canManage && !noProperty ? (
        <EmployeeForm
          employee={null}
          options={opts}
          onClose={() => setSheet(null)}
          onSaved={() => {
            setSheet(null);
            refresh();
          }}
        />
      ) : null}
      {sheet?.kind === "edit" ? (
        <EmployeeForm
          employee={sheet.employee}
          options={opts}
          onClose={() => setSheet(null)}
          onSaved={() => {
            setSheet(null);
            refresh();
          }}
        />
      ) : null}
      {sheet?.kind === "import" ? <ImportWizard onClose={() => setSheet(null)} onImported={refresh} /> : null}
    </div>
  );
}

export default function PeoplePage({ go, params }) {
  const id = params?.get("id");
  const tab = params?.get("tab") === "managers" ? "managers" : "staff";
  if (id) return <Profile key={id} id={id} go={go} />;
  return (
    <div>
      <div className="hy-sop-tabs" role="tablist" aria-label="People">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "staff"}
          className={`hy-sop-tab ${tab === "staff" ? "is-active" : ""}`}
          onClick={() => go("people")}
        >
          Staff
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "managers"}
          className={`hy-sop-tab ${tab === "managers" ? "is-active" : ""}`}
          onClick={() => go("people", { tab: "managers" })}
        >
          Managers
        </button>
      </div>
      {tab === "managers" ? <TeamTab go={go} /> : <StaffTab go={go} startAdding={params?.get("new") === "1"} />}
    </div>
  );
}
