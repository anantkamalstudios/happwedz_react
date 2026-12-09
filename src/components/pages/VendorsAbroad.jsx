import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getVendorCountries } from "../../services/api/geoApi";

/** "Vendors abroad": vendors listed outside India, grouped by country. */
const VendorsAbroad = () => {
  const [countries, setCountries] = useState(null);

  useEffect(() => {
    document.title = "Wedding Vendors Abroad | HappyWedz";
    getVendorCountries()
      .then((list) => setCountries(list.filter((c) => !c.isHome)))
      .catch(() => setCountries([]));
  }, []);

  return (
    <div className="container py-5" style={{ minHeight: "60vh" }}>
      <h1 className="fw-bold mb-2" style={{ fontSize: 28 }}>
        Wedding Vendors Abroad
      </h1>
      <p className="text-muted mb-4">
        Planning a destination wedding? Browse vendors from other countries.
      </p>

      {countries === null && <p className="text-muted">Loading…</p>}

      {countries && countries.length === 0 && (
        <div className="p-4 border rounded-3 bg-white">
          <p className="mb-2">No vendors from outside India yet.</p>
          <p className="text-muted small mb-0">
            Are you a vendor abroad?{" "}
            <Link to="/vendor-register" style={{ color: "#ed1173" }}>
              List your business
            </Link>
          </p>
        </div>
      )}

      <div className="row g-3">
        {(countries || []).map((c) => (
          <div className="col-6 col-md-4 col-lg-3" key={c.iso2 || c.name}>
            <Link
              to={`/vendors/all?country=${encodeURIComponent(c.name)}`}
              className="d-block p-3 border rounded-3 bg-white text-decoration-none h-100"
              style={{ color: "inherit" }}
            >
              <div style={{ fontSize: 32 }}>{c.flag}</div>
              <div className="fw-semibold">{c.name}</div>
              <div className="text-muted small">
                {c.vendors} vendor{c.vendors === 1 ? "" : "s"}
              </div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VendorsAbroad;
