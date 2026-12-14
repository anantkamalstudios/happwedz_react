import React from "react";
import { Link } from "react-router-dom";
import { dashboardPath } from "../vendorNav";

/**
 * The top of every dashboard page: breadcrumb, title, one-line description and
 * the page's own buttons. Main renders it from vendorNav, so the title always
 * matches the sidebar; a page passes nothing unless it has actions.
 */
export default function PageHeader({ title, description, crumbs = [], actions = null }) {
  return (
    <div className="vd-page-header">
      <div className="vd-page-header-text">
        {crumbs.length > 0 && (
          <nav className="vd-breadcrumb" aria-label="Breadcrumb">
            <ol>
              {crumbs.map((c, i) => (
                <li key={c.label}>
                  {c.slug && i < crumbs.length - 1 ? (
                    <Link to={dashboardPath(c.slug)}>{c.label}</Link>
                  ) : (
                    <span aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="vd-page-title">{title}</h1>
        {description && <p className="vd-page-desc">{description}</p>}
      </div>
      {actions && <div className="vd-page-actions">{actions}</div>}
    </div>
  );
}
