// CSV import of staff (HygieneTrack people/import-wizard.tsx): choose a file → preview (every row's problems) → confirm
// (the rows without problems are added) → done. The problems can be downloaded as a CSV report. At most 2,000 rows.
// POST employees/import/preview, POST employees/import, POST employees/import/error-report (CSV file).
import React, { useState } from "react";
import hygieneApi, { bridgePath } from "../hygieneApi";
import axiosInstance from "../../../../../services/api/axiosInstance";
import { errText, useAction } from "../sops/sopShared";
import { Alert, Btn, Field, Sheet } from "../sops/sopUi";

const MAX_BYTES = 2000000;
const COLUMNS = {
  full_name: "Full Name",
  whatsapp_number: "WhatsApp Number",
  designation: "Designation",
  language: "Language",
  property: "Property",
  department: "Department",
  shift: "Shift",
  employee_code: "Employee Code",
};
const PROBLEMS = {
  name_missing: () => "Full name is missing.",
  name_too_long: () => "Full name is too long (at most 100 characters).",
  number_missing: () => "WhatsApp number is missing.",
  number_invalid: (v) => `WhatsApp number “${v.value}” is not valid.`,
  number_duplicate_in_file: (v) => `Same WhatsApp number as row ${v.row}.`,
  number_exists: () => "Someone with this WhatsApp number is already in Staff.",
  property_missing: () => "Property is missing.",
  property_unknown: (v) => `Unknown property “${v.value}”.`,
  department_unknown: (v) => `Unknown department “${v.value}” in this property.`,
  shift_unknown: (v) => `Unknown shift “${v.value}” in this property.`,
  language_invalid: () => "Language must be English, Hindi or Marathi.",
  designation_too_long: () => "Designation is too long (at most 100 characters).",
  code_too_long: () => "Employee code is too long (at most 50 characters).",
};

function sizeText(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** The rows with problems as a CSV file from HygieneTrack (formula-safe cells), saved by the browser. */
async function downloadProblems(csv) {
  const r = await axiosInstance.post(bridgePath("employees/import/error-report"), { csv }, { responseType: "blob", headers: { Accept: "text/csv" } });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = "employee-import-problems.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function ProblemRows({ rows }) {
  const text = (e, r) => (PROBLEMS[e.code] ? PROBLEMS[e.code]({ row: e.row || 0, value: r.values[e.field] }) : e.message);
  return (
    <ul className="hy-sop-list" aria-label="Rows With Problems">
      {rows.map((r) => (
        <li key={r.row} style={{ display: "block" }}>
          <p className="hy-small" style={{ fontWeight: 700 }}>
            Row {r.row}
            {r.values.full_name ? <span style={{ fontWeight: 400 }}> · {r.values.full_name}</span> : null}
            {r.values.whatsapp_number ? <span className="hy-muted" style={{ fontWeight: 400 }}> · {r.values.whatsapp_number}</span> : null}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--hy-red)", fontSize: 13 }}>
            {r.errors.map((e) => (
              <li key={`${e.field}-${e.code}`}>{text(e, r)}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default function ImportWizard({ onClose, onImported }) {
  const [csv, setCsv] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [fileProblem, setFileProblem] = useState(null);
  const [downloadError, setDownloadError] = useState(null);
  const preview = useAction((text) => hygieneApi.post("employees/import/preview", { csv: text }));
  const commit = useAction((text) => hygieneApi.post("employees/import", { csv: text }));

  const choose = async (file) => {
    setChosen(file);
    preview.reset();
    commit.reset();
    setCsv(null);
    setFileProblem(null);
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setFileProblem("Choose a .csv file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileProblem("The file is too large (at most 2 MB).");
      return;
    }
    const text = await file.text();
    setCsv(text);
    preview.run(text);
  };

  const download = () => {
    if (!csv) return;
    setDownloadError(null);
    downloadProblems(csv).catch(setDownloadError);
  };

  const done = commit.data;
  const data = preview.data;
  const plural = (n, one, other) => (n === 1 ? one : other);

  return (
    <Sheet title="Import From CSV" onClose={onClose} wide>
      {done ? (
        <div>
          <Alert tone="success">
            {done.created === 0 ? "No one was added." : `${done.created} ${plural(done.created, "person", "people")} added.`}
          </Alert>
          {done.skipped > 0 ? (
            <p className="hy-small">
              {done.skipped} {plural(done.skipped, "row was", "rows were")} left out.
            </p>
          ) : null}
          <p className="hy-muted hy-small">
            New people get the WhatsApp welcome message once WhatsApp is connected and the welcome template is approved.
          </p>
          {done.rows.length > 0 ? (
            <>
              <Btn onClick={download}>Download The Problems (CSV)</Btn>
              {downloadError ? <Alert>{errText(downloadError)}</Alert> : null}
              <ProblemRows rows={done.rows} />
            </>
          ) : null}
          <Btn variant="primary" onClick={onClose}>
            Close
          </Btn>
        </div>
      ) : (
        <div>
          <p className="hy-small">
            Choose a CSV file with up to 2,000 people. You see every row's problems before anything is added.
          </p>
          <div className="hy-sop-box" style={{ background: "var(--hy-bg)" }}>
            <p className="hy-small" style={{ fontWeight: 700, margin: 0 }}>
              Columns
            </p>
            <p className="hy-muted hy-small" style={{ margin: "2px 0" }}>
              {Object.values(COLUMNS).join(", ")}
            </p>
            <p className="hy-sop-hint" style={{ margin: 0 }}>
              Full name, WhatsApp number and Property are required. Department and Shift must exist in that property; Language is
              English, Hindi or Marathi (English when empty).
            </p>
          </div>
          <Field
            label="CSV File"
            hint={
              chosen && !fileProblem
                ? `${chosen.name} · ${sizeText(chosen.size)} · checked below`
                : "A .csv file, up to 2 MB. Save it from Excel or Google Sheets as CSV."
            }
          >
            <input
              type="file"
              className="hy-input"
              accept=".csv,text/csv"
              aria-label="Upload CSV File"
              onChange={(e) => choose(e.target.files?.[0] || null)}
            />
          </Field>
          {fileProblem ? <Alert>{fileProblem}</Alert> : null}
          {preview.busy ? <p className="hy-muted hy-small">Checking the file…</p> : null}
          {preview.error ? <Alert>{errText(preview.error)}</Alert> : null}
          {data ? (
            <section>
              <h3 className="hy-sop-h3">Preview</h3>
              <p className="hy-small" role="status">
                {data.total_rows} {plural(data.total_rows, "row", "rows")}: {data.valid_rows} ready, {data.error_rows} with problems.
              </p>
              {commit.error ? <Alert>{errText(commit.error)}</Alert> : null}
              <div className="hy-sop-inline" style={{ marginBottom: 10 }}>
                <Btn
                  variant="primary"
                  busy={commit.busy}
                  disabled={data.valid_rows === 0}
                  onClick={async () => {
                    if (!csv) return;
                    const r = await commit.run(csv);
                    if (r.ok && onImported) onImported();
                  }}
                >
                  {data.valid_rows === 0
                    ? "Nothing to import"
                    : `Import ${data.valid_rows} ${plural(data.valid_rows, "person", "people")}`}
                </Btn>
                {data.error_rows > 0 ? <Btn onClick={download}>Download The Problems (CSV)</Btn> : null}
              </div>
              {downloadError ? <Alert>{errText(downloadError)}</Alert> : null}
              {data.error_rows > 0 ? (
                <>
                  <p className="hy-muted hy-small">Rows with problems are left out. Fix them in the file and import it again.</p>
                  <ProblemRows rows={data.rows.filter((r) => r.errors.length > 0)} />
                </>
              ) : (
                <p className="hy-small" style={{ color: "var(--hy-green)" }}>
                  No problems found.
                </p>
              )}
            </section>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
