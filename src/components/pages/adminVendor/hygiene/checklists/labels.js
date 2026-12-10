// Plain-word labels for Checklists, Review, Problems (HygieneTrack "exceptions") and Corrective actions, taken from
// HygieneTrack's own English wording (opspilot-web/messages/en.json). "Property" is a venue and "department" an area
// here, matching the Hygiene section names.

export const RUN_STATUS = {
  scheduled: ["Scheduled", ""],
  sent: ["Sent", ""],
  in_progress: ["In progress", "amber"],
  submitted: ["Submitted", "green"],
  verified: ["Verified", "green"],
  late: ["Late", "red"],
  missed: ["Missed", "red"],
  not_delivered: ["Not delivered", "red"],
  cancelled: ["Cancelled", ""],
};

export const RUN_TABS = [
  ["due_today", "Due today", "No checklists due today"],
  ["in_progress", "In progress", "No checklist in progress"],
  ["late", "Late", "No late or missed checklists"],
  ["submitted", "Submitted", "No submitted checklists"],
  ["to_verify", "To verify", "Nothing to verify"],
];

export const NOT_DELIVERED_REASONS = {
  employee_inactive: "The staff member is inactive.",
  whatsapp_not_invited: "The staff member has not been sent the WhatsApp welcome yet.",
  whatsapp_invited: "The staff member has not confirmed WhatsApp yet (Invited).",
  whatsapp_declined: "The staff member declined WhatsApp messages.",
  whatsapp_unreachable: "The staff member's WhatsApp number could not be reached.",
  whatsapp_opted_out: "The staff member replied STOP (Opted out).",
  whatsapp_not_connected: "WhatsApp is not connected.",
  template_not_approved: "The checklist template is not approved in the staff member's language yet.",
  send_failed: "WhatsApp did not take the message: {detail}",
  assignee_on_leave: "The staff member is on leave that day, so it was not sent. Reassign it or delegate their steps.",
  no_medical_certificate:
    "The staff member is a food handler without a current medical certificate, so it was not sent. Reassign it, or upload the certificate in Staff.",
};

/** "send_failed: WAPZIO words" -> the sentence. */
export function notDeliveredText(reason) {
  if (!reason) return "";
  const [head, ...rest] = String(reason).split(": ");
  const text = NOT_DELIVERED_REASONS[head];
  if (!text) return reason;
  return text.replace("{detail}", rest.join(": "));
}

export const ITEM_TYPES = {
  yes_no: "Yes/No",
  done_not_done: "Done/Not done",
  number: "Number",
  temperature: "Temperature",
  text: "Text",
  photo: "Photo",
  photos: "Photos",
  multiple_choice: "Multiple choice",
  acknowledgement: "Acknowledgement",
};

export const ITEM_RESULTS = {
  passed: ["Passed", "green"],
  failed: ["Failed", "red"],
  out_of_range: ["Out of range", "amber"],
  critical: ["Critical", "red"],
  not_scored: ["Answered", ""],
  skipped: ["Skipped", ""],
};

export const WORKFLOW_LABELS = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", closing: "Closing" };

export const FREQUENCIES = {
  daily: "Daily",
  selected_weekdays: "Selected weekdays",
  shift_based: "Shift-based",
  custom_dates: "Custom dates",
  weekly: "Weekly",
  fortnightly: "Every two weeks",
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
};

export const RUN_AUDIT = {
  created: "Run created",
  due_queued: "Checklist message queued",
  sent: "Checklist message sent",
  started: "Started",
  answer_saved: "Answer saved",
  answer_changed: "Answer changed",
  answer_detail_saved: "Reason or comment saved",
  photo_received: "Photo received",
  item_skipped: "Item skipped",
  back: "Went back to change an answer",
  paused: "Paused",
  submitted: "Submitted",
  late: "Late",
  missed: "Missed",
  not_delivered: "Not delivered",
  cancelled: "Cancelled",
  reminder_queued: "Reminder queued",
  escalated: "Escalated to a manager",
  photo_compressed: "Photo made smaller for storage",
  verified: "Verified",
  returned: "Returned to be done again",
  log_started: "Log started",
  follow_up_created: "Follow-up check created",
  follow_up_skipped: "Follow-up check not created",
  second_reheat_refused: "Second reheat refused",
};

export const MESSAGE_STATUS = {
  queued: "Queued",
  sent: "Sent",
  delivered: "Delivered",
  read: "Read",
  failed: "Failed",
  received: "Received",
};

export const ROLES = {
  owner: "Owner",
  general_manager: "General manager",
  department_head: "Area head",
  auditor: "Auditor",
  employee: "Staff",
};

/** Who did something in an audit trail / history. */
export function actorText(type, name) {
  if (type === "system") return "Automatic";
  if (type === "the_dco") return "THE DCO";
  if (type === "employee") return `${name || "Someone"} (WhatsApp)`;
  return name || "Someone";
}

export const LOG_SOURCES = {
  whatsapp: "By the person on WhatsApp (LOG)",
  web: "By a manager",
  tablet: "On the kitchen tablet",
  follow_up: "Timed follow-up check",
};
export const LOG_LIST_SOURCE = { whatsapp: "Log", web: "Log", tablet: "Log", follow_up: "Follow-up check" };
export const LOG_CLOSED = {
  second_reheat_refused:
    "Refused: this batch was already reheated at the venue in the last 24 hours. High-risk food is reheated only once, so the person was told to discard it and a critical problem was raised.",
  batch_check_failed: "Not sent: an earlier check of this batch was critical, so its later checks stopped.",
};

export const PROOF_KINDS = {
  photo: "Photo",
  video: "Video",
  audio: "Voice note / audio",
  file: "File",
  text: "Text",
  geo_tag: "Location",
  geo_fence: "Location (geo-fence)",
};
export const REFERENCE_KINDS = { photo: "Photo", video: "Video", audio: "Audio", file: "File", note: "Note" };

// Problems (HygieneTrack "exceptions").
export const EXCEPTION_TYPES = {
  failed_item: "Failed item",
  out_of_range: "Out of range",
  late: "Late",
  missed: "Missed",
  not_delivered: "Not delivered",
  incident: "Incident",
  audit_flag: "Flagged by THE DCO",
};
export const EXCEPTION_STATUS = {
  open: ["Open", "amber"],
  acknowledged: ["Acknowledged", ""],
  resolved: ["Resolved", "green"],
};
export const EXCEPTION_SEVERITY = { normal: ["Normal", ""], critical: ["Critical", "red"] };
export const EXCEPTION_STATUS_FILTERS = [
  ["unresolved", "Not resolved"],
  ["open", "Open"],
  ["acknowledged", "Acknowledged"],
  ["resolved", "Resolved"],
  ["all", "All"],
];
export const EXCEPTION_AUDIT = { created: "Problem found", acknowledged: "Acknowledged", resolved: "Resolved" };

/** "Fridge temperature", or "Kitchen opening is late" for a problem about the whole checklist. */
export function exceptionTitle(x) {
  if (x?.item) return x.item.text?.en || "";
  const checklist = x?.run?.sop_name || "";
  if (x?.type === "failed_item" || x?.type === "out_of_range") return checklist;
  if (x?.type === "not_delivered" && x?.run?.status_reason === "no_medical_certificate")
    return `${checklist} is held back: no valid medical fitness certificate`;
  if (x?.type === "not_delivered" && x?.run?.status_reason === "assignee_on_leave")
    return `${checklist} was not given: the person is on leave`;
  switch (x?.type) {
    case "late":
      return `${checklist} is late`;
    case "missed":
      return `${checklist} was missed`;
    case "not_delivered":
      return `${checklist} could not be sent on WhatsApp`;
    case "incident":
      return `Incident: ${checklist}`;
    case "audit_flag":
      return `${checklist}: flagged by THE DCO`;
    default:
      return checklist;
  }
}

// Corrective actions.
export const ACTION_STATUS = {
  open: ["Open", "amber"],
  assigned: ["Assigned", ""],
  in_progress: ["In progress", ""],
  completed: ["Completed", "amber"],
  verified: ["Verified", "green"],
  closed: ["Closed", "green"],
};
export const ACTION_STATUS_FILTERS = [
  ["not_closed", "Not closed"],
  ["open", "Open"],
  ["assigned", "Assigned"],
  ["in_progress", "In progress"],
  ["completed", "Completed"],
  ["verified", "Verified"],
  ["closed", "Closed"],
  ["all", "All"],
];
export const ACTION_EVENTS = {
  created: "Created",
  assigned: "Assigned",
  reassigned: "Reassigned",
  started: "Started",
  taken_saved: "What was done written",
  photo_added: "Photo added",
  completed: "Completed",
  verified: "Verified",
  closed: "Closed",
  due_changed: "Due time changed",
  escalation: "Overdue: told the next manager",
};

// Reminders and escalations.
export const ESCALATION_STEPS = {
  due_soon: "Reminder: still to do",
  now_late: "Reminder: now late",
  not_started: "Reminder: not started yet",
  manual: "Reminder sent by a manager",
  department_head: "Escalated to the area head",
  general_manager: "Escalated to the general manager",
  owner: "Escalated to the owner",
  critical: "Critical alert",
};
export const ESCALATION_CHANNELS = { whatsapp: "WhatsApp", in_app: "In-app" };
export const IN_APP_ONLY = {
  whatsapp_not_active: "In-app only: their login is not linked to an active WhatsApp contact in Staff.",
  whatsapp_not_connected: "In-app only: WhatsApp is not connected.",
  template_not_approved: "In-app only: the WhatsApp template is not approved in their language yet.",
};

export const POWERED_BY = "WhatsApp messaging powered by WAPZIO. The statuses are what WAPZIO reports.";
