// The WhatsApp welcome on Staff (HygieneTrack people/welcome.tsx): "Send welcome" (one, selected, or everyone "Not
// invited") and "Send again" (Invited, Declined, Unreachable). Possible once WhatsApp is connected and the welcome
// template is approved (GET whatsapp, GET whatsapp/templates); POST whatsapp/welcome.
import React from "react";
import hygieneApi from "../hygieneApi";
import { dateText, errText, useAction, useLoad } from "../sops/sopShared";
import { Alert, Btn } from "../sops/sopUi";

const SKIPPED = {
  inactive: "inactive",
  opted_out: "opted out of WhatsApp messages",
  already_active: "already Active",
  already_queued: "a welcome is already waiting to be sent",
  welcome_not_approved: "the welcome template is not approved in their language",
  tablet_only: "they use the kitchen tablet",
  not_found: "not found",
};

/** "hidden" | "loading" | "not_connected" | "not_approved" | "ready" */
export function useWelcomeReadiness() {
  const connection = useLoad(() => hygieneApi.get("whatsapp"), "wa");
  const connected = connection.data?.connected === true;
  const templates = useLoad(() => hygieneApi.get("whatsapp/templates"), "wa-templates", connected);
  if (connection.error) return "hidden";
  if (connection.loading && !connection.data) return "loading";
  if (!connected) return "not_connected";
  if (templates.loading && !templates.data) return "loading";
  const approved = (templates.data?.templates || []).some((t) => t.key === "kitchenkamal_staff_welcome" && t.status === "approved");
  return approved ? "ready" : "not_approved";
}

/** "send" for Not invited, "again" for Invited / Declined / Unreachable; null otherwise. */
export function welcomeAction(e) {
  if (e.status !== "active") return null;
  if (e.channel === "tablet" || e.whatsapp_number === null) return null;
  if (e.whatsapp_status === "not_invited") return "send";
  if (["invited", "declined", "unreachable"].includes(e.whatsapp_status)) return "again";
  return null;
}

/** The date of an opt-out, or why a person is Unreachable. */
export function WhatsappDetail({ employee }) {
  if (employee.whatsapp_status === "opted_out" && employee.whatsapp_status_at) {
    return <p className="hy-muted" style={{ fontSize: 12, margin: 0 }}>Opted Out On {dateText(employee.whatsapp_status_at)}</p>;
  }
  if (employee.whatsapp_status === "unreachable" && employee.whatsapp_status_reason) {
    return <p style={{ fontSize: 12, margin: 0, color: "var(--hy-red)" }}>Reason: {employee.whatsapp_status_reason}</p>;
  }
  return null;
}

export function WelcomeResultView({ result, names }) {
  const q = result.queued;
  return (
    <Alert tone={q > 0 ? "success" : "info"}>
      <p style={{ margin: 0 }}>
        {q === 0 ? "No welcome message was sent." : q === 1 ? "1 welcome message is on its way." : `${q} welcome messages are on their way.`}
      </p>
      {result.skipped?.length > 0 ? (
        <>
          <p style={{ margin: "6px 0 2px", fontWeight: 700 }}>Left Out</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {result.skipped.map((s) => (
              <li key={s.employee_id}>
                {s.full_name || names.get(s.employee_id) || "Someone"}: {SKIPPED[s.reason] || s.reason}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Alert>
  );
}

export function WelcomeNotice({ readiness, go }) {
  if (readiness !== "not_connected" && readiness !== "not_approved") return null;
  return (
    <Alert tone="info">
      {readiness === "not_connected"
        ? "Connect WhatsApp to send the welcome message."
        : "The welcome template is not approved yet. People get the welcome message once it is."}{" "}
      <button type="button" className="hy-link" onClick={() => go("settings", { page: "whatsapp" })}>
        Go To Settings → WhatsApp
      </button>
    </Alert>
  );
}

export function BulkWelcome({ selected, names, notInvited, onDone }) {
  const send = useAction((body) => hygieneApi.post("whatsapp/welcome", body));
  const run = async (body) => {
    const r = await send.run(body);
    if (r.ok) onDone(r.data);
  };
  if (notInvited === 0 && selected.length === 0 && !send.data && !send.error) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="hy-sop-inline">
        {notInvited > 0 ? (
          <Btn busy={send.busy} onClick={() => run({ all_not_invited: true })}>
            Send Welcome To Everyone Not Invited
          </Btn>
        ) : null}
        {selected.length > 0 ? (
          <Btn busy={send.busy} onClick={() => run({ employee_ids: selected })}>
            Send Welcome To {selected.length} Selected
          </Btn>
        ) : null}
      </div>
      <div aria-live="polite">
        {send.error ? <Alert>{errText(send.error)}</Alert> : null}
        {send.data ? <WelcomeResultView result={send.data} names={names} /> : null}
      </div>
    </div>
  );
}

export function WelcomeButton({ employee, onResult }) {
  const send = useAction(() => hygieneApi.post("whatsapp/welcome", { employee_ids: [employee.id] }));
  const action = welcomeAction(employee);
  if (!action) return null;
  return (
    <>
      <Btn
        small
        variant="ghost"
        busy={send.busy}
        aria-label={
          action === "send" ? `Send the welcome message to ${employee.full_name}` : `Send the welcome message again to ${employee.full_name}`
        }
        onClick={async () => {
          const r = await send.run();
          if (r.ok) onResult(r.data);
        }}
      >
        {action === "send" ? "Send Welcome" : "Send Again"}
      </Btn>
      {send.error ? <span className="hy-field-error">{errText(send.error)}</span> : null}
    </>
  );
}
