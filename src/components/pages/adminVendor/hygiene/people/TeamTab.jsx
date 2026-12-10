// Managers (HygieneTrack Settings → Team, team/team-screen.tsx): members with role and scope, pending invitations
// (send again, cancel), invite a General Manager / Department Head / Auditor, change role and scope, remove.
// GET team, POST team/invitations, POST team/invitations/:id/resend, DELETE team/invitations/:id,
// PATCH team/members/:userId, DELETE team/members/:userId. The bridge signs in as the owner, so the owner's rules apply:
// nobody changes the owner or themselves.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { ROLE_LABELS, dateText, enc, errText, fieldErrors, useAction, useLoad } from "../sops/sopShared";
import { Alert, Btn, Check, Empty, ErrorBox, Loading, Select, TextInput } from "../sops/sopUi";

const INVITABLE = ["general_manager", "department_head", "auditor"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toggle = (list, id, on) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));

function scopeProblems(v) {
  return {
    ...(v.property_ids.length === 0 ? { property_ids: "Choose at least one property." } : {}),
    ...(v.role === "department_head" && v.department_ids.length === 0 ? { department_ids: "Choose at least one department." } : {}),
  };
}

function scopeText(team, ids) {
  if (ids.property_ids.length === 0 && ids.department_ids.length === 0) return "All Properties";
  return [
    ...ids.property_ids.map((id) => team.properties.find((p) => p.id === id)?.name),
    ...ids.department_ids.map((id) => team.departments.find((d) => d.id === id)?.name),
  ]
    .filter(Boolean)
    .join(", ");
}

function ScopeFields({ team, value, onChange, errors }) {
  const departments = team.departments.filter((d) => value.property_ids.includes(d.property_id));
  const propName = (id) => team.properties.find((p) => p.id === id)?.name || "";
  return (
    <>
      <Select
        label="Role"
        value={value.role}
        error={errors.role}
        onChange={(e) => {
          const role = e.target.value;
          onChange({ ...value, role, department_ids: role === "department_head" ? value.department_ids : [] });
        }}
      >
        {INVITABLE.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </Select>
      <fieldset className="hy-ppl-fieldset">
        <legend className="hy-sop-legend">Properties</legend>
        {team.properties.length === 0 ? <p className="hy-muted hy-small">Add a property first.</p> : null}
        {team.properties.map((p) => (
          <Check
            key={p.id}
            label={p.name}
            checked={value.property_ids.includes(p.id)}
            onChange={(on) => {
              const property_ids = toggle(value.property_ids, p.id, on);
              const allowed = new Set(team.departments.filter((d) => property_ids.includes(d.property_id)).map((d) => d.id));
              onChange({ ...value, property_ids, department_ids: value.department_ids.filter((d) => allowed.has(d)) });
            }}
          />
        ))}
        {errors.property_ids ? <div className="hy-field-error">{errors.property_ids}</div> : null}
      </fieldset>
      {value.role === "department_head" ? (
        <fieldset className="hy-ppl-fieldset">
          <legend className="hy-sop-legend">Departments</legend>
          {departments.length === 0 ? <p className="hy-muted hy-small">Choose a property to see its departments.</p> : null}
          {departments.map((d) => (
            <Check
              key={d.id}
              label={team.properties.length > 1 ? `${d.name} · ${propName(d.property_id)}` : d.name}
              checked={value.department_ids.includes(d.id)}
              onChange={(on) => onChange({ ...value, department_ids: toggle(value.department_ids, d.id, on) })}
            />
          ))}
          {errors.department_ids ? <div className="hy-field-error">{errors.department_ids}</div> : null}
        </fieldset>
      ) : null}
    </>
  );
}

function InviteForm({ team, onDone }) {
  const invite = useAction((body) => hygieneApi.post("team/invitations", body));
  const [email, setEmail] = useState("");
  const [scope, setScope] = useState({
    role: "department_head",
    property_ids: team.properties.length === 1 ? [team.properties[0].id] : [],
    department_ids: [],
  });
  const [problems, setProblems] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    const found = { ...scopeProblems(scope) };
    if (!email.trim()) found.email = "Enter an email address.";
    else if (!EMAIL_RE.test(email.trim())) found.email = "Enter a valid email address.";
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await invite.run({ email: email.trim(), ...scope });
    if (r.ok) onDone(true);
  };
  const server = fieldErrors(invite.error);
  const errors = { ...server, ...problems };
  return (
    <form className="hy-card" noValidate onSubmit={submit}>
      <h3 className="hy-sop-h3">Invite Someone</h3>
      {invite.error && Object.keys(server).length === 0 ? <Alert>{errText(invite.error)}</Alert> : null}
      <TextInput label="Email" type="email" autoComplete="off" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
      <ScopeFields team={team} value={scope} onChange={setScope} errors={errors} />
      <div className="hy-sop-inline">
        <Btn variant="primary" type="submit" busy={invite.busy}>
          Send Invitation
        </Btn>
        <Btn onClick={() => onDone(false)}>Cancel</Btn>
      </div>
    </form>
  );
}

function ChangeForm({ team, member, onDone }) {
  const update = useAction((body) => hygieneApi.patch(`team/members/${enc(member.user_id)}`, body));
  const [scope, setScope] = useState({
    role: member.role === "general_manager" || member.role === "auditor" ? member.role : "department_head",
    property_ids: member.property_ids,
    department_ids: member.department_ids,
  });
  const [problems, setProblems] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    const found = scopeProblems(scope);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await update.run(scope);
    if (r.ok) onDone(true);
  };
  const server = fieldErrors(update.error);
  return (
    <form className="hy-ppl-inset" noValidate onSubmit={submit}>
      <h4 className="hy-sop-h3">Change {member.full_name}</h4>
      {update.error && Object.keys(server).length === 0 ? <Alert>{errText(update.error)}</Alert> : null}
      <ScopeFields team={team} value={scope} onChange={setScope} errors={{ ...server, ...problems }} />
      <div className="hy-sop-inline">
        <Btn variant="primary" type="submit" busy={update.busy}>
          Save
        </Btn>
        <Btn onClick={() => onDone(false)}>Cancel</Btn>
      </div>
    </form>
  );
}

function MemberItem({ team, member, onChanged }) {
  const remove = useAction(() => hygieneApi.del(`team/members/${enc(member.user_id)}`));
  const [mode, setMode] = useState("view");
  const manageable = !member.is_me && member.role !== "owner";
  return (
    <li className="hy-ppl-row">
      <div className="hy-ppl-row-main">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700 }}>
            {member.full_name}
            {member.is_me ? <span className="hy-muted" style={{ fontWeight: 400 }}> (You)</span> : null}
          </div>
          <div className="hy-muted hy-small hy-ppl-break">{member.email}</div>
          <div className="hy-small">
            {ROLE_LABELS[member.role] || member.role} · <span className="hy-muted">{scopeText(team, member)}</span>
          </div>
        </div>
        {manageable && mode === "view" ? (
          <div className="hy-sop-inline">
            <Btn small aria-label={`Change ${member.full_name}`} onClick={() => setMode("change")}>
              Change
            </Btn>
            <Btn small aria-label={`Remove ${member.full_name}`} onClick={() => setMode("remove")}>
              Remove
            </Btn>
          </div>
        ) : null}
      </div>
      {mode === "change" ? (
        <ChangeForm
          team={team}
          member={member}
          onDone={(saved) => {
            setMode("view");
            if (saved) onChanged();
          }}
        />
      ) : null}
      {mode === "remove" ? (
        <div className="hy-ppl-inset" role="group" aria-label={`Remove ${member.full_name}`}>
          <p className="hy-small" style={{ marginTop: 0 }}>
            Remove {member.full_name} from your organisation? They are signed out at once.
          </p>
          {remove.error ? <Alert>{errText(remove.error)}</Alert> : null}
          <div className="hy-sop-inline">
            <Btn
              variant="danger"
              busy={remove.busy}
              onClick={async () => {
                const r = await remove.run();
                if (r.ok) onChanged();
              }}
            >
              Remove
            </Btn>
            <Btn onClick={() => setMode("view")}>Keep</Btn>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function InvitationItem({ team, invitation, onChanged }) {
  const resend = useAction(() => hygieneApi.post(`team/invitations/${enc(invitation.id)}/resend`));
  const revoke = useAction(() => hygieneApi.del(`team/invitations/${enc(invitation.id)}`));
  const error = resend.error || revoke.error;
  return (
    <li className="hy-ppl-row">
      <div className="hy-ppl-row-main">
        <div style={{ minWidth: 0 }}>
          <div className="hy-ppl-break" style={{ fontWeight: 700 }}>
            {invitation.email}
          </div>
          <div className="hy-small">
            {ROLE_LABELS[invitation.role] || invitation.role} · <span className="hy-muted">{scopeText(team, invitation)}</span>
          </div>
          <div className="hy-muted hy-small">
            {invitation.expired ? "Expired — send it again or cancel it." : `Link Valid Until ${dateText(invitation.expires_at)}`}
          </div>
          {resend.done && !resend.error ? (
            <div className="hy-sop-ok" role="status">
              A new link was sent.
            </div>
          ) : null}
        </div>
        <div className="hy-sop-inline">
          <Btn
            small
            busy={resend.busy}
            onClick={async () => {
              const r = await resend.run();
              if (r.ok && invitation.expired) onChanged();
            }}
          >
            Send Again
          </Btn>
          <Btn
            small
            busy={revoke.busy}
            aria-label={`Cancel the invitation for ${invitation.email}`}
            onClick={async () => {
              const r = await revoke.run();
              if (r.ok) onChanged();
            }}
          >
            Cancel Invitation
          </Btn>
        </div>
      </div>
      {error ? <Alert>{errText(error)}</Alert> : null}
    </li>
  );
}

export default function TeamTab({ go }) {
  const team = useLoad(() => hygieneApi.get("team"), "team");
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState(false);

  if (team.loading && !team.data) return <Loading />;
  if (team.error && !team.data) return <ErrorBox error={team.error} onRetry={team.reload} />;
  const data = team.data;

  return (
    <div>
      <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
        Managers, department heads and auditors who look after checklists with you. Kitchen and housekeeping staff go in
        the Staff tab.
      </p>
      {invited ? <Alert tone="success">Invitation sent. The link is valid for 7 days.</Alert> : null}
      {data.properties.length === 0 ? (
        <Empty
          title="No Property Yet"
          body="Add your first property before inviting your team."
          action={
            <Btn variant="primary" onClick={() => go("properties")}>
              Add A Property
            </Btn>
          }
        />
      ) : inviting ? (
        <InviteForm
          team={data}
          onDone={(sent) => {
            setInviting(false);
            setInvited(sent);
            if (sent) team.reload();
          }}
        />
      ) : (
        <div style={{ marginBottom: 14 }}>
          <Btn
            variant="primary"
            onClick={() => {
              setInvited(false);
              setInviting(true);
            }}
          >
            Invite Someone
          </Btn>
        </div>
      )}

      <h3 className="hy-sop-h3">Members</h3>
      <ul className="hy-card hy-ppl-rows">
        {data.members.map((m) => (
          <MemberItem key={m.user_id} team={data} member={m} onChanged={team.reload} />
        ))}
      </ul>

      <h3 className="hy-sop-h3">Pending Invitations</h3>
      {data.invitations.length === 0 ? (
        <p className="hy-muted hy-small">No pending invitations.</p>
      ) : (
        <ul className="hy-card hy-ppl-rows">
          {data.invitations.map((i) => (
            <InvitationItem key={i.id} team={data} invitation={i} onChanged={team.reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
