// The name shown for each WhatsApp template, in the order they are listed.
const NAMES = {
  kitchenkamal_staff_welcome: "Staff welcome",
  kitchenkamal_checklist_due: "Checklist due",
  kitchenkamal_checklist_reminder: "Checklist reminder",
  kitchenkamal_escalation: "Escalation",
  kitchenkamal_critical_alert: "Critical alert",
  kitchenkamal_submission_summary: "Submission summary",
  kitchenkamal_daily_summary: "Daily summary",
  kitchenkamal_action_assigned: "Corrective action assigned",
  cleanliness_event_booked: "Venue cleaning: event booked",
  cleanliness_clean_now: "Venue cleaning: please clean now",
  cleanliness_photo_missing: "Venue cleaning: photos missing",
  cleanliness_not_clean: "Venue cleaning: not clean",
  cleanliness_final_notice: "Venue cleaning: final notice",
  cleanliness_manager_alert: "Venue cleaning: alert to the venue",
  cleanliness_all_clean: "Venue cleaning: all clean",
};

const plain = (key) => {
  const words = key.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** [key, name] of every template the server lists. One without a name here is still shown. */
export function templateNames(templates) {
  const keys = [...new Set(templates.map((t) => t.key))];
  const order = Object.keys(NAMES);
  const place = (key) => (key in NAMES ? order.indexOf(key) : order.length);
  return keys.sort((a, b) => place(a) - place(b)).map((key) => [key, NAMES[key] || plain(key)]);
}
