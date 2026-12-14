import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Card } from "react-bootstrap";
import { FiShield } from "react-icons/fi";
import vendorsAuthApi from "../../../../services/api/vendorAuthApi";
import { useToast } from "../../../layouts/toasts/Toast";

/**
 * Settings → Account & Security (issue 21): Change Password, moved here from
 * Storefront → Business details. Same API call and checks as before.
 */
const passwordStrength = (pwd) => {
  if (!pwd) return null;
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return "Weak";
  if (score <= 3) return "Medium";
  return "Strong";
};

export default function AccountSecurity() {
  const { vendor, token } = useSelector((state) => state.vendorAuth || {});
  const { addToast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const errs = {};
    if (!current.trim()) errs.current = "Enter your current password.";
    if (!next.trim()) errs.next = "Enter a new password.";
    if (next && next !== confirm) errs.confirm = "The passwords don't match.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`pwd-${Object.keys(errs)[0]}`)?.focus();
      return;
    }

    setSaving(true);
    try {
      const result = await vendorsAuthApi.changePassword(
        { vendorId: vendor?.id, oldPassword: current, newPassword: next },
        token
      );
      const text = result?.message || "Password changed.";
      setMessage({ type: "success", text });
      addToast?.(text, "success");
      reset();
    } catch (err) {
      const serverMsg = err?.response?.data?.message || err?.message;
      const text = typeof serverMsg === "string" ? serverMsg : "Could not change your password.";
      setMessage({ type: "danger", text });
      addToast?.(text, "error");
    } finally {
      setSaving(false);
    }
  };

  const field = (id, label, value, setValue, autoComplete, extra = null) => (
    <div className="mb-3">
      <label htmlFor={`pwd-${id}`} className="form-label fs-16">
        {label}
      </label>
      <input
        id={`pwd-${id}`}
        type={show ? "text" : "password"}
        className={`form-control fs-14${errors[id] ? " is-invalid" : ""}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete={autoComplete}
        aria-required="true"
        aria-invalid={errors[id] ? true : undefined}
        aria-describedby={errors[id] ? `pwd-${id}-error` : undefined}
      />
      {errors[id] && (
        <div id={`pwd-${id}-error`} className="invalid-feedback">
          {errors[id]}
        </div>
      )}
      {extra}
    </div>
  );

  const strength = passwordStrength(next);

  return (
    <Card className="settings-card">
      <Card.Header>
        <div className="d-flex align-items-center">
          <div className="setting-icon-wrapper">
            <FiShield size={20} />
          </div>
          <h5 className="card-title mb-0 text-black">Account &amp; Security</h5>
        </div>
      </Card.Header>
      <Card.Body className="p-4">
        <h6 className="fw-bold mb-1">Change password</h6>
        <p className="text-muted small mb-3">
          Signed in as <strong>{vendor?.email}</strong>.
        </p>
        <form onSubmit={submit} noValidate style={{ maxWidth: 420 }}>
          {field("current", "Current password", current, setCurrent, "current-password")}
          {field(
            "next",
            "New password",
            next,
            setNext,
            "new-password",
            strength ? (
              <div className="small mt-1">
                Strength: <strong>{strength}</strong>
              </div>
            ) : null
          )}
          {field("confirm", "Confirm new password", confirm, setConfirm, "new-password")}
          <div className="form-check mb-3">
            <input
              id="pwd-show"
              type="checkbox"
              className="form-check-input"
              checked={show}
              onChange={(e) => setShow(e.target.checked)}
            />
            <label htmlFor="pwd-show" className="form-check-label fs-14">
              Show passwords
            </label>
          </div>
          {message && (
            <div className={`alert alert-${message.type} py-2`} role={message.type === "danger" ? "alert" : "status"}>
              {message.text}
            </div>
          )}
          <button type="submit" className="btn btn-primary fs-14" disabled={saving || (!current && !next && !confirm)}>
            {saving ? "Updating…" : "Update password"}
          </button>
        </form>
      </Card.Body>
    </Card>
  );
}
