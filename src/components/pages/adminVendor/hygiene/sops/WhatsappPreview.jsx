// A live preview of how an item will look on WhatsApp while it is edited (HygieneTrack sops/whatsapp-preview.tsx):
// one question per message ("3 of 8"), reply buttons (at most 3; more choices are numbered), English / Hindi / Marathi
// (Marathi falls back to Hindi, then English). Not a real message: nothing is sent.
import React from "react";
import { canFail, REFERENCE_ICONS, REFERENCE_LABELS } from "./sopShared";

const MAX_BUTTONS = 3;

const WORDS = {
  en: {
    counter: (n, t) => `${n} of ${t}`,
    reference: "Reference For The Next Question",
    proof: {
      photo: "Please send a photo as evidence.",
      video: "Please send a short video of it.",
      audio: "Please send a voice note about it.",
      file: "Please send the file (as a document).",
      text: "Please add a comment.",
      location: "Please share your location.",
    },
    tapButton: "Tap a button to answer.",
    yes: "Yes",
    no: "No",
    done: "Done",
    notDone: "Not Done",
    confirm: "I confirm",
    number: "Reply with the number.",
    numberUnit: (u) => `Reply with the number in ${u}.`,
    temperature: "Reply With The Temperature In °C",
    text: "Reply with your answer.",
    photo: "Send a photo.",
    photos: (m) => `Send up to ${m} photos.`,
    choiceNumbered: "Reply with the number of your choice.",
    evidence: { photo: "A photo is also needed.", number: "A number is also needed.", comment: "A comment is also needed." },
    optional: "Optional: reply skip to leave it out.",
  },
  hi: {
    counter: (n, t) => `${t} में से ${n}`,
    reference: "अगले सवाल के लिए नमूना",
    proof: {
      photo: "कृपया सबूत के लिए एक फ़ोटो भेजें।",
      video: "कृपया इसका एक छोटा वीडियो भेजें।",
      audio: "कृपया इसके बारे में एक वॉइस नोट भेजें।",
      file: "कृपया फ़ाइल (डॉक्यूमेंट के रूप में) भेजें।",
      text: "कृपया एक टिप्पणी लिखें।",
      location: "कृपया अपनी लोकेशन भेजें।",
    },
    tapButton: "जवाब देने के लिए बटन दबाएँ।",
    yes: "हाँ",
    no: "नहीं",
    done: "हो गया",
    notDone: "नहीं हुआ",
    confirm: "पुष्टि करें",
    number: "संख्या लिखकर भेजें।",
    numberUnit: (u) => `संख्या ${u} में लिखकर भेजें।`,
    temperature: "तापमान °C में लिखकर भेजें।",
    text: "अपना जवाब लिखकर भेजें।",
    photo: "एक फ़ोटो भेजें।",
    photos: (m) => `${m} तक फ़ोटो भेजें।`,
    choiceNumbered: "अपनी पसंद का नंबर लिखकर भेजें।",
    evidence: { photo: "एक फ़ोटो भी भेजनी होगी।", number: "एक संख्या भी भेजनी होगी।", comment: "एक टिप्पणी भी लिखनी होगी।" },
    optional: "ज़रूरी नहीं: छोड़ने के लिए skip लिखें।",
  },
  mr: {
    counter: (n, t) => `${t} पैकी ${n}`,
    reference: "पुढच्या प्रश्नासाठी नमुना",
    proof: {
      photo: "कृपया पुरावा म्हणून एक फोटो पाठवा.",
      video: "कृपया त्याचा एक छोटा व्हिडिओ पाठवा.",
      audio: "कृपया त्याबद्दल एक व्हॉइस नोट पाठवा.",
      file: "कृपया फाइल (डॉक्युमेंट म्हणून) पाठवा.",
      text: "कृपया एक टिप्पणी लिहा.",
      location: "कृपया तुमचे लोकेशन पाठवा.",
    },
    tapButton: "उत्तर देण्यासाठी बटण दाबा.",
    yes: "हो",
    no: "नाही",
    done: "झाले",
    notDone: "झाले नाही",
    confirm: "पुष्टी करा",
    number: "संख्या लिहून पाठवा.",
    numberUnit: (u) => `संख्या ${u} मध्ये लिहून पाठवा.`,
    temperature: "तापमान °C मध्ये लिहून पाठवा.",
    text: "तुमचे उत्तर लिहून पाठवा.",
    photo: "एक फोटो पाठवा.",
    photos: (m) => `${m} पर्यंत फोटो पाठवा.`,
    choiceNumbered: "तुमच्या निवडीचा नंबर लिहून पाठवा.",
    evidence: { photo: "एक फोटोही पाठवावा लागेल.", number: "एक संख्याही पाठवावी लागेल.", comment: "एक टिप्पणीही लिहावी लागेल." },
    optional: "आवश्यक नाही: वगळण्यासाठी वगळा लिहा.",
  },
};

const fmt = (n) => String(n).replace("-", "−");

export default function WhatsappPreview({ item, number, total, language, references = [] }) {
  const t = WORDS[language] || WORDS.en;
  const pick = (en, hi, mr) => {
    if (language === "mr" && mr && mr.trim()) return mr;
    if ((language === "hi" || language === "mr") && hi && hi.trim()) return hi;
    return en || "";
  };
  const question = pick(item.text.en, item.text.hi, item.text.mr).trim();
  const help = pick(item.help.en || "", item.help.hi, item.help.mr).trim();
  const missingHindi = language === "hi" && !(item.text.hi || "").trim();
  const missingMarathi = language === "mr" && !(item.text.mr || "").trim();
  const shown = missingMarathi ? ((item.text.hi || "").trim() ? "hi" : "en") : missingHindi ? "en" : language;

  let how = "";
  let buttons = [];
  let numbered = [];
  switch (item.type) {
    case "yes_no":
      how = t.tapButton;
      buttons = [t.yes, t.no];
      break;
    case "done_not_done":
      how = t.tapButton;
      buttons = [t.done, t.notDone];
      break;
    case "acknowledgement":
      how = t.tapButton;
      buttons = [t.confirm];
      break;
    case "number":
      how = (item.unit || "").trim() ? t.numberUnit(item.unit.trim()) : t.number;
      break;
    case "temperature":
      how = t.temperature;
      break;
    case "text":
      how = t.text;
      break;
    case "photo":
      how = t.photo;
      break;
    case "photos":
      how = t.photos(item.max_photos || 0);
      break;
    case "multiple_choice": {
      const choices = (item.choices || []).map((c) => pick(c.en, c.hi, c.mr).trim()).filter(Boolean);
      if (choices.length <= MAX_BUTTONS) {
        how = t.tapButton;
        buttons = choices;
      } else {
        how = t.choiceNumbered;
        numbered = choices;
      }
      break;
    }
    default:
      break;
  }

  const evidence = item.evidence_rule ? t.evidence[item.evidence_rule] : null;
  const proofs = item.proof_requirements || [];
  const proofPrompts = [
    ...(proofs.includes("photo") && item.type !== "photo" && item.type !== "photos" ? [t.proof.photo] : []),
    ...(proofs.includes("video") ? [t.proof.video] : []),
    ...(proofs.includes("audio") ? [t.proof.audio] : []),
    ...(proofs.includes("file") ? [t.proof.file] : []),
    ...(proofs.includes("text") && item.type !== "text" ? [t.proof.text] : []),
    ...(proofs.includes("geo_tag") || proofs.includes("geo_fence") ? [t.proof.location] : []),
  ];
  const fails = canFail(item);
  let range = null;
  if (fails && (item.type === "number" || item.type === "temperature")) {
    const unit = item.type === "temperature" ? "°C" : (item.unit || "").trim();
    const u = unit ? ` ${unit}` : "";
    if (item.range_min != null && item.range_max != null)
      range = `Allowed: ${fmt(item.range_min)} to ${fmt(item.range_max)}${u}. Outside it the reading is saved and flagged.`;
    else if (item.range_min != null) range = `Allowed: ${fmt(item.range_min)}${u} or higher. Below it the reading is saved and flagged.`;
    else range = `Allowed: ${fmt(item.range_max ?? 0)}${u} or lower. Above it the reading is saved and flagged.`;
  }
  const onFail =
    fails && (item.on_fail.reason || item.on_fail.photo)
      ? item.on_fail.reason && item.on_fail.photo
        ? "If the item fails, a reason and a photo are asked before the next question."
        : item.on_fail.reason
          ? "If the item fails, a reason is asked before the next question."
          : "If the item fails, a photo is asked before the next question."
      : null;

  return (
    <figure style={{ margin: 0 }} aria-label="WhatsApp Preview">
      <figcaption className="hy-label">How It Looks In WhatsApp</figcaption>
      <div className="hy-sop-wa" lang={shown}>
        {[...references]
          .sort((a, b) => a.position - b.position)
          .map((r) => (
            <div key={r.id} className="hy-sop-wa-bubble">
              {r.kind === "note" ? (
                <p>{r.note_text}</p>
              ) : (
                <>
                  <p>
                    <span aria-hidden="true">{REFERENCE_ICONS[r.kind]} </span>
                    {REFERENCE_LABELS[r.kind]}
                    {r.file_name ? ` · ${r.file_name}` : ""}
                  </p>
                  {r.kind !== "audio" ? <p className="hy-muted" style={{ fontSize: 12 }}>{t.reference}</p> : null}
                </>
              )}
            </div>
          ))}
        <div className="hy-sop-wa-bubble">
          <p className="hy-muted" style={{ fontSize: 12 }}>
            {t.counter(number, total)}
          </p>
          <p style={{ fontWeight: 700 }}>{question || <span className="hy-muted">The item text appears here.</span>}</p>
          {help ? <p className="hy-muted">{help}</p> : null}
          {numbered.length > 0 ? (
            <ol style={{ margin: "4px 0", paddingLeft: 20 }}>
              {numbered.map((c, i) => (
                <li key={`${i}-${c}`}>{c}</li>
              ))}
            </ol>
          ) : null}
          <p>{how}</p>
          {evidence ? <p>{evidence}</p> : null}
          {!item.mandatory ? <p className="hy-muted">{t.optional}</p> : null}
        </div>
        {proofPrompts.length > 0 ? (
          <>
            <p className="hy-muted" style={{ fontSize: 12, margin: "4px 0" }}>
              Then, One By One
            </p>
            {proofPrompts.map((p) => (
              <div key={p} className="hy-sop-wa-bubble">
                <p>{p}</p>
              </div>
            ))}
          </>
        ) : null}
        {buttons.map((b, i) => (
          <div key={`${i}-${b}`} className="hy-sop-wa-btn">
            {b}
          </div>
        ))}
      </div>
      {missingHindi ? <p className="hy-sop-hint">No Hindi text yet: English is shown.</p> : null}
      {missingMarathi ? (
        <p className="hy-sop-hint">
          {shown === "hi" ? "No Marathi text yet: Hindi is shown." : "No Marathi text yet: English is shown."}
        </p>
      ) : null}
      {range ? <p className="hy-sop-hint">{range}</p> : null}
      {onFail ? <p className="hy-sop-hint">{onFail}</p> : null}
    </figure>
  );
}
