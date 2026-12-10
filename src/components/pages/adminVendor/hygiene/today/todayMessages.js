// Wording copied from HygieneTrack (opspilot-web/messages/en.json) so the Today screen reads the same.
// Generated; edit with care. Placeholders use ICU syntax, formatted by fmt() in todayUtils.js.
const MESSAGES = {
 "dashboard": {
  "allProperties": "All Properties",
  "greeting": {
   "morning": "Good Morning",
   "afternoon": "Good Afternoon",
   "evening": "Good Evening"
  },
  "moreToday": "More For Today",
  "kpis": {
   "todayTasks": "Today's Tasks",
   "of": "/ {total}",
   "missed": "{count} missed",
   "toDo": "{count} still to do",
   "completion": "Completion, {period}",
   "target": "Daily Target: 95 %",
   "up": "{points, plural, one {# pt} other {# pts}} above {previous}",
   "down": "{points, plural, one {# pt} other {# pts}} below {previous}",
   "actions": "Open Corrective Actions",
   "overdue": "{count} overdue",
   "noneOverdue": "None Overdue",
   "exceptions": "Open Exceptions",
   "critical": "{count} critical",
   "noneCritical": "None Critical",
   "notDelivered": "{count} not delivered",
   "same": "Same as {previous}",
   "previous": {
    "1": "yesterday",
    "7": "the previous 7 days",
    "30": "the previous month",
    "90": "the previous 3 months",
    "180": "the previous 6 months",
    "365": "the previous year"
   }
  },
  "risks": {
   "title": "Priority Risks",
   "caption": "Failed FSSAI checklist questions (starred ones are priority, 4 points each), documents and notices",
   "openCount": "{count} open",
   "none": "Nothing to fix: no failed questions, documents due or open notices.",
   "question": "Question {number}",
   "priorityQuestion": "Question {number}, A Priority Question",
   "recordNow": "Record Now",
   "fix": "Fix",
   "upload": "Upload",
   "open": "Open",
   "overdueChip": "Overdue",
   "dueSoonChip": "Due Soon",
   "noticeChip": "Notice",
   "documentOverdue": "{name} overdue",
   "documentDueSoon": "{name} due soon",
   "dueOn": "Due On {date}",
   "noticeTitle": "Improvement Notice {number}: {open} of {total} items open",
   "noticeDaysLeft": "{days, plural, one {# day left} other {# days left}} to the deadline",
   "noticePast": "The Deadline Has Passed",
   "more": "{count} more in the self-audit"
  },
  "score": {
   "title": "Live Inspection Score",
   "caption": "Latest FSSAI self-audit, 47-point checklist",
   "ringLabel": "{scaled} of {total} points",
   "ofTotal": "of {total}",
   "ofScore": "{scaled} of {total}",
   "noGrade": "No Grade",
   "nonComplianceNote": "A priority question is not met. Fix the items under Priority risks to get a grade.",
   "auditOn": "Self-Audit Of {date}",
   "groupPoints": "{earned} / {applicable}",
   "groupTitle": "{earned} of {applicable} points",
   "none": "No self-audit yet. Start one: it fills itself in from your records and logs.",
   "inProgress": "A self-audit is in progress.",
   "start": "Start Self-Audit",
   "continue": "Continue The Self-Audit",
   "open": "Open The 47-Point Score",
   "noAudit": "No Self-Audit"
  },
  "completion": {
   "title": "Daily Completion",
   "caption": "Each square is one day · last {period} · columns are weeks",
   "gridLabel": "Daily Checklist Completion",
   "cell": "{day}: {done} of {due} finished checklists done ({pct} %), {state}",
   "cellNone": "{day}: nothing was due",
   "states": {
    "good": "all done",
    "partial": "partly done",
    "missed": "missed checklists",
    "none": "No Data",
    "open": "Still Open"
   },
   "legend": {
    "good": "All Done (95 %+)",
    "partial": "Partly done (75–94 %)",
    "missed": "Missed (Under 75 %)",
    "none": "No Data"
   },
   "nothingDue": "No checklists were due in this period.",
   "viewTable": "View As Table",
   "table": {
    "day": "Day",
    "done": "Done",
    "missed": "Missed",
    "state": "Completion",
    "doneOf": "{done} of {due}"
   },
   "cellOpen": "{day}: {due, plural, one {# checklist} other {# checklists}} still open"
  },
  "today": {
   "title": "Today",
   "caption": "{done} of {total} done · {overdue} overdue",
   "all": "All Tasks",
   "tabsLabel": "Show",
   "tabs": {
    "overdue": "Overdue ({count})",
    "next": "Due Next ({count})",
    "done": "Done ({count})"
   },
   "overdue": "Overdue",
   "missed": "Missed",
   "done": "Done",
   "nobody": "Not Assigned",
   "dueAt": "due {time}",
   "nothingToday": "No checklists today.",
   "empty": {
    "overdue": "Nothing overdue.",
    "next": "Nothing else due today.",
    "done": "Nothing done yet today."
   },
   "notDelivered": "Not Delivered"
  },
  "renewals": {
   "title": "Licences, Certificates And Renewals",
   "caption": "Days left, counted from today",
   "ok": "OK",
   "soon": "! Soon",
   "overdue": "Overdue",
   "info": "Info",
   "dueOn": "Due On {date}",
   "daysLeft": "{count, plural, one {# day} other {# days}}",
   "daysLate": "{count, plural, one {# day late} other {# days late}}",
   "none": "No documents uploaded yet.",
   "chooseProperty": "Choose a property in the top bar to see its documents.",
   "open": "Open Licence & Documents"
  },
  "evidence": {
   "title": "Latest Evidence",
   "caption": "Checklists as they come in today",
   "all": "Checklists",
   "none": "Nothing submitted yet today.",
   "passed": "Passed",
   "failed": "Failed",
   "critical": "Critical"
  },
  "temperature": {
   "title": "Fridge & Freezer Temperature",
   "caption": "{device} · {frozen, select, true {limit −18 °C or below} other {limit 5 °C or below}} · last {days, plural, one {day} other {# days}} · 3 checks a day",
   "longPeriod": "(chart shows up to 30 days)",
   "devices": "Devices",
   "chart": "{device} temperature readings",
   "reading": "Reading",
   "limitLine": "FSSAI Limit",
   "above": "Above Limit",
   "limitValue": "Limit {limit} °C",
   "value": "{value} °C",
   "point": "{value} °C, {time}: {status}",
   "viewTable": "View As Table",
   "table": {
    "time": "Time",
    "reading": "Reading",
    "status": "Status"
   },
   "statusAbove": "Above The {limit} °C Limit",
   "statusOk": "Within Limit",
   "empty": "No fridges or freezers yet. Add them in Settings → Registers → Equipment.",
   "noReadings": "No readings in this period yet. They come from the fridge and freezer log."
  },
  "due": {
   "title": "Due And Overdue",
   "caption": "Recurring checks from your calendar",
   "tabs": {
    "week": "This Week",
    "month": "Month",
    "quarter": "Quarter",
    "year": "Year"
   },
   "tabsLabel": "Period",
   "due": "Due",
   "overdue": "Overdue",
   "today": "Today {time}",
   "inDays": "in {count, plural, one {# day} other {# days}}",
   "daysOverdue": "{count, plural, =0 {Overdue today} one {# day overdue} other {# days overdue}}",
   "empty": "Nothing due in this period."
  },
  "hero": {
   "pillars": {
    "food": "Food Safety",
    "clean": "Cleanliness",
    "compliance": "Compliance",
    "guest": "Guest Safety"
   },
   "checks": {
    "clean": "Clean",
    "safe": "Safe",
    "compliant": "Compliant",
    "ready": "Guest Ready"
   }
  }
 },
 "today": {
  "title": "Dashboard",
  "emptyTitle": "No checklists scheduled yet",
  "emptyAction": "Create your first schedule",
  "question": {
   "owner": "Is anything wrong anywhere?",
   "general_manager": "What needs my attention now?",
   "department_head": "Has my team done its work?",
   "auditor": "Is the evidence real and compliant?"
  },
  "blocks": {
   "scorePerProperty": "Score Per Property",
   "criticalIssues": "Critical Issues",
   "lateChecklists": "Late Checklists",
   "departmentScores": "Departments' Scores",
   "lateMissed": "Late / Missed",
   "openExceptions": "Open Exceptions",
   "waitingVerification": "Waiting For Verification",
   "teamDone": "Who has / has not done today's checklists",
   "exceptions": "Exceptions",
   "toVerify": "Things To Verify",
   "submittedRuns": "Submitted runs and photos to review and flag"
  },
  "noData": "No data yet.",
  "openReview": "Open Review",
  "setupTitle": "Your Set-Up Is Not Finished",
  "setupBody": "{done} of {total} set-up steps done.",
  "setupAction": "Continue Set-Up",
  "notifications": {
   "title": "For You",
   "markRead": "Mark As Read",
   "markReadLabel": "Mark the notice about {name} as read",
   "employee_opted_out": "{name} replied STOP on {date} and no longer receives WhatsApp messages.",
   "unknown": "A notice from {date}.",
   "run_not_assigned": "Nobody is on the shift for {checklist} ({date}): the run is Not assigned.",
   "run_not_delivered": "{checklist} could not be sent on WhatsApp ({date}).",
   "run_held_medical": "{checklist} is held back: the person has no valid medical fitness certificate. Upload it in People → Food safety ({date}).",
   "run_held_leave": "{checklist} was not given: the person is on leave ({date}).",
   "openRun": "Open The Run",
   "run_escalated": "{checklist} ({name}) is still not done ({date}).",
   "critical_alert": "Critical: {item} in {checklist} ({date}).",
   "openException": "Open The Exception",
   "nobody": "Not Assigned",
   "audit_flag_raised": "THE DCO flagged {item} in {checklist} ({date}).",
   "monthly_report_published": "THE DCO published the monthly report for {month} ({date}).",
   "document_due_soon": "A document is due soon: {kind}{place}, by {due}. {date}",
   "document_overdue": "A document is overdue: {kind}{place}. {date}",
   "openDocuments": "Open Documents",
   "notice_deadline_near": "Improvement Notice {number}: {open} item(s) still open with a quarter of the time left. {date}",
   "openNotice": "Open The Notice",
   "supplier_licence_due_soon": "A supplier's FSSAI licence expires soon: {supplier}{place}, on {due}. {date}",
   "supplier_licence_overdue": "A supplier's FSSAI licence has expired: {supplier}{place}. {date}",
   "batch_expiring": "{count, plural, one {# batch expires} other {# batches expire}} within 3 days{place}: {items}. {date}",
   "batch_expired": "{count, plural, one {# batch in stock has} other {# batches in stock have}} expired{place}: {items}. Discard them. {date}",
   "complaint_open_long": "A complaint has been open more than 7 days{place}: {nature}. {date}",
   "ruco_handover_overdue": "Used oil from {fryer}{place} has no RUCO handover 7 days after the change. {date}",
   "equipment_due_soon": "{record} of {equipment} is due soon{place}, by {due}. {date}",
   "equipment_overdue": "{record} of {equipment} is overdue{place}. {date}",
   "openRegisters": "Open The Registers",
   "openReports": "Open Reports",
   "action_assigned": "A corrective action is yours: {title} ({date}).",
   "action_open": "A corrective action has no owner yet: {title} ({date}).",
   "action_completed": "A corrective action is completed and waits for verification: {title} ({date}).",
   "action_overdue": "A corrective action is overdue: {title} ({date}).",
   "openAction": "Open The Corrective Action"
  },
  "actionsToVerify": "{count, plural, one {# corrective action} other {# corrective actions}} to verify",
  "fixFirst": {
   "title": "Fix These First",
   "subtitle": "{groups, plural, one {# problem} other {# problems}} from {count, plural, one {# notice} other {# notices}}",
   "markRead": "Mark As Read",
   "details": "Show {count, plural, one {The Notice} other {All # Notices}}",
   "more": "+{count} more",
   "groups": {
    "critical": {
     "title": "{count, plural, one {# Critical Answer} other {# Critical Answers}}",
     "body": "A checklist answer crossed a critical limit. Check what was done about it.",
     "action": "Open Exceptions"
    },
    "heldMedical": {
     "title": "{count, plural, one {# Checklist Held Back} other {# Checklists Held Back}}: No Medical Certificate",
     "body": "These checklists were not sent because the person has no valid medical fitness certificate. Upload it in People → Food Safety.",
     "action": "Open People"
    },
    "escalated": {
     "title": "{count, plural, one {# Checklist Still Not Done} other {# Checklists Still Not Done}}",
     "body": "These checklists passed their deadline and were escalated.",
     "action": "Open Today's Tasks"
    },
    "notDelivered": {
     "title": "{count, plural, one {# Checklist Not Delivered} other {# Checklists Not Delivered}}",
     "body": "WhatsApp could not deliver these checklists.",
     "action": "Open Today's Tasks"
    },
    "actionsOverdue": {
     "title": "{count, plural, one {# Corrective Action Overdue} other {# Corrective Actions Overdue}}",
     "body": "These corrective actions passed their due time.",
     "action": "Open Overdue Actions"
    },
    "actions": {
     "title": "{count, plural, one {# Corrective Action Update} other {# Corrective Action Updates}}",
     "body": "Corrective actions were assigned to you, are still open or were completed.",
     "action": "Open Corrective Actions"
    },
    "documents": {
     "title": "{count, plural, one {# Licence Or Document Reminder} other {# Licence And Document Reminders}}",
     "body": "A licence, certificate or notice deadline is near or has passed.",
     "action": "Open Licences"
    },
    "notAssigned": {
     "title": "{count, plural, one {# Checklist With No One Assigned} other {# Checklists With No One Assigned}}",
     "body": "No one was rostered for these checklists, so no one received them.",
     "action": "Open Schedules"
    },
    "heldLeave": {
     "title": "{count, plural, one {# Checklist Held Back} other {# Checklists Held Back}}: Person On Leave",
     "body": "These checklists were not sent because the person is on leave.",
     "action": "Open Today's Tasks"
    },
    "registers": {
     "title": "{count, plural, one {# Register Reminder} other {# Register Reminders}}",
     "body": "Suppliers, batches, complaints, frying oil or equipment need attention.",
     "action": "Open Registers"
    },
    "dcoFlag": {
     "title": "{count, plural, one {# Answer Flagged By THE DCO} other {# Answers Flagged By THE DCO}}",
     "body": "Your food-safety consultant flagged these answers.",
     "action": "Open Exceptions"
    },
    "optedOut": {
     "title": "{count, plural, one {# Person Stopped WhatsApp Messages} other {# People Stopped WhatsApp Messages}}",
     "body": "They replied STOP and no longer get checklists on WhatsApp.",
     "action": "Open People"
    },
    "monthlyReport": {
     "title": "{count, plural, one {# Monthly Report Published} other {# Monthly Reports Published}}",
     "body": "THE DCO published a monthly report.",
     "action": "Open Reports"
    },
    "other": {
     "title": "{count, plural, one {# Other Notice} other {# Other Notices}}",
     "body": "Open the details to read them.",
     "action": ""
    }
   },
   "subtitleLatest": "{groups, plural, one {# problem} other {# problems}} in the latest {shown} of {count} notices"
  }
 },
 "todayRuns": {
  "title": "Today's Checklists",
  "due": "Due",
  "in_progress": "In Progress",
  "submitted": "Submitted",
  "late": "Late",
  "missed": "Missed",
  "not_delivered": "Not Delivered",
  "not_assigned": "Not Assigned",
  "open": "Open Checklists",
  "latest": "Latest Submissions",
  "latestItem": "{checklist} · {name} · {time}",
  "nobody": "Not Assigned",
  "flagged": "Flagged Items",
  "critical": "Critical",
  "score": "Score {score}%",
  "cards": "Checklists Today",
  "typeSop": "SOP",
  "dueAt": "Due {day}, {time}",
  "steps": "{done} of {total} steps completed",
  "morePeople": "+{count} More"
 },
 "todayExceptions": {
  "title": "Exceptions",
  "open": "Open Exceptions",
  "openCount": "Open",
  "criticalCount": "Critical",
  "critical": "Critical",
  "overdueActions": "Overdue Corrective Actions",
  "openOverdue": "Open The Overdue Corrective Actions",
  "mine": "{count, plural, one {# corrective action is} other {# corrective actions are}} assigned to you"
 },
 "todayScores": {
  "title": "Compliance Score Today",
  "open": "Open Reports",
  "overall": "Overall",
  "perDepartment": "Per Department",
  "perProperty": "Per Property",
  "none": "No checklist has been submitted or missed today yet.",
  "late": "{count} submitted late",
  "formula": "Average of today's submitted checklists; a missed checklist counts as 0."
 },
 "todayPerformance": {
  "title": "Performance Today",
  "property": "Property",
  "allProperties": "All Properties",
  "total": "Total Steps",
  "done": "Steps Done",
  "missed": "Steps Missed",
  "people": "People",
  "noPeople": "No one has checklists today.",
  "personDone": "{done} of {total} steps · {pct}%",
  "points": "{count, plural, one {# point} other {# points}}"
 },
 "summaries": {
  "latest": "Latest Summaries",
  "dailyTitle": "Daily Summary · {title} · {day}",
  "dailyLine": "Overall Compliance {overall} | {parts}{late, plural, one {# late checklist} other {# late checklists}} | {open, plural, one {# open issue} other {# open issues}} | {critical, plural, one {# critical issue} other {# critical issues}}",
  "noChecklists": "No Checklists Today | ",
  "partsSep": " | ",
  "submissionTitle": "{checklist} · {property}",
  "submissionLine": "{compliant}/{total} compliant | {exceptions, plural, one {# exception} other {# exceptions}} | {photos, plural, one {# photo} other {# photos}} | Submitted by {name} at {time}",
  "noScore": "no score",
  "score": "{score}%",
  "open": "View Full Report",
  "openLabel": "View Full Report: {title}",
  "received": "Received {date}"
 },
 "reports": {
  "note": "{submitted} submitted · {missed} missed",
  "noScore": "No Score",
  "scoreValue": "{score}%",
  "unnamed": "Unnamed"
 },
 "fssai": {
  "kinds": {
   "fssai_licence": "FSSAI Licence",
   "licence_display_photo": "Photo Of The Displayed Licence",
   "water_test_report": "Water Test Report (IS 10500)",
   "pest_control_contract": "Pest Control Contract",
   "medical_certificate": "Medical Fitness Certificate",
   "fostac_certificate": "FoSTaC Certificate",
   "other": "Other Document"
  },
  "perpetual": "Perpetual (issued on or after 1 April 2026)"
 },
 "score": {
  "reasons": {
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
  },
  "records": {
   "licence": "FSSAI Licence",
   "water_test": "water test report",
   "suppliers": "supplier register",
   "batches": "procurement register",
   "training": "training register"
  }
 },
 "exception": {
  "runLevel": {
   "late": "{checklist} is late",
   "missed": "{checklist} was missed",
   "not_delivered": "{checklist} could not be sent on WhatsApp",
   "not_delivered_medical": "{checklist} is held back: no valid medical fitness certificate",
   "not_delivered_leave": "{checklist} was not given: the person is on leave",
   "incident": "Incident: {checklist}",
   "audit_flag": "{checklist}: flagged by THE DCO"
  }
 },
 "statuses": {
  "scheduled": "Scheduled",
  "sent": "Sent",
  "in_progress": "In Progress",
  "submitted": "Submitted",
  "verified": "Verified",
  "late": "Late",
  "missed": "Missed",
  "not_delivered": "Not Delivered",
  "cancelled": "Cancelled"
 },
 "topBar": {
  "property": "Property",
  "allProperties": "All Properties",
  "period": "Period",
  "periods": {
   "1": "Today",
   "7": "7 Days",
   "30": "1 Month",
   "90": "3 Months",
   "180": "6 Months",
   "365": "1 Year"
  },
  "periodNames": {
   "1": "today",
   "7": "7 days",
   "30": "1 month",
   "90": "3 months",
   "180": "6 months",
   "365": "1 year"
  }
 },
 "recordKinds": {
  "service": "Service",
  "calibration": "Calibration"
 },
 "shell": {
  "hygieneManagement": "{type} Hygiene Management",
  "hygieneManagementPlain": "Hygiene Management"
 },
 "businessType": "Banquet / Event Venue",
 "states": {
  "loading": "Loading…",
  "errorTitle": "Something went wrong",
  "errorBody": "This page could not be loaded.",
  "retry": "Try Again",
  "deniedTitle": "No Access",
  "deniedBody": "You do not have permission to view this page.",
  "notFoundTitle": "Page not found",
  "notFoundBody": "This page does not exist.",
  "goToToday": "Go To Today",
  "notBuiltTitle": "Nothing Here Yet",
  "notBuiltBody": "This part of HygieneTrack is not built yet.",
  "waking": "Starting HygieneTrack… This can take up to a minute.",
  "wakingSave": "Starting HygieneTrack… Your change is saved as soon as it is ready (up to a minute)."
 }
};

export default MESSAGES;
