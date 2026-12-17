// The four numbers at the top of the Leads page.

const createdOf = (row) => row?.createdAt || row?.created_at || null;
const isPending = (row) => !row?.status || row.status === "pending";

/**
 * @param {Array} rows  leads as the page lists them
 * @param {Date} [now]
 * @returns {{ total: number, pending: number, thisMonth: number, responseRate: number }}
 */
export function leadStats(rows = [], now = new Date()) {
  const list = Array.isArray(rows) ? rows : [];
  const total = list.length;
  const pending = list.filter(isPending).length;
  // Received this calendar month, by when the couple sent it (not the event date).
  const thisMonth = list.filter((row) => {
    const value = createdOf(row);
    if (!value) return false;
    const d = new Date(value);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;
  const responseRate = total ? Math.round(((total - pending) / total) * 100) : 0;
  return { total, pending, thisMonth, responseRate };
}
