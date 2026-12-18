import React from "react";
import { Phone } from "lucide-react";

/**
 * The round avatar beside a contact: the first letter of their name, or a
 * phone icon when there is no name to take a letter from. A contact known
 * only by number used to get "9" (the number's first digit), which reads as
 * a count or a badge rather than a person.
 */
const ContactAvatar = ({ name, className = "crm-inbox-avatar" }) => {
  const first = String(name ?? "").trim().charAt(0);
  const letter = /\p{L}/u.test(first) ? first.toUpperCase() : "";
  return (
    <span className={className} aria-hidden="true">
      {letter || <Phone size={16} strokeWidth={2} />}
    </span>
  );
};

export default ContactAvatar;
