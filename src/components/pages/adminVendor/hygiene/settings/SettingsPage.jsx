// Hygiene → Settings. HygieneTrack's owner settings, inside HappyWedz. The
// inner page is in the URL (?section=settings&page=escalation) so the browser
// back button and shared links work. Team / managers live under Staff, and
// billing / delete account are handled by HappyWedz itself, so they are not here.
import React from "react";
import WhatsappSettings from "./WhatsappSettings";
import EscalationSettings from "./EscalationSettings";
import NotificationsSettings from "./NotificationsSettings";
import MyNotifications from "./MyNotifications";
import RetentionSettings from "./RetentionSettings";
import AuditLog from "./AuditLog";
import Troubleshooting from "./Troubleshooting";
import SelfAudit from "./SelfAudit";
import KitchenTablets from "./KitchenTablets";
import RegistersSettings from "./registers/RegistersSettings";
import DocumentsSettings from "./fssai/DocumentsSettings";
import InspectionsSettings from "./fssai/InspectionsSettings";
import InspectionDetail from "./fssai/InspectionDetail";
import "./settings.css";

function Glyph({ children }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const ICONS = {
  whatsapp: (
    <Glyph>
      <path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4.1A8 8 0 1 1 20 12z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5" />
    </Glyph>
  ),
  escalation: (
    <Glyph>
      <path d="M12 3v12" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 21h14" />
    </Glyph>
  ),
  notifications: (
    <Glyph>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <path d="M10.3 20a2 2 0 0 0 3.4 0" />
    </Glyph>
  ),
  "my-notifications": (
    <Glyph>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Glyph>
  ),
  documents: (
    <Glyph>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="m9 15 2 2 4-4" />
    </Glyph>
  ),
  inspections: (
    <Glyph>
      <path d="M12 3 4 6v6c0 5 3.4 8.2 8 9 4.6-.8 8-4 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </Glyph>
  ),
  registers: (
    <Glyph>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M5 17a3 3 0 0 1 3-3h11" />
      <path d="M9 8h6" />
    </Glyph>
  ),
  "self-audit": (
    <Glyph>
      <path d="M3.5 18a9 9 0 1 1 17 0" />
      <path d="m12 14 4-4" />
      <circle cx="12" cy="14" r="1.2" />
    </Glyph>
  ),
  "kitchen-tablets": (
    <Glyph>
      <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </Glyph>
  ),
  "audit-log": (
    <Glyph>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Glyph>
  ),
  retention: (
    <Glyph>
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
      <path d="M10 13h4" />
    </Glyph>
  ),
  troubleshooting: (
    <Glyph>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14" />
      <path d="M12 17h.01" />
    </Glyph>
  ),
};

const GROUPS = [
  {
    title: "WhatsApp",
    items: [
      { id: "whatsapp", title: "WhatsApp", body: "Your Wapzio account, the webhook address and the message templates.", Component: WhatsappSettings },
    ],
  },
  {
    title: "Alerts and notifications",
    items: [
      { id: "escalation", title: "Escalation rules", body: "Reminders, who is told when a checklist is late, and critical alerts.", Component: EscalationSettings },
      { id: "notifications", title: "Notifications", body: "The daily summary of each venue (time and who receives it) and the submission summaries.", Component: NotificationsSettings },
      { id: "my-notifications", title: "My notifications", body: "How you receive the submission and daily summaries: WhatsApp, in the app, email.", Component: MyNotifications },
    ],
  },
  {
    title: "FSSAI compliance",
    items: [
      { id: "documents", title: "Licence & documents", body: "The FSSAI licence, water test, pest contract and other dated documents, with their due dates.", Component: DocumentsSettings },
      { id: "inspections", title: "Inspections & notices", body: "FDA visits, Improvement Notices with their deficiencies and deadline, re-inspection and food samples.", Component: InspectionsSettings },
      { id: "registers", title: "Registers", body: "Suppliers, purchases and batches, complaints, training, frying oil and RUCO, additives and equipment: the registers an FDA inspector asks for.", Component: RegistersSettings },
      { id: "self-audit", title: "FSSAI self-audit", body: "Your FSSAI inspection grade before the officer comes: the 47 questions answered from your records, what to fix first.", Component: SelfAudit },
      { id: "kitchen-tablets", title: "Kitchen tablets", body: "Shared tablets in the kitchen where staff sign in with a PIN.", Component: KitchenTablets },
    ],
  },
  {
    title: "Data",
    items: [
      { id: "audit-log", title: "Audit log", body: "Who did what and when: search, filter and download it.", Component: AuditLog },
      { id: "retention", title: "Retention", body: "How long photos and files sent on WhatsApp are kept.", Component: RetentionSettings },
      { id: "troubleshooting", title: "Troubleshooting", body: "Common problems, their causes and how to fix them.", Component: Troubleshooting },
    ],
  },
];

const PAGES = Object.fromEntries(GROUPS.flatMap((g) => g.items).map((i) => [i.id, i]));
// Pages reached from another page, not from the menu.
PAGES["inspection"] = { id: "inspection", Component: InspectionDetail, parent: "inspections" };

export default function SettingsPage({ go, params, status }) {
  const pageId = params.get("page") || "";
  const page = PAGES[pageId];

  /** Open another settings page: open("escalation") or open("inspection", { id }). */
  const open = (id, extra = {}) => (id ? go("settings", { page: id, ...extra }) : go("settings"));

  if (page) {
    const { Component } = page;
    return (
      <div className="hy-set">
        <Component
          go={go}
          params={params}
          status={status}
          open={open}
          back={() => open(page.parent || "")}
        />
      </div>
    );
  }

  return (
    <div className="hy-set">
      {GROUPS.map((g) => (
        <section key={g.title} className="hy-set-group" aria-label={g.title}>
          <h2 className="hy-set-group-title">{g.title}</h2>
          <ul className="hy-set-menu">
            {g.items.map((i) => (
              <li key={i.id}>
                <button type="button" className="hy-set-menu-item" onClick={() => open(i.id)}>
                  <span className="hy-set-menu-icon">{ICONS[i.id]}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="hy-set-menu-title">{i.title}</span>
                    <span className="hy-set-menu-body">{i.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="hy-muted hy-small">
        Your staff and managers are under <button type="button" className="hy-link" onClick={() => go("people")}>Staff</button>.
        Your plan and payments are in your HappyWedz subscription.
      </p>
    </div>
  );
}
