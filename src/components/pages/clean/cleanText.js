// The words of the cleaning photo page in the three languages of the WhatsApp messages (English, Hindi, Marathi).
export const LANGUAGES = [
  ["en", "English"],
  ["hi", "हिन्दी"],
  ["mr", "मराठी"],
];

const en = {
  hello: "Hi {name}",
  event: "Event on {date}",
  daily: "Cleaning for {date}",
  cleanBy: "Clean and send photos by {time}",
  finishFrom: "Add photos here after the event starts, from {time}. Before work starts, you can add photos that show the areas are clean.",
  rule: "Return every area clean. Take the photo from the same place as the example.",
  fine: "Possible fine: {amount}",
  example: "Example: how it looks when clean",
  before: "Photo before work",
  beforeHint: "Shows the area was clean when you got it.",
  after: "Photo after cleaning",
  camera: "Take photo",
  gallery: "Choose photo",
  uploading: "Saving photo…",
  added: "Added",
  ready: "Photo added. Press Send below.",
  sent: "Sent. The venue is checking it.",
  clean: "Clean",
  again: "Not clean yet. Please clean it and add a new photo.",
  problem: "Problem: {problem}",
  closed: "This area is closed.",
  view: "View {n}",
  send: "Send photos to the venue",
  sending: "Sending…",
  missing: "Add a photo of every view of an area, then press Send.",
  sentAll: "Thank you. The venue will check your photos. You will get a WhatsApp message if something is not clean.",
  completed: "This work is finished. Thank you.",
  cancelled: "This work was cancelled. You do not need to do anything.",
  expired: "This link is too old. Please call the venue.",
  wrong: "This link is not correct. Open it again from the WhatsApp message.",
  offline: "No internet. Check your connection and try again.",
  busy: "Too many tries. Wait a minute and try again.",
  tooBig: "This photo is too large. Please choose another one.",
  failed: "That did not work. Please try again.",
  retry: "Try again",
  loading: "Loading…",
};

const hi = {
  hello: "नमस्ते {name}",
  event: "{date} का कार्यक्रम",
  daily: "{date} की सफ़ाई",
  cleanBy: "{time} तक सफ़ाई करके फ़ोटो भेजें",
  finishFrom: "कार्यक्रम शुरू होने के बाद, {time} से यहाँ फ़ोटो जोड़ें। काम शुरू करने से पहले आप साफ़ जगह की फ़ोटो जोड़ सकते हैं।",
  rule: "हर जगह साफ़ करके लौटाएँ। फ़ोटो उदाहरण वाली जगह से ही लें।",
  fine: "संभावित जुर्माना: {amount}",
  example: "उदाहरण: साफ़ होने पर ऐसी दिखती है",
  before: "काम से पहले की फ़ोटो",
  beforeHint: "इससे पता चलता है कि जगह आपको साफ़ मिली थी।",
  after: "सफ़ाई के बाद की फ़ोटो",
  camera: "फ़ोटो खींचें",
  gallery: "फ़ोटो चुनें",
  uploading: "फ़ोटो सेव हो रही है…",
  added: "जोड़ी गई",
  ready: "फ़ोटो जुड़ गई। नीचे भेजें दबाएँ।",
  sent: "भेज दी गई। वेन्यू इसे देख रहा है।",
  clean: "साफ़",
  again: "अभी साफ़ नहीं है। कृपया सफ़ाई करके नई फ़ोटो जोड़ें।",
  problem: "समस्या: {problem}",
  closed: "यह जगह बंद हो चुकी है।",
  view: "फ़ोटो {n}",
  send: "वेन्यू को फ़ोटो भेजें",
  sending: "भेजी जा रही है…",
  missing: "जगह की हर फ़ोटो जोड़ें, फिर भेजें दबाएँ।",
  sentAll: "धन्यवाद। वेन्यू आपकी फ़ोटो देखेगा। कुछ साफ़ न होने पर आपको WhatsApp पर संदेश मिलेगा।",
  completed: "यह काम पूरा हो गया है। धन्यवाद।",
  cancelled: "यह काम रद्द कर दिया गया है। आपको कुछ नहीं करना है।",
  expired: "यह लिंक पुराना हो गया है। कृपया वेन्यू को फ़ोन करें।",
  wrong: "यह लिंक सही नहीं है। इसे WhatsApp संदेश से फिर खोलें।",
  offline: "इंटरनेट नहीं है। कनेक्शन देखकर फिर कोशिश करें।",
  busy: "बहुत बार कोशिश हुई। एक मिनट रुककर फिर कोशिश करें।",
  tooBig: "यह फ़ोटो बहुत बड़ी है। कृपया दूसरी फ़ोटो चुनें।",
  failed: "यह नहीं हो पाया। कृपया फिर कोशिश करें।",
  retry: "फिर कोशिश करें",
  loading: "खुल रहा है…",
};

const mr = {
  hello: "नमस्कार {name}",
  event: "{date}चा कार्यक्रम",
  daily: "{date}ची स्वच्छता",
  cleanBy: "{time} पर्यंत स्वच्छता करून फोटो पाठवा",
  finishFrom: "कार्यक्रम सुरू झाल्यावर, {time} पासून इथे फोटो जोडा. काम सुरू करण्यापूर्वी तुम्ही स्वच्छ जागेचे फोटो जोडू शकता.",
  rule: "प्रत्येक जागा स्वच्छ करून परत द्या. फोटो उदाहरणातील जागेवरूनच काढा.",
  fine: "संभाव्य दंड: {amount}",
  example: "उदाहरण: स्वच्छ असताना अशी दिसते",
  before: "कामापूर्वीचा फोटो",
  beforeHint: "यावरून जागा तुम्हाला स्वच्छ मिळाली होती हे दिसते.",
  after: "स्वच्छतेनंतरचा फोटो",
  camera: "फोटो काढा",
  gallery: "फोटो निवडा",
  uploading: "फोटो सेव्ह होत आहे…",
  added: "जोडला",
  ready: "फोटो जोडला. खाली पाठवा दाबा.",
  sent: "पाठवला. व्हेन्यू तो तपासत आहे.",
  clean: "स्वच्छ",
  again: "अजून स्वच्छ नाही. कृपया स्वच्छता करून नवीन फोटो जोडा.",
  problem: "अडचण: {problem}",
  closed: "ही जागा बंद झाली आहे.",
  view: "फोटो {n}",
  send: "व्हेन्यूला फोटो पाठवा",
  sending: "पाठवत आहे…",
  missing: "जागेचा प्रत्येक फोटो जोडा, मग पाठवा दाबा.",
  sentAll: "धन्यवाद. व्हेन्यू तुमचे फोटो तपासेल. काही स्वच्छ नसल्यास तुम्हाला WhatsApp वर संदेश येईल.",
  completed: "हे काम पूर्ण झाले आहे. धन्यवाद.",
  cancelled: "हे काम रद्द झाले आहे. तुम्हाला काही करायचे नाही.",
  expired: "ही लिंक जुनी झाली आहे. कृपया व्हेन्यूला फोन करा.",
  wrong: "ही लिंक बरोबर नाही. WhatsApp संदेशातून ती पुन्हा उघडा.",
  offline: "इंटरनेट नाही. कनेक्शन तपासून पुन्हा प्रयत्न करा.",
  busy: "खूप वेळा प्रयत्न झाला. एक मिनिट थांबून पुन्हा प्रयत्न करा.",
  tooBig: "हा फोटो खूप मोठा आहे. कृपया दुसरा फोटो निवडा.",
  failed: "हे झाले नाही. कृपया पुन्हा प्रयत्न करा.",
  retry: "पुन्हा प्रयत्न करा",
  loading: "उघडत आहे…",
};

export const TEXT = { en, hi, mr };

/** The words of one language: t("hello", { name }). */
export const textOf = (language) => (key, values = {}) =>
  (TEXT[language]?.[key] ?? en[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

/** The key that explains a failed call, or null when only the server's own words can. */
export function problemKey(err) {
  if (!err?.response) return "offline";
  const { status, data } = err.response;
  if (status === 410) return { closed: "completed", cancelled: "cancelled" }[data?.error?.details?.reason] || "expired";
  if (status === 404) return "wrong";
  if (status === 413) return "tooBig";
  if (status === 429) return "busy";
  return status >= 500 ? "failed" : null;
}

/** Areas that Send would deliver: every view has a photo, and at least one is new. */
export const readyAreas = (job) =>
  job.tasks.filter(
    (t) => !t.closed && t.views.some((v) => v.after === "ready") && t.views.every((v) => v.after === "ready" || v.after === "clean")
  );
