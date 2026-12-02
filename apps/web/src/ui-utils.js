export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function formatPrice(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR"
  }).format(value);
}

export function friendlyRoles(roles) {
  const known = [];
  if (roles.includes("ADMIN")) known.push("Administrateur");
  if (roles.includes("USER")) known.push("Membre");
  return known.length ? known : ["Membre"];
}
