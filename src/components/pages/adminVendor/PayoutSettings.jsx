import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Alert, Button, Card, Col, Form, Row, Spinner } from "react-bootstrap";
import Swal from "sweetalert2";
import {
  getMyPayoutDetails,
  saveMyPayoutDetails,
} from "../../../services/api/dealPaymentApi";

/**
 * Where a vendor wants couples to pay them.
 *
 * Shown to a couple only after they accept a quotation, so this is the one
 * place these details are entered and the one place they can be changed. The
 * server checks the IFSC and UPI formats and refuses half a bank detail; this
 * screen says the same thing before the round trip.
 */

const BLANK = {
  upiId: "",
  qrImage: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  ifsc: "",
  instructions: "",
};

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_PATTERN = /^[\w.-]{2,}@[a-zA-Z]{2,}$/;
const MAX_QR_BYTES = 4 * 1024 * 1024;

const PayoutSettings = () => {
  const { token: vendorToken } = useSelector((state) => state.vendorAuth);
  const fileRef = useRef(null);

  const [form, setForm] = useState(BLANK);
  const [savedQr, setSavedQr] = useState("");
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState("");
  const [removeQr, setRemoveQr] = useState(false);
  const [qrBroken, setQrBroken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const load = useCallback(async () => {
    if (!vendorToken) {
      setLoading(false);
      setLoadError("Please sign in again to manage your payment details.");
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const data = await getMyPayoutDetails(vendorToken);
      const details = { ...BLANK, ...(data?.payoutDetails || {}) };
      setForm(details);
      setSavedQr(details.qrImage || "");
      setQrBroken(false);
      setQrFile(null);
      setQrPreview("");
      setRemoveQr(false);
    } catch (err) {
      setLoadError(
        err?.response?.data?.message ||
          "Could not load your payment details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [vendorToken]);

  useEffect(() => {
    load();
  }, [load]);

  // Preview the chosen file without uploading it yet.
  useEffect(() => {
    if (!qrFile) {
      setQrPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(qrFile);
    setQrPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [qrFile]);

  const set = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleQrChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setFieldError("Your QR must be a PNG, JPG or WEBP image.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (file.size > MAX_QR_BYTES) {
      setFieldError("That image is over 4 MB. Please use a smaller one.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setFieldError("");
    setQrFile(file);
    setRemoveQr(false);
  };

  const handleRemoveQr = () => {
    setQrFile(null);
    setRemoveQr(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  /** The same rules the server applies, said sooner. */
  const validate = () => {
    const accountNumber = form.accountNumber.replace(/\s+/g, "");
    const ifsc = form.ifsc.trim().toUpperCase().replace(/\s+/g, "");
    if (!!accountNumber !== !!ifsc) {
      return "A bank transfer needs both the account number and the IFSC code. Fill in both, or leave both blank.";
    }
    if (ifsc && !IFSC_PATTERN.test(ifsc)) {
      return "That IFSC code does not look right. It is 11 characters, like HDFC0001234.";
    }
    if (form.upiId.trim() && !UPI_PATTERN.test(form.upiId.trim())) {
      return "That UPI ID does not look right. It looks like yourname@bank.";
    }
    return "";
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setFieldError(problem);
      return;
    }
    setFieldError("");
    setSaving(true);
    try {
      const data = await saveMyPayoutDetails(
        { ...form, removeQr, qrFile },
        vendorToken
      );
      const details = { ...BLANK, ...(data?.payoutDetails || {}) };
      setForm(details);
      setSavedQr(details.qrImage || "");
      setQrBroken(false);
      setQrFile(null);
      setRemoveQr(false);
      if (fileRef.current) fileRef.current.value = "";
      Swal.fire(
        "Saved",
        data?.message || "Your payment details have been saved.",
        "success"
      );
    } catch (err) {
      Swal.fire(
        "Could not save",
        err?.response?.data?.message ||
          "Something went wrong saving your payment details. Please try again.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const nothingFilledIn =
    !form.upiId.trim() &&
    !(savedQr && !removeQr) &&
    !qrFile &&
    !(form.accountNumber.trim() && form.ifsc.trim());

  if (loading) {
    return (
      <Card className="shadow-sm border-0">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" size="sm" className="me-2" />
          Loading your payment details…
        </Card.Body>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-0">
      <Card.Header className="bg-white border-bottom">
        <h5 className="card-title mb-0 text-black">How couples pay you</h5>
        <small className="text-muted">
          Shown to a couple only after they accept your quotation.
        </small>
      </Card.Header>
      <Card.Body>
        {loadError && (
          <Alert variant="danger" className="fs-14">
            {loadError}{" "}
            <Button variant="link" className="p-0 fs-14" onClick={load}>
              Try again
            </Button>
          </Alert>
        )}

        {nothingFilledIn && !loadError && (
          <Alert variant="warning" className="fs-14">
            You have not added a way to be paid yet. Until you do, a couple who
            accepts your quotation is told to contact you for your details.
          </Alert>
        )}

        {fieldError && (
          <Alert variant="danger" className="fs-14">
            {fieldError}
          </Alert>
        )}

        <Form onSubmit={handleSave}>
          <h6 className="fw-bold mb-3">UPI</h6>
          <Row className="g-3 mb-4">
            <Col md={6}>
              <Form.Label className="fs-14">UPI ID</Form.Label>
              <Form.Control
                className="fs-14"
                value={form.upiId}
                onChange={set("upiId")}
                placeholder="yourname@okhdfcbank"
              />
              <Form.Text className="text-muted">
                Couples can tap this to pay from their phone.
              </Form.Text>
            </Col>
            <Col md={6}>
              <Form.Label className="fs-14">Your payment QR</Form.Label>
              <div className="d-flex align-items-start gap-3">
                {(qrPreview || (savedQr && !removeQr && !qrBroken)) && (
                  <img
                    src={qrPreview || savedQr}
                    alt="Your payment QR"
                    style={{
                      width: 92,
                      height: 92,
                      objectFit: "contain",
                      border: "1px solid #eef2f6",
                      borderRadius: 8,
                      background: "#fff",
                    }}
                    onError={() => setQrBroken(true)}
                  />
                )}
                <div className="flex-grow-1">
                  <Form.Control
                    ref={fileRef}
                    type="file"
                    className="fs-14"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleQrChange}
                  />
                  {savedQr && !removeQr && qrBroken && (
                    <Form.Text className="text-danger d-block">
                      Your saved QR image could not be loaded. Please upload it
                      again.
                    </Form.Text>
                  )}
                  {(qrFile || (savedQr && !removeQr)) && (
                    <Button
                      variant="link"
                      className="p-0 fs-13 text-danger"
                      onClick={handleRemoveQr}
                    >
                      Remove QR
                    </Button>
                  )}
                  {removeQr && (
                    <Form.Text className="text-muted d-block">
                      Your QR will be removed when you save.
                    </Form.Text>
                  )}
                </div>
              </div>
            </Col>
          </Row>

          <h6 className="fw-bold mb-3">Bank transfer</h6>
          <Row className="g-3 mb-4">
            <Col md={6}>
              <Form.Label className="fs-14">Account holder name</Form.Label>
              <Form.Control
                className="fs-14"
                value={form.accountName}
                onChange={set("accountName")}
                placeholder="As printed on your passbook"
              />
            </Col>
            <Col md={6}>
              <Form.Label className="fs-14">Bank name</Form.Label>
              <Form.Control
                className="fs-14"
                value={form.bankName}
                onChange={set("bankName")}
                placeholder="e.g. HDFC Bank"
              />
            </Col>
            <Col md={6}>
              <Form.Label className="fs-14">Account number</Form.Label>
              <Form.Control
                className="fs-14"
                value={form.accountNumber}
                onChange={set("accountNumber")}
                placeholder="Digits only"
              />
            </Col>
            <Col md={6}>
              <Form.Label className="fs-14">IFSC code</Form.Label>
              <Form.Control
                className="fs-14"
                value={form.ifsc}
                onChange={set("ifsc")}
                placeholder="e.g. HDFC0001234"
              />
              <Form.Text className="text-muted">
                Fill in the account number and the IFSC together, or leave both
                blank.
              </Form.Text>
            </Col>
          </Row>

          <h6 className="fw-bold mb-3">Before they pay</h6>
          <Form.Group className="mb-4">
            <Form.Label className="fs-14">
              Anything the couple should read first
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              className="fs-14"
              value={form.instructions}
              onChange={set("instructions")}
              placeholder="e.g. 50% on booking, the rest a week before the event. Please put the bride's name in the payment reference."
            />
          </Form.Group>

          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving…" : "Save payment details"}
          </Button>
        </Form>
      </Card.Body>
    </Card>
  );
};

export default PayoutSettings;
