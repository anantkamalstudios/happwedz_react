import React, { useMemo, useState } from "react";
import { FiSearch } from "react-icons/fi";
import { filterCodes, pageOf } from "./momentsFormat";

const PAGE_SIZE = 10;

/**
 * State for a long access-code list: search, status filter and page. The page
 * goes back to 1 whenever the search or filter changes, so a narrower result
 * never shows an empty page.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useCodeList = (tokens, eventsById, { defaultStatus = "all", size = PAGE_SIZE } = {}) => {
  const [query, setQueryRaw] = useState("");
  const [status, setStatusRaw] = useState(defaultStatus);
  const [page, setPage] = useState(1);
  const filtered = useMemo(
    () => filterCodes(tokens, { query, status, eventsById }),
    [tokens, query, status, eventsById],
  );
  return {
    query,
    setQuery: (v) => { setQueryRaw(v); setPage(1); },
    status,
    setStatus: (v) => { setStatusRaw(v); setPage(1); },
    setPage,
    view: pageOf(filtered, page, size),
  };
};

const STATUS_OPTIONS = [
  ["all", "All statuses"],
  ["active", "Active"],
  ["expired", "Expired"],
  ["disabled", "Disabled"],
];

/** Search box and status filter above a code list. */
export const CodeListToolbar = ({ list, label = "access codes" }) => (
  <div className="mp-list-toolbar">
    <label className="mp-search">
      <FiSearch aria-hidden="true" />
      <span className="visually-hidden">Search {label}</span>
      <input
        type="search"
        className="form-control"
        placeholder="Search by code or event"
        value={list.query}
        onChange={(e) => list.setQuery(e.target.value)}
      />
    </label>
    <label className="mp-filter">
      <span className="visually-hidden">Status</span>
      <select className="form-select" value={list.status} onChange={(e) => list.setStatus(e.target.value)}>
        {STATUS_OPTIONS.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  </div>
);

/** "Showing 11–20 of 34" with Previous / Next; nothing when it all fits on one page. */
export const CodeListPager = ({ list, label = "access codes" }) => {
  const { view, setPage } = list;
  if (view.total === 0) return null;
  return (
    <div className="mp-pager">
      <span className="mp-pager-count">
        Showing {view.from}–{view.to} of {view.total} {label}
      </span>
      {view.pages > 1 && (
        <nav className="mp-pager-buttons" aria-label={`${label} pages`}>
          <button
            type="button"
            className="vd-btn vd-btn-outline vd-btn-sm"
            onClick={() => setPage(view.page - 1)}
            disabled={view.page <= 1}
          >
            Previous
          </button>
          <span className="mp-pager-page" aria-live="polite">
            Page {view.page} of {view.pages}
          </span>
          <button
            type="button"
            className="vd-btn vd-btn-outline vd-btn-sm"
            onClick={() => setPage(view.page + 1)}
            disabled={view.page >= view.pages}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
};
