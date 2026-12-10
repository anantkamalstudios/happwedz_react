// Settings → Kitchen tablets (HygieneTrack kitchen/devices + kitchen/employees).
// Every tablet of the venue (name, venue, last seen, revoked) with Revoke, and
// each staff member's kitchen PIN (set, reset, remove). A tablet itself is
// registered on the tablet, which HappyWedz cannot do for it, so that step is
// only described here.
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  useAction,
  Loaded,
  Alert,
  Success,
  PageHead,
  Empty,
  Field,
  PropertySelect,
  errorText,
  fieldErrors,
  fmtDateTime,
  fmtDay,
  qs,
} from "./common";
import "./audit/audit.css";

const enc = encodeURIComponent;
const PIN_PATTERN = /^\d{4,6}$/;
const PAGE_SIZE = 100;

function DeviceRow({ device, onChanged }) {
  const [run, busy, error] = useAction();
  const [confirming, setConfirming] = useState(false);
  const revoke = async () => {
    try {
      const d = await run(() => hygieneApi.post(`kitchen/devices/${enc(device.id)}/revoke`));
      setConfirming(false);
      onChanged(d);
    } catch {
      /* shown below */
    }
  };
  return (
    <li className="hy-set-item">
      <div className="hy-set-item-main">
        <div className="hy-set-item-title hy-set-inline">
          {device.name}
          {device.revoked_at ? <span className="hy-badge hy-badge-red">Revoked {fmtDateTime(device.revoked_at)}</span> : null}
        </div>
        <div className="hy-set-item-meta">
          {device.property?.name} · {device.last_seen_at ? `Last seen ${fmtDateTime(device.last_seen_at)}` : "Not used yet"} ·
          {" "}Added {fmtDateTime(device.created_at)}
        </div>
        {error ? <Alert>{errorText(error)}</Alert> : null}
        {confirming ? (
          <div className="hy-note" style={{ marginTop: 10 }}>
            <p style={{ margin: "0 0 8px" }}>
              Revoke {device.name}? Anyone signed in on it is signed out at once, and it must be set up again before
              staff can use it.
            </p>
            <div className="hy-set-inline">
              <button type="button" className="hy-btn hy-set-danger" disabled={busy} onClick={revoke}>
                {busy ? "Revoking…" : "Revoke tablet"}
              </button>
              <button type="button" className="hy-btn" onClick={() => setConfirming(false)}>Keep</button>
            </div>
          </div>
        ) : null}
      </div>
      {!device.revoked_at && !confirming ? (
        <div className="hy-set-item-side">
          <button type="button" className="hy-btn hy-btn-sm" aria-label={`Revoke ${device.name}`} onClick={() => setConfirming(true)}>
            Revoke
          </button>
        </div>
      ) : null}
    </li>
  );
}

function Tablets() {
  const q = useLoad(() => hygieneApi.get("kitchen/devices"), []);
  return (
    <section className="hy-card">
      <h3 className="hy-set-h3">Tablets</h3>
      <div className="hy-note" style={{ marginTop: 0 }}>
        A tablet is set up on the tablet itself: open hygienetrack.in on it, sign in and choose “Set up this browser as
        a tablet”. It then shows here, and you can revoke it from here.
      </div>
      <Loaded q={q} loadingText="Loading kitchen tablets…">
        {(data) =>
          data.devices.length === 0 ? (
            <p className="hy-muted hy-small" style={{ margin: 0 }}>
              No kitchen tablets yet.
            </p>
          ) : (
            <ul className="hy-list" aria-label="Kitchen tablets">
              {data.devices.map((d) => (
                <DeviceRow
                  key={d.id}
                  device={d}
                  onChanged={(nd) =>
                    q.setData((old) => ({ ...old, devices: old.devices.map((x) => (x.id === nd.id ? { ...x, ...nd } : x)) }))
                  }
                />
              ))}
            </ul>
          )
        }
      </Loaded>
    </section>
  );
}

function PinRow({ employee }) {
  const [state, setState] = useState({ has_pin: !!employee.has_pin, pin_set_at: employee.pin_set_at || null });
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [run, busy, error, setError] = useAction();
  const server = fieldErrors(error).pin;

  const submit = async (e) => {
    e.preventDefault();
    setNotice("");
    if (!PIN_PATTERN.test(pin)) {
      setProblem("Enter 4 to 6 digits.");
      return;
    }
    setProblem("");
    try {
      const next = await run(() => hygieneApi.put(`kitchen/employees/${enc(employee.id)}/pin`, { pin }));
      setState(next);
      setPin("");
      setOpen(false);
      setNotice("PIN saved. It is not shown again; a wrong-PIN lock on any tablet is cleared.");
    } catch {
      /* shown below */
    }
  };
  const remove = async () => {
    setNotice("");
    try {
      const next = await run(() => hygieneApi.del(`kitchen/employees/${enc(employee.id)}/pin`));
      setState(next);
      setNotice("PIN removed. This person can no longer sign in on a kitchen tablet.");
    } catch {
      /* shown below */
    }
  };

  return (
    <li className="hy-set-item">
      <div className="hy-set-item-main">
        <div className="hy-set-item-title hy-set-inline">
          {employee.full_name}
          {employee.channel === "tablet" ? <span className="hy-badge">Kitchen tablet</span> : null}
        </div>
        <div className="hy-set-item-meta">
          {state.has_pin && state.pin_set_at
            ? `PIN set on ${fmtDay(state.pin_set_at)}.`
            : "No PIN yet: this person cannot sign in on a kitchen tablet."}
        </div>
        <div className="hy-set-item-meta">
          {employee.tablet_consent_at
            ? `Agreed to the tablet consent on ${fmtDay(employee.tablet_consent_at)}.`
            : "Has not agreed to the tablet consent yet (asked at their first sign-in)."}
        </div>
        <Success>{notice}</Success>
        {error && !server ? <Alert>{errorText(error)}</Alert> : null}
        {open ? (
          <form onSubmit={submit} noValidate>
            <div className="hy-set-pin-form">
              <div>
                <label className="hy-label" htmlFor={`pin-${employee.id}`}>New PIN</label>
                <input
                  id={`pin-${employee.id}`}
                  className="hy-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
              <div className="hy-set-inline" style={{ alignSelf: "flex-end" }}>
                <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
                  {state.has_pin ? "Reset PIN" : "Set PIN"}
                </button>
                <button
                  type="button"
                  className="hy-btn"
                  onClick={() => {
                    setOpen(false);
                    setPin("");
                    setProblem("");
                    setError(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
            {problem || server ? <div className="hy-field-error">{problem || server}</div> : null}
            <div className="hy-muted hy-small" style={{ marginTop: 4 }}>
              4 to 6 digits. Tell the person in private: it is never shown again.
            </div>
          </form>
        ) : null}
      </div>
      {!open ? (
        <div className="hy-set-item-side">
          <button type="button" className="hy-btn hy-btn-sm" onClick={() => { setOpen(true); setNotice(""); }}>
            {state.has_pin ? "Reset PIN" : "Set PIN"}
          </button>
          {state.has_pin ? (
            <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={remove}>Remove PIN</button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Pins() {
  const [propertyId, setPropertyId] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const q = useLoad(async () => {
    const rows = [];
    let total = 0;
    for (let p = 1; p <= page; p += 1) {
      const res = await hygieneApi.get(
        `employees${qs({ status: "active", property_id: propertyId, q: term, page: p, page_size: PAGE_SIZE })}`
      );
      rows.push(...(res?.employees || []));
      total = res?.total || 0;
    }
    return { rows, total };
  }, [propertyId, term, page]);

  return (
    <section className="hy-card">
      <h3 className="hy-set-h3">Staff PINs</h3>
      <p className="hy-muted hy-small">
        Staff sign in on a kitchen tablet by tapping their name and entering their PIN. You set the PIN here; it is
        never shown again.
      </p>
      <div className="hy-set-filters" style={{ marginBottom: 12 }}>
        <PropertySelect id="pin-property" value={propertyId} onChange={(v) => { setPropertyId(v); setPage(1); }} all />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setTerm(search.trim());
            setPage(1);
          }}
        >
          <Field label="Search" htmlFor="pin-search">
            <input
              id="pin-search"
              type="search"
              className="hy-input"
              maxLength={100}
              placeholder="Name or number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onBlur={() => { if (search.trim() !== term) { setTerm(search.trim()); setPage(1); } }}
            />
          </Field>
        </form>
      </div>
      <Loaded q={q} loadingText="Loading staff…">
        {(data) =>
          data.rows.length === 0 ? (
            <Empty title={term || propertyId ? "No staff match." : "No staff yet."}>
              Add staff under Staff first.
            </Empty>
          ) : (
            <>
              <ul className="hy-list" aria-label="Staff PINs">
                {data.rows.map((e) => (
                  <PinRow key={e.id} employee={e} />
                ))}
              </ul>
              {data.rows.length < data.total ? (
                <button type="button" className="hy-btn" style={{ marginTop: 8 }} disabled={q.loading} onClick={() => setPage((p) => p + 1)}>
                  {q.loading ? "Loading…" : "Show more"}
                </button>
              ) : null}
            </>
          )
        }
      </Loaded>
    </section>
  );
}

export default function KitchenTablets({ back }) {
  return (
    <>
      <PageHead
        title="Kitchen tablets"
        subtitle="A kitchen tablet shows each person their checklists for today after they tap their name and enter their PIN."
        onBack={back}
        backLabel="Settings"
      />
      <Tablets />
      <Pins />
    </>
  );
}
