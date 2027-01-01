import axiosInstance from "../../../../services/api/axiosInstance";

// Vendor CRM API. Money goes over the wire in paise.

const BASE = "/vendor/crm";

const data = (promise) => promise.then((res) => res.data);

// The server's message when it sent one, otherwise a generic line.
export const errorMessage = (error, fallback = "Something went wrong. Please try again.") =>
  error?.response?.data?.message || fallback;

export const crmApi = {
  profile: () => data(axiosInstance.get(`${BASE}/profile`)),
  saveProfile: (body) => data(axiosInstance.put(`${BASE}/profile`, body)),
  uploadLogo: (file) => {
    const form = new FormData();
    form.append("logo", file);
    return data(axiosInstance.post(`${BASE}/profile/logo`, form, { headers: { "Content-Type": "multipart/form-data" } }));
  },

  summary: () => data(axiosInstance.get(`${BASE}/summary`)),
  board: (params) => data(axiosInstance.get(`${BASE}/board`, { params })),
  analytics: (params) => data(axiosInstance.get(`${BASE}/analytics`, { params })),
  clients: (params) => data(axiosInstance.get(`${BASE}/clients`, { params })),
  client: (id) => data(axiosInstance.get(`${BASE}/clients/${id}`)),
  createClient: (body) => data(axiosInstance.post(`${BASE}/clients`, body)),
  updateClient: (id, body) => data(axiosInstance.put(`${BASE}/clients/${id}`, body)),
  deleteClient: (id) => data(axiosInstance.delete(`${BASE}/clients/${id}`)),
  // Moving a client between stages. Lost and cancelled need a reason.
  setClientStatus: (id, body) => data(axiosInstance.post(`${BASE}/clients/${id}/status`, body)),

  uploadFiles: (clientId, files) => {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    return data(
      axiosInstance.post(`${BASE}/clients/${clientId}/files`, form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000,
      }),
    );
  },
  deleteFile: (fileId) => data(axiosInstance.delete(`${BASE}/files/${fileId}`)),

  enquiryLinks: () => data(axiosInstance.get(`${BASE}/enquiries/links`)),
  addEnquiry: (enquiryId) => data(axiosInstance.post(`${BASE}/enquiries/${enquiryId}/client`)),

  createQuotation: (clientId, body) => data(axiosInstance.post(`${BASE}/clients/${clientId}/quotations`, body)),
  updateQuotation: (id, body) => data(axiosInstance.put(`${BASE}/quotations/${id}`, body)),
  deleteQuotation: (id) => data(axiosInstance.delete(`${BASE}/quotations/${id}`)),
  sendQuotation: (id, body) => data(axiosInstance.post(`${BASE}/quotations/${id}/send`, body)),
  setQuotationStatus: (id, status) => data(axiosInstance.post(`${BASE}/quotations/${id}/status`, { status })),

  createInvoice: (clientId, body) => data(axiosInstance.post(`${BASE}/clients/${clientId}/invoices`, body)),
  sendInvoice: (id, body) => data(axiosInstance.post(`${BASE}/invoices/${id}/send`, body)),
  cancelInvoice: (id, reason) => data(axiosInstance.post(`${BASE}/invoices/${id}/cancel`, { reason })),

  createPayment: (clientId, body) => data(axiosInstance.post(`${BASE}/clients/${clientId}/payments`, body)),
  deletePayment: (id) => data(axiosInstance.delete(`${BASE}/payments/${id}`)),

  // Money going the other way: what the vendor pays out on this job to the
  // people they hired. The client's amount less these is the profit left.
  vendorPayments: (clientId) => data(axiosInstance.get(`${BASE}/clients/${clientId}/vendor-payments`)),
  createVendorPayment: (clientId, body) => data(axiosInstance.post(`${BASE}/clients/${clientId}/vendor-payments`, body)),
  updateVendorPayment: (id, body) => data(axiosInstance.put(`${BASE}/vendor-payments/${id}`, body)),
  deleteVendorPayment: (id) => data(axiosInstance.delete(`${BASE}/vendor-payments/${id}`)),

  addNote: (clientId, body) => data(axiosInstance.post(`${BASE}/clients/${clientId}/notes`, { body })),
  deleteNote: (noteId) => data(axiosInstance.delete(`${BASE}/notes/${noteId}`)),
  sendReminder: (clientId) => data(axiosInstance.post(`${BASE}/clients/${clientId}/reminders`)),
  calendar: (from, to) => data(axiosInstance.get(`${BASE}/calendar`, { params: { from, to } })),

  // Who a client belongs to, and the people who can be given one.
  setClientOwner: (id, ownerId) => data(axiosInstance.post(`${BASE}/clients/${id}/owner`, { ownerId })),
  owners: () => data(axiosInstance.get(`${BASE}/owners`)),
  team: () => data(axiosInstance.get(`${BASE}/team`)),
  inviteTeamMember: (body) => data(axiosInstance.post(`${BASE}/team`, body)),
  updateTeamMember: (id, body) => data(axiosInstance.put(`${BASE}/team/${id}`, body)),
  removeTeamMember: (id) => data(axiosInstance.delete(`${BASE}/team/${id}`)),

  // WhatsApp. The vendor connects their provider once in Settings; after that
  // these send for them instead of opening wa.me in a tab.
  whatsapp: () => data(axiosInstance.get(`${BASE}/whatsapp`)),
  connectWhatsapp: (body) => data(axiosInstance.put(`${BASE}/whatsapp`, body)),
  setWhatsappWebhookSecret: (secret) => data(axiosInstance.put(`${BASE}/whatsapp/webhook`, { secret })),
  setWhatsappWaba: (wabaId) => data(axiosInstance.put(`${BASE}/whatsapp/waba`, { wabaId })),
  disconnectWhatsapp: () => data(axiosInstance.delete(`${BASE}/whatsapp`)),
  whatsappQuotation: (id) => data(axiosInstance.post(`${BASE}/quotations/${id}/whatsapp`)),
  whatsappInvoice: (id) => data(axiosInstance.post(`${BASE}/invoices/${id}/whatsapp`)),
  whatsappReceipt: (id) => data(axiosInstance.post(`${BASE}/payments/${id}/whatsapp`)),

  // Templates. Submitting is all we can do - Meta approves, in its own time,
  // and the list is what reports the outcome.
  // The WhatsApp salesperson
  salesperson: () => data(axiosInstance.get(`${BASE}/whatsapp/salesperson`)),
  saveSalesperson: (body) => data(axiosInstance.put(`${BASE}/whatsapp/salesperson`, body)),
  switchSalesperson: (enabled) => data(axiosInstance.post(`${BASE}/whatsapp/salesperson/switch`, { enabled })),
  salespersonTemplates: () => data(axiosInstance.get(`${BASE}/whatsapp/salesperson/templates`)),
  sendSalespersonTemplates: () => data(axiosInstance.post(`${BASE}/whatsapp/salesperson/templates`)),
  salespersonChat: (id, action, body) => data(axiosInstance.post(`${BASE}/whatsapp/salesperson/chats/${id}/${action}`, body)),

  whatsappTemplates: () => data(axiosInstance.get(`${BASE}/whatsapp/templates`)),
  whatsappTemplateRaw: (name) =>
    data(axiosInstance.get(`${BASE}/whatsapp/templates/${encodeURIComponent(name)}/raw`)),
  createWhatsappTemplate: (body) => data(axiosInstance.post(`${BASE}/whatsapp/templates`, body)),
  whatsappWaba: () => data(axiosInstance.get(`${BASE}/whatsapp/waba`)),

  whatsappContacts: (params) => data(axiosInstance.get(`${BASE}/whatsapp/contacts`, { params })),
  saveWhatsappContact: (body) => data(axiosInstance.post(`${BASE}/whatsapp/contacts`, body)),

  // Our own record of every send. Wapzio keeps no message history.
  whatsappConversations: () => data(axiosInstance.get(`${BASE}/whatsapp/conversations`)),
  whatsappConversation: (key) => data(axiosInstance.get(`${BASE}/whatsapp/conversations/${key}`)),
  whatsappConversationReply: (key, body) =>
    data(axiosInstance.post(`${BASE}/whatsapp/conversations/${key}/reply`, body)),
  whatsappConversationTemplate: (key, body) =>
    data(axiosInstance.post(`${BASE}/whatsapp/conversations/${key}/template`, body)),
  saveWhatsappTemplateWording: (body) =>
    data(axiosInstance.put(`${BASE}/whatsapp/templates/wording`, body)),
  clearWhatsappOptOut: (clientId) =>
    data(axiosInstance.post(`${BASE}/clients/${clientId}/whatsapp/opt-in`)),
  whatsappConversationSeen: (key) =>
    data(axiosInstance.post(`${BASE}/whatsapp/conversations/${key}/seen`)),
  whatsappHistory: (params) => data(axiosInstance.get(`${BASE}/whatsapp/history`, { params })),

  // Free text, which WhatsApp only allows for 24 hours after the client
  // writes to the business. We cannot see when that was, so this can come
  // back saying the window has closed.
  // The document itself rather than a link to it, and photos or a map pin.
  // All session messages, so all bound by the 24-hour window.
  whatsappQuotationPdf: (id) => data(axiosInstance.post(`${BASE}/quotations/${id}/whatsapp/pdf`)),
  whatsappInvoicePdf: (id) => data(axiosInstance.post(`${BASE}/invoices/${id}/whatsapp/pdf`)),
  whatsappFile: (clientId, body) =>
    data(axiosInstance.post(`${BASE}/clients/${clientId}/whatsapp/file`, body)),

  // Broadcasts. Wapzio takes ONE set of variable values for the whole
  // campaign, so nothing here can personalise per recipient.
  whatsappAudience: (params) => data(axiosInstance.get(`${BASE}/whatsapp/audience`, { params })),
  whatsappCampaigns: () => data(axiosInstance.get(`${BASE}/whatsapp/campaigns`)),
  startWhatsappCampaign: (body) => data(axiosInstance.post(`${BASE}/whatsapp/campaigns`, body)),

  whatsappSendTemplate: (clientId, body) =>
    data(axiosInstance.post(`${BASE}/clients/${clientId}/whatsapp/template`, body)),
  whatsappReply: (clientId, body) =>
    data(axiosInstance.post(`${BASE}/clients/${clientId}/whatsapp/reply`, body)),

  // Public quotation page (no login).
  publicQuotation: (token) => data(axiosInstance.get(`/crm/public/quotations/${token}`)),
  respondToQuotation: (token, decision) => data(axiosInstance.post(`/crm/public/quotations/${token}/respond`, { decision })),
};

export const pdfPaths = {
  quotation: (id) => `${BASE}/quotations/${id}/pdf`,
  invoice: (id) => `${BASE}/invoices/${id}/pdf`,
  receipt: (id) => `${BASE}/payments/${id}/receipt`,
  export: () => `${BASE}/clients/export`,
};

/**
 * Fetch a file that needs the vendor's token and hand it to the browser.
 * PDFs open in a new tab (the tab is opened first, synchronously, so popup
 * blockers allow it); other files download.
 */
export const openFile = async (path, { filename, params, download = false } = {}) => {
  const tab = download ? null : window.open("", "_blank");
  try {
    const res = await axiosInstance.get(path, { params, responseType: "blob", timeout: 60000 });
    const url = URL.createObjectURL(res.data);
    if (tab) {
      tab.location.href = url;
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename || "download";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    if (tab) tab.close();
    // A blob error body hides the JSON message; read it back out.
    const blob = error?.response?.data;
    if (blob instanceof Blob) {
      try {
        const parsed = JSON.parse(await blob.text());
        throw new Error(parsed.message || "Could not open the file.");
      } catch (inner) {
        throw inner instanceof SyntaxError ? new Error("Could not open the file.") : inner;
      }
    }
    throw new Error(errorMessage(error, "Could not open the file."));
  }
};
