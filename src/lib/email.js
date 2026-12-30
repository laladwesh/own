// hello@avinashgupta.in, assembled from parts instead of hardcoded in every file that needs it —
// a light anti-spam measure, not real protection. JSON-LD (if it ever carries an email) may keep
// a literal copy; schema.org expects a plain string there.
const USER = "hello";
const DOMAIN = "avinashgupta.in";

export const CONTACT_EMAIL = [USER, DOMAIN].join("@");

export const mailto = (subject, body) => {
  const params = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}${params.length ? `?${params.join("&")}` : ""}`;
};
