// FSSAI self-audit: the reason behind each automatic answer, in words. The API
// sends { code, values }; these are HygieneTrack's own sentences (score.reasons),
// with a small formatter for their {name}, {n, plural, ...} and {x, select, ...}.

/** Format an ICU-style message: {name}, {n, plural, =0 {..} one {..} other {..}}, {x, select, a {..} other {..}}. */
export function formatMessage(msg, values = {}) {
  let out = "";
  let i = 0;
  while (i < msg.length) {
    const c = msg[i];
    if (c !== "{") {
      out += c;
      i += 1;
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < msg.length; j += 1) {
      if (msg[j] === "{") depth += 1;
      else if (msg[j] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    out += formatArg(msg.slice(i + 1, j), values);
    i = j + 1;
  }
  return out;
}

function options(text) {
  const opts = {};
  let i = 0;
  while (i < text.length) {
    while (i < text.length && /\s/.test(text[i])) i += 1;
    const start = i;
    while (i < text.length && text[i] !== "{" && !/\s/.test(text[i])) i += 1;
    const key = text.slice(start, i);
    while (i < text.length && text[i] !== "{") i += 1;
    if (i >= text.length) break;
    let depth = 0;
    let j = i;
    for (; j < text.length; j += 1) {
      if (text[j] === "{") depth += 1;
      else if (text[j] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    opts[key] = text.slice(i + 1, j);
    i = j + 1;
  }
  return opts;
}

function formatArg(arg, values) {
  const first = arg.indexOf(",");
  if (first < 0) {
    const v = values[arg.trim()];
    return v === undefined || v === null ? "" : String(v);
  }
  const name = arg.slice(0, first).trim();
  const rest = arg.slice(first + 1);
  const second = rest.indexOf(",");
  const type = rest.slice(0, second).trim();
  const opts = options(rest.slice(second + 1));
  const v = values[name];
  if (type === "plural") {
    const n = Number(v);
    const text = opts[`=${n}`] ?? (n === 1 && opts.one !== undefined ? opts.one : opts.other ?? "");
    return formatMessage(text.replace(/#/g, String(n)), values);
  }
  if (type === "select") {
    const text = opts[String(v)] ?? opts.other ?? "";
    return formatMessage(text, values);
  }
  return v === undefined ? "" : String(v);
}

const RECORDS = {
  licence: "FSSAI Licence",
  water_test: "water test report",
  suppliers: "supplier register",
  batches: "procurement register",
  training: "training register",
};

const DATE_KEYS = new Set(["date", "due_on", "last", "from", "to", "tank"]);

export const REASONS = 
{
  "licence_missing": "No FSSAI licence in Licence & documents.",
  "licence_suspended": "The licence is marked {status, select, suspended {suspended} cancelled {cancelled} other {not active}} in Licence & documents.",
  "licence_expired": "The FSSAI licence expired on {due_on}.",
  "display_photo_missing": "Licence {number} is valid, but there is no photo of it displayed.",
  "display_photo_old": "The photo of the displayed licence ({date}) is more than a year old.",
  "licence_ok_perpetual": "Licence {number} is valid (perpetual) and its display photo is current.",
  "licence_ok": "Licence {number} is valid until {due_on} and its display photo is current.",
  "water_test_missing": "No water test report (IS 10500) in Licence & documents.",
  "water_test_old": "Water test report dated {date} is {months, plural, one {# month} other {# months}} old: a test is due every 6 months.",
  "water_tank_not_recorded": "Water test report dated {date} is valid until {due_on}, but no tank cleaning is recorded in the last 6 months.",
  "water_test_ok": "Water test report dated {date} is valid until {due_on}; the tank was cleaned on {tank}.",
  "thermometers_ok": "{count, plural, one {# probe or thermometer} other {# probes or thermometers}} in the equipment register.",
  "no_thermometers": "No probe or thermometer in the equipment register.",
  "suppliers_none": "No approved supplier in the supplier register.",
  "suppliers_unlicensed": "{count} of {total} suppliers have no FSSAI licence number or an expired licence ({names}).",
  "suppliers_ok": "{total, plural, one {# approved supplier} other {# approved suppliers}} with a valid FSSAI licence.",
  "receiving_none": "No delivery recorded from {from} to {to} in the procurement register or the receiving checks.",
  "receiving_ok": "{batches, plural, one {# delivery} other {# deliveries}} in the procurement register ({rejected} rejected) and {checks, plural, one {# receiving check} other {# receiving checks}}.",
  "expired_in_stock": "{count, plural, one {# expired batch is} other {# expired batches are}} still in stock.",
  "expiry_register_ok": "No expired batch among the {count} in stock.",
  "no_oil_records": "No frying oil check or oil change recorded in the period.",
  "oil_used_over_limit": "{count} of {total} oil changes were made with the oil above {limit}% TPC.",
  "oil_changes_ok": "{total, plural, one {# oil change} other {# oil changes}} recorded, none above the TPC limit.",
  "no_equipment": "No equipment in the equipment register.",
  "service_overdue": "{count, plural, one {# piece of equipment is} other {# pieces of equipment are}} overdue for service ({names}).",
  "service_missing": "{count} of {total} pieces of equipment have no service record ({names}).",
  "service_ok": "{total, plural, one {# piece of equipment} other {# pieces of equipment}} serviced, none overdue.",
  "calibration_overdue": "{count, plural, one {# calibration is} other {# calibrations are}} overdue ({names}).",
  "calibration_missing": "{count, plural, one {# probe or thermometer has} other {# probes or thermometers have}} no calibration record ({names}).",
  "calibration_ok": "{count, plural, one {# calibration record} other {# calibration records}}, none overdue.",
  "calibration_logged": "Thermometers and probes calibrated on {last} (half-yearly check).",
  "calibration_none": "No calibration recorded in the equipment register or the half-yearly check.",
  "pest_programme_ok": "Pest control contract valid; the contractor visited on {last}.",
  "pest_no_visits": "Pest control contract valid, but no contractor visit recorded since {from}.",
  "pest_contract_expired": "The contractor visited on {last}, but the pest control contract has expired.",
  "pest_contract_missing": "The contractor visited on {last}, but there is no pest control contract in Licence & documents.",
  "pest_contract_expired_no_visits": "The pest control contract has expired and no contractor visit is recorded.",
  "pest_programme_none": "No pest control contract and no contractor visit recorded.",
  "pest_exception_open": "{count, plural, one {# pest sighting is} other {# pest sightings are}} still open in Exceptions.",
  "no_pest_checks": "No pest check in the period.",
  "pest_sightings": "Pests were seen in {count} of {total} pest checks in the period.",
  "pest_checks_ok": "No pests seen in {total, plural, one {# pest check} other {# pest checks}} (last on {last}).",
  "no_food_handlers": "Nobody at this property is marked as a food handler in People.",
  "medical_missing": "{count} of {total} food handlers have no valid medical certificate ({names}).",
  "vaccination_not_done": "Medical certificates are valid, but the yearly check says the food handlers are not vaccinated.",
  "medical_ok": "{total, plural, one {The food handler has} other {All # food handlers have}} a valid medical certificate.",
  "self_audit_recent": "The last self-audit was completed on {date}.",
  "self_audit_logged": "A self-audit is recorded in the quarterly review of {last}.",
  "self_audit_first": "This is the first self-audit in 12 months: act on its findings.",
  "complaints_empty": "No complaint recorded in the complaints register.",
  "complaints_overdue": "{count} of {total} complaints are still open after 7 days.",
  "complaints_ok": "{total, plural, one {# complaint} other {# complaints}} recorded, {closed} closed, none open for more than 7 days.",
  "training_old": "The last training session was on {last}, more than 12 months ago.",
  "training_none": "No training session in the training register.",
  "training_due": "{count} of {total} food handlers have not been trained in the last 12 months ({names}).",
  "fostac_missing": "Training is up to date, but nobody at this property has a valid FoSTaC certificate.",
  "training_ok": "{sessions, plural, one {# training session} other {# training sessions}} in 12 months, every food handler trained, a FoSTaC-certified supervisor.",
  "retention_short": "Records are kept {months} months; FSSAI asks for at least {minimum}.",
  "no_records": "No checklist was submitted from {from} to {to}.",
  "records_missing": "Checklists are kept, but these records are missing: {missing}.",
  "records_ok": "{runs, plural, one {# checklist} other {# checklists}} submitted in the period, documents and registers kept, records kept {months} months.",
  "no_checks": "No checklist in the period answers this question.",
  "checks_all_missed": "The checks for this question were missed in the period ({missed}).",
  "checks_critical": "{critical} of {total} answers were critical in {runs, plural, one {# check} other {# checks}}.",
  "checks_failed": "{failed} of {total} answers failed in {runs, plural, one {# check} other {# checks}}.",
  "checks_missed": "All {total} answers passed, but {missed, plural, one {# check was} other {# checks were}} missed.",
  "checks_passed": "All {total} answers passed in {runs, plural, one {# check} other {# checks}} (last on {last}).",
  "awaiting_logs": "Answer this yourself until the per-batch logs (cooling, reheating, transport) are kept in the app.",
  "no_rule": "Answer this yourself: the app keeps no records for it.",
  "rule_failed": "The records could not be read: answer this yourself.",
  "notice_open": "Deficiency {item} of Improvement Notice {notice} is still open.",
  "override": "Your Note: {note}",
  "unknown": "Answer this yourself."
}
;

/** A reason ({ code, values }) in words; dates as "12 Dec 2026". */
export function reasonText(reason, dayText) {
  if (!reason) return null;
  const msg = REASONS[reason.code];
  if (!msg) return REASONS.unknown;
  const values = {};
  Object.entries(reason.values || {}).forEach(([k, v]) => {
    if (Array.isArray(v)) values[k] = (k === "missing" ? v.map((m) => RECORDS[m] || m) : v).join(", ");
    else if (DATE_KEYS.has(k) && typeof v === "string") values[k] = dayText(v);
    else values[k] = v;
  });
  return formatMessage(msg, values);
}
