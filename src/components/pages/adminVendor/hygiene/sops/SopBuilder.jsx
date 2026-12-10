// The SOP builder (HygieneTrack sops/builder-screen.tsx): details (Name, Department, Description, Applies to,
// Expected duration, Requires manager verification); the ordered items with Up / Down, an editor per item with a live
// WhatsApp preview; Save draft; Publish (after confirming: checklists already sent keep their version); version history
// with a read-only view of each version; ranges per property; submission summary; log settings; Duplicate; Archive;
// Delete. Read only for an archived SOP or when HygieneTrack says it may not be changed (can_manage).
import React, { useMemo, useState } from "react";
import { PiArrowDownLight, PiArrowUpLight, PiPencilSimpleLight, PiTrashLight } from "react-icons/pi";
import hygieneApi from "../hygieneApi";
import ItemEditor from "./ItemEditor";
import { useAssignees } from "./AssigneePicker";
import { FoodHandlingSwitch, LogSettings, RangeOverrides, SubmissionSummary } from "./SopSettings";
import {
  blankItem,
  dateTimeText,
  DEPARTMENT_KEYS,
  departmentLabel,
  detailsFrom,
  detailsProblems,
  enc,
  errText,
  fieldErrors,
  itemProblems,
  itemServerErrors,
  MAX_ITEMS,
  newKey,
  plural,
  PROBLEMS,
  statusOf,
  toDetailsInput,
  toItemInput,
  useAction,
  useLoad,
} from "./sopShared";
import {
  Alert,
  BackLink,
  Badge,
  Btn,
  Check,
  ErrorBox,
  ItemFlags,
  Loading,
  ReadOnlyItems,
  Sheet,
  StatusBadge,
  TextArea,
  TextInput,
  Select,
} from "./sopUi";

/** The details fields of the builder and of "New SOP". */
export function DetailsFields({ value, options, errors, disabled, onChange }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const manageable = (propertyId) =>
    options.manage.some(
      (m) => m.property_id === propertyId && (value.department_key == null || m.department_keys.includes(value.department_key))
    );
  const shown = options.properties.filter((p) => manageable(p.id) || value.property_ids.includes(p.id));
  const departmentChoices = DEPARTMENT_KEYS.filter(
    (k) => k === value.department_key || options.manage.some((m) => m.department_keys.includes(k))
  );
  return (
    <div>
      <TextInput label="SOP Name" value={value.name} error={errors.name} maxLength={150} disabled={disabled} onChange={(e) => set({ name: e.target.value })} />
      <Select
        label="Department"
        value={value.department_key || ""}
        error={errors.department_key}
        disabled={disabled}
        onChange={(e) => set({ department_key: e.target.value || null })}
      >
        <option value="">None (Your Own Teams)</option>
        {departmentChoices.map((k) => (
          <option key={k} value={k}>
            {departmentLabel(k)}
          </option>
        ))}
      </Select>
      <TextArea
        label="Description"
        hint="Optional."
        rows={2}
        value={value.description}
        error={errors.description}
        maxLength={1100}
        disabled={disabled}
        onChange={(e) => set({ description: e.target.value })}
      />
      <fieldset className="hy-sop-fieldset">
        <legend className="hy-sop-legend">Applies To</legend>
        {shown.length === 0 ? <p className="hy-muted hy-small">No property where you can add this department's SOPs.</p> : null}
        {shown.map((p) => (
          <label key={p.id} className="hy-sop-check">
            <input
              type="checkbox"
              checked={value.property_ids.includes(p.id)}
              disabled={disabled}
              onChange={(e) =>
                set({
                  property_ids: e.target.checked
                    ? [...new Set([...value.property_ids, p.id])]
                    : value.property_ids.filter((x) => x !== p.id),
                })
              }
            />
            {p.name}
          </label>
        ))}
        {errors.property_ids ? <div className="hy-field-error">{errors.property_ids}</div> : null}
      </fieldset>
      <TextInput
        label="Expected Duration (Minutes)"
        hint="Optional."
        inputMode="numeric"
        value={value.expected_minutes}
        error={errors.expected_minutes}
        disabled={disabled}
        onChange={(e) => set({ expected_minutes: e.target.value })}
      />
      <Check
        label="Requires Manager Verification"
        checked={value.requires_verification}
        disabled={disabled}
        onChange={(on) => set({ requires_verification: on })}
      />
    </div>
  );
}

function VersionSheet({ sopId, version, options, onClose }) {
  const v = useLoad(() => hygieneApi.get(`sops/${enc(sopId)}/versions/${enc(version.id)}`), version.id);
  let body;
  if (v.loading && !v.data) body = <Loading />;
  else if (v.error) body = <ErrorBox error={v.error} onRetry={v.reload} />;
  else if (v.data) {
    const d = v.data;
    const names = d.details.property_ids.map((id) => options.properties.find((p) => p.id === id)?.name).filter(Boolean);
    body = (
      <div>
        <p className="hy-small">
          {d.published_at
            ? `Published ${dateTimeText(d.published_at)} by ${d.published_by?.full_name || "someone"} · ${plural(d.items.length, "item", "items")}`
            : `Not published · ${plural(d.items.length, "item", "items")}`}
        </p>
        <p className="hy-muted hy-small">
          {d.state === "published" ? "Read only: a published version never changes." : "The draft as last saved."}
        </p>
        <dl className="hy-sop-box hy-small" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px" }}>
          <dt className="hy-muted">Name</dt>
          <dd style={{ margin: 0 }}>{d.details.name}</dd>
          <dt className="hy-muted">Department</dt>
          <dd style={{ margin: 0 }}>{d.details.department_key ? departmentLabel(d.details.department_key) : "None (Your Own Teams)"}</dd>
          <dt className="hy-muted">Applies To</dt>
          <dd style={{ margin: 0 }}>{names.length > 0 ? names.join(", ") : "Properties You Cannot See"}</dd>
          {d.details.expected_minutes != null ? (
            <>
              <dt className="hy-muted">Expected Duration</dt>
              <dd style={{ margin: 0 }}>{d.details.expected_minutes} min</dd>
            </>
          ) : null}
          <dt className="hy-muted">Manager Verification</dt>
          <dd style={{ margin: 0 }}>{d.details.requires_verification ? "Yes" : "No"}</dd>
        </dl>
        <ReadOnlyItems items={d.items} />
      </div>
    );
  }
  return (
    <Sheet title={`Version ${version.version_number}`} onClose={onClose}>
      {body}
    </Sheet>
  );
}

function Builder({ detail, options, onDetail, go }) {
  const id = detail.sop.id;
  const save = useAction((body) => hygieneApi.put(`sops/${enc(id)}/draft`, body));
  const publish = useAction(() => hygieneApi.post(`sops/${enc(id)}/publish`, {}));
  const archive = useAction(() => hygieneApi.post(`sops/${enc(id)}/archive`, {}));
  const duplicate = useAction((name) => hygieneApi.post(`sops/${enc(id)}/duplicate`, { name }));
  const remove = useAction(() => hygieneApi.del(`sops/${enc(id)}`));
  const canDelete = !detail.sop.built_in && (detail.can_manage || detail.sop.status === "archived");
  const readOnly = !detail.can_manage;

  const initialDetails = useMemo(() => detailsFrom(detail), [detail]);
  const initialItems = useMemo(() => (detail.working?.items || []).map((i) => ({ ...i, key: i.key || newKey() })), [detail]);
  const [details, setDetails] = useState(initialDetails);
  const [items, setItems] = useState(initialItems);
  const [detailProblems, setDetailProblems] = useState({});
  const [badItems, setBadItems] = useState([]);
  // A save, publish or archive answers with a new page: start again from it.
  const syncKey = `${detail.working?.id || "none"}:${detail.sop.updated_at}:${detail.sop.status}`;
  const [synced, setSynced] = useState(syncKey);
  if (synced !== syncKey) {
    setSynced(syncKey);
    setDetails(initialDetails);
    setItems(initialItems);
    setBadItems([]);
    setDetailProblems({});
  }
  const [editing, setEditing] = useState(null);
  const people = useAssignees(details.property_ids, true);
  const personName = (employeeId) => people.data?.people?.find((x) => x.id === employeeId)?.full_name;
  const savedKeys = new Set((detail.working?.items || []).map((i) => i.key).filter(Boolean));
  const referencesOf = (key) => detail.working?.items.find((i) => i.key === key)?.references;
  const [confirm, setConfirm] = useState(null);
  const [copyName, setCopyName] = useState(`${detail.sop.name} (copy)`);
  const [viewing, setViewing] = useState(null);
  const [notice, setNotice] = useState(null);

  const dirty = JSON.stringify({ details, items }) !== JSON.stringify({ details: initialDetails, items: initialItems });
  const server = itemServerErrors(save.error);
  const allDetailErrors = { ...server.details, ...detailProblems };
  const current = detail.sop.current_version_number;
  const draft = detail.sop.draft_version_number;
  const nextNumber = draft ?? (current ?? 0) + 1;

  const body = () => {
    const found = detailsProblems(details);
    setDetailProblems(found);
    const bad = items.flatMap((item, i) => (Object.keys(itemProblems(item)).length > 0 ? [i] : []));
    setBadItems(bad);
    if (Object.keys(found).length > 0 || bad.length > 0) return null;
    return { ...toDetailsInput(details), items: items.map(toItemInput) };
  };

  const saveDraft = async () => {
    const b = body();
    if (!b) return false;
    const r = await save.run(b);
    if (r.ok) onDetail(r.data);
    return r.ok;
  };

  const onSave = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (await saveDraft()) setNotice("saved");
  };

  const onPublish = async () => {
    setNotice(null);
    if (dirty && !(await saveDraft())) {
      setConfirm(null);
      return;
    }
    const r = await publish.run();
    if (r.ok) {
      onDetail(r.data);
      setConfirm(null);
      setNotice("published");
    }
  };

  const move = (index, by) => {
    const target = index + by;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setItems(next);
  };

  const canPublish = !readOnly && (dirty || draft != null);
  const publishFields = fieldErrors(publish.error);

  return (
    <div>
      {readOnly ? (
        <Alert tone="info">
          {detail.sop.status === "archived"
            ? "This SOP is archived. It is not used for new checklists; its versions stay readable."
            : "You can view this SOP but not change it."}
        </Alert>
      ) : null}
      {!readOnly && current != null && draft == null ? (
        <Alert tone="info">
          Version {current} is in use. Saving a change creates draft version {current + 1}; version {current} stays in use until
          you publish.
        </Alert>
      ) : null}
      {!readOnly && current != null && draft != null ? (
        <Alert tone="info">
          Draft version {draft} is not in use yet. Version {current} stays in use until you publish.
        </Alert>
      ) : null}
      {notice === "saved" && !dirty ? <Alert tone="success">Draft version {nextNumber} saved.</Alert> : null}
      {notice === "published" ? <Alert tone="success">Version {current ?? 1} published. New checklists use it.</Alert> : null}
      {detail.sop.status !== "archived" ? (
        <FoodHandlingSwitch key={`${id}:${detail.sop.food_handling}`} sopId={id} value={!!detail.sop.food_handling} disabled={readOnly} />
      ) : null}

      <form onSubmit={onSave} noValidate>
        <section className="hy-card">
          <h2 className="hy-sop-h2">Details</h2>
          <DetailsFields
            value={details}
            options={options}
            errors={allDetailErrors}
            disabled={readOnly}
            onChange={(v) => {
              setNotice(null);
              setDetails(v);
            }}
          />
        </section>

        <section className="hy-card">
          <div className="hy-sop-inline" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <div>
              <h2 className="hy-sop-h2" style={{ marginBottom: 2 }}>
                {items.length ? `Items (${items.length})` : "Items"}
              </h2>
              {items.length > 0 ? (
                <p className="hy-sop-hint" style={{ margin: 0 }}>
                  {items.filter((x) => x.assignee_employee_id).length} of {items.length} assigned to a person; the rest go to the
                  schedule's person
                </p>
              ) : null}
            </div>
            {!readOnly ? (
              <Btn
                disabled={items.length >= MAX_ITEMS}
                onClick={() => setEditing({ index: items.length, item: blankItem("yes_no", newKey()), isNew: true })}
              >
                + Add Item
              </Btn>
            ) : null}
          </div>
          {badItems.length > 0 ? <Alert>Some items need a change: {badItems.map((i) => i + 1).join(", ")}.</Alert> : null}
          {server.items.size > 0 ? <Alert>Some items need a change: {[...server.items.keys()].map((i) => i + 1).join(", ")}.</Alert> : null}
          {items.length === 0 ? (
            <p className="hy-muted hy-small">{readOnly ? "No items." : "No items yet. Add the first one."}</p>
          ) : (
            <ol className="hy-sop-items" aria-label="Items">
              {items.map((item, i) => {
                const label = item.text.en.trim() || "Item Without Text";
                const needsChange = badItems.includes(i) || server.items.has(i);
                const refCount = referencesOf(item.key)?.length || 0;
                return (
                  <li key={item.key} className={needsChange ? "is-bad" : ""}>
                    <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                      <p className="hy-sop-item-title">
                        <span className="hy-muted">{i + 1}.</span> {label}
                      </p>
                      {item.text.hi ? (
                        <p lang="hi" className="hy-muted hy-small" style={{ margin: 0 }}>
                          {item.text.hi}
                        </p>
                      ) : null}
                      {item.text.mr ? (
                        <p lang="mr" className="hy-muted hy-small" style={{ margin: 0 }}>
                          {item.text.mr}
                        </p>
                      ) : null}
                      <div className="hy-sop-inline" style={{ marginTop: 6 }}>
                        <ItemFlags item={item} />
                        {needsChange ? <Badge tone="red">Needs A Change</Badge> : null}
                      </div>
                      <span className="hy-sop-assigned">
                        {item.assignee_employee_id ? (
                          <Badge tone="green">
                            Assigned: {personName(item.assignee_employee_id) || "someone who no longer works here"}
                          </Badge>
                        ) : (
                          <span className="hy-muted">
                            <Badge>Not Assigned</Badge> goes to the schedule's person
                          </span>
                        )}
                      </span>
                      {refCount > 0 ? <p className="hy-sop-hint">{plural(refCount, "reference", "references")}</p> : null}
                    </div>
                    {!readOnly ? (
                      <div className="hy-sop-row-actions hy-sop-item-tools">
                        <button type="button" className="hy-sop-tool" title="Edit" aria-label={`Edit item ${i + 1}: ${label}`} onClick={() => setEditing({ index: i, item, isNew: false })}>
                          <PiPencilSimpleLight />
                        </button>
                        <button type="button" className="hy-sop-tool" title="Move up" disabled={i === 0} aria-label={`Move item ${i + 1} up: ${label}`} onClick={() => move(i, -1)}>
                          <PiArrowUpLight />
                        </button>
                        <button type="button" className="hy-sop-tool" title="Move down" disabled={i === items.length - 1} aria-label={`Move item ${i + 1} down: ${label}`} onClick={() => move(i, 1)}>
                          <PiArrowDownLight />
                        </button>
                        <button
                          type="button"
                          className="hy-sop-tool is-danger"
                          title="Remove"
                          aria-label={`Remove item ${i + 1}: ${label}`}
                          onClick={() => {
                            setItems(items.filter((x) => x.key !== item.key));
                            setBadItems([]);
                          }}
                        >
                          <PiTrashLight />
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {!readOnly ? (
          <section className="hy-card">
            {save.error && Object.keys(fieldErrors(save.error)).length === 0 ? <Alert>{errText(save.error)}</Alert> : null}
            {publish.error ? <Alert>{publishFields.items || errText(publish.error)}</Alert> : null}
            {dirty ? <p className="hy-muted hy-small">You have changes that are not saved.</p> : null}
            <div className="hy-sop-inline">
              <Btn type="submit" busy={save.busy} disabled={!dirty}>
                Save Draft
              </Btn>
              <Btn variant="primary" disabled={!canPublish || items.length === 0} onClick={() => setConfirm("publish")}>
                Publish
              </Btn>
            </div>
            {confirm === "publish" ? (
              <div className="hy-sop-confirm" role="group">
                <p style={{ fontWeight: 700 }}>Publish version {nextNumber}?</p>
                <p>
                  Version {nextNumber} cannot be changed after publishing; later changes make a new draft. Checklists already sent
                  keep the version they were sent with, and new checklists use version {nextNumber}.
                </p>
                {dirty ? <p>Your unsaved changes are saved first.</p> : null}
                <div className="hy-sop-inline">
                  <Btn variant="primary" busy={publish.busy || save.busy} onClick={onPublish}>
                    Publish Version {nextNumber}
                  </Btn>
                  <Btn onClick={() => setConfirm(null)}>Keep Editing</Btn>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </form>

      <section className="hy-card">
        <h2 className="hy-sop-h2">Version History</h2>
        {detail.versions.length === 0 ? <p className="hy-muted hy-small">No versions yet.</p> : null}
        <ul className="hy-sop-list">
          {detail.versions.map((v) => (
            <li key={v.id} style={{ alignItems: "center" }}>
              <div className="hy-sop-list-main">
                <p className="hy-sop-inline" style={{ fontWeight: 600 }}>
                  Version {v.version_number}
                  {v.state === "draft" ? (
                    <Badge tone="amber">Draft</Badge>
                  ) : (
                    <Badge tone={v.current ? "green" : ""}>{v.current ? "In Use" : "Earlier Version"}</Badge>
                  )}
                </p>
                <p className="hy-muted hy-small">
                  {v.published_at
                    ? `Published ${dateTimeText(v.published_at)} by ${v.published_by?.full_name || "someone"} · ${plural(v.item_count, "item", "items")}`
                    : `Not published · ${plural(v.item_count, "item", "items")}`}
                </p>
              </div>
              <Btn small aria-label={`View version ${v.version_number}`} onClick={() => setViewing(v)}>
                View
              </Btn>
            </li>
          ))}
        </ul>
      </section>

      <RangeOverrides detail={detail} options={options} onDetail={onDetail} />
      <SubmissionSummary sopId={id} />
      {detail.sop.status !== "archived" ? <LogSettings sopId={id} goSop={(sid) => go("sops", { id: sid })} /> : null}

      <section className="hy-card">
        <h2 className="hy-sop-h2">More</h2>
        {duplicate.error ? <Alert>{errText(duplicate.error)}</Alert> : null}
        {archive.error ? <Alert>{errText(archive.error)}</Alert> : null}
        {remove.error ? <Alert>{errText(remove.error)}</Alert> : null}
        <div className="hy-sop-inline">
          {options.can_create ? <Btn onClick={() => setConfirm("duplicate")}>Duplicate</Btn> : null}
          {!readOnly ? <Btn onClick={() => setConfirm("archive")}>Archive</Btn> : null}
          {canDelete ? (
            <Btn variant="danger" onClick={() => setConfirm("delete")}>
              Delete SOP
            </Btn>
          ) : null}
        </div>
        {detail.sop.built_in ? (
          <p className="hy-muted hy-small" style={{ marginTop: 8 }}>
            This SOP came with HygieneTrack's set-up, so it cannot be deleted.
          </p>
        ) : null}
        {confirm === "duplicate" ? (
          <form
            className="hy-sop-confirm"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              if (!copyName.trim()) return;
              const r = await duplicate.run(copyName.trim());
              if (r.ok) go("sops", { id: r.data.sop.id });
            }}
          >
            <p>A new draft SOP with the same details and items.</p>
            <TextInput
              label="Name of the copy"
              value={copyName}
              maxLength={150}
              error={copyName.trim() ? fieldErrors(duplicate.error).name : PROBLEMS.required}
              onChange={(e) => setCopyName(e.target.value)}
            />
            <div className="hy-sop-inline">
              <Btn variant="primary" type="submit" busy={duplicate.busy}>
                Duplicate
              </Btn>
              <Btn onClick={() => setConfirm(null)}>Cancel</Btn>
            </div>
          </form>
        ) : null}
        {confirm === "archive" ? (
          <div className="hy-sop-confirm" role="group">
            <p>Archive {detail.sop.name}? It is no longer used for new checklists. Its versions and reports stay readable.</p>
            <div className="hy-sop-inline">
              <Btn
                variant="danger"
                busy={archive.busy}
                onClick={async () => {
                  const r = await archive.run();
                  if (r.ok) {
                    onDetail(r.data);
                    setConfirm(null);
                  }
                }}
              >
                Archive
              </Btn>
              <Btn onClick={() => setConfirm(null)}>Cancel</Btn>
            </div>
          </div>
        ) : null}
        {confirm === "delete" ? (
          <div className="hy-sop-confirm" role="group">
            <p>
              Delete {detail.sop.name}? Its schedules and the checklists not sent yet are deleted too. Checklists already sent stay
              in your reports. This cannot be undone.
            </p>
            <div className="hy-sop-inline">
              <Btn
                variant="danger"
                busy={remove.busy}
                onClick={async () => {
                  const r = await remove.run();
                  if (r.ok) go("sops");
                }}
              >
                Delete
              </Btn>
              <Btn
                onClick={() => {
                  setConfirm(null);
                  remove.reset();
                }}
              >
                Cancel
              </Btn>
            </div>
          </div>
        ) : null}
      </section>

      {editing ? (
        <ItemEditor
          initial={editing.item}
          isNew={editing.isNew}
          number={editing.index + 1}
          total={editing.isNew ? items.length + 1 : items.length}
          serverErrors={server.items.get(editing.index) || {}}
          assignee={details.property_ids.length > 0 ? { propertyIds: details.property_ids } : undefined}
          references={{
            sopId: id,
            versionId:
              !readOnly && detail.working?.state === "draft" && savedKeys.has(editing.item.key) ? detail.working.id : null,
            items: referencesOf(editing.item.key) || [],
            onDetail,
          }}
          onClose={() => setEditing(null)}
          onApply={(item) => {
            setNotice(null);
            setItems((list) => {
              const next = [...list];
              if (editing.isNew) next.push(item);
              else next[editing.index] = item;
              return next;
            });
            setBadItems((b) => b.filter((i) => i !== editing.index));
            setEditing(null);
          }}
        />
      ) : null}
      {viewing ? <VersionSheet sopId={id} version={viewing} options={options} onClose={() => setViewing(null)} /> : null}
    </div>
  );
}

export default function SopBuilder({ id, go, created }) {
  const sop = useLoad(() => hygieneApi.get(`sops/${enc(id)}`), id);
  const options = useLoad(() => hygieneApi.get("sops/options"), "options");
  const back = <BackLink onClick={() => go("sops")}>SOPs</BackLink>;

  if ((sop.loading && !sop.data) || (options.loading && !options.data)) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (sop.error && statusOf(sop.error) === 404) {
    return (
      <>
        {back}
        <div className="hy-card hy-center">
          <p style={{ fontWeight: 700 }}>SOP not found</p>
          <p className="hy-muted hy-small">This SOP does not exist or is not in your properties.</p>
        </div>
      </>
    );
  }
  if (sop.error || options.error || !sop.data || !options.data) {
    return (
      <>
        {back}
        <ErrorBox
          error={sop.error || options.error}
          onRetry={() => {
            sop.reload();
            options.reload();
          }}
        />
      </>
    );
  }
  const detail = sop.data;
  const s = detail.sop;
  return (
    <div>
      {back}
      <div style={{ marginBottom: 12 }}>
        <h2 className="hy-sop-title">{s.name}</h2>
        <p className="hy-sop-inline hy-small" style={{ margin: 0 }}>
          <StatusBadge status={s.status} />
          {s.current_version_number != null ? <span className="hy-muted">Version {s.current_version_number} In Use</span> : null}
          {s.status !== "draft" && s.draft_version_number != null ? <Badge tone="amber">Unpublished Changes</Badge> : null}
        </p>
      </div>
      {created ? <Alert tone="success">SOP Created And Scheduled</Alert> : null}
      <Builder detail={detail} options={options.data} onDetail={sop.setData} go={go} />
    </div>
  );
}
