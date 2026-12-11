import { friendlyRoles } from "./ui-utils.js";

export function renderAccount(container, account, fallbackUsername) {
  const doc = container.ownerDocument;
  const username = String(account.username ?? fallbackUsername ?? "Utilisateur");
  const roles = friendlyRoles(Array.isArray(account.roles) ? account.roles : []);
  function element(tag, className, text) {
    const node = doc.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const avatar = element("div", "profile-avatar", String(account.username ?? fallbackUsername ?? "U").slice(0, 1).toUpperCase());
  avatar.setAttribute("aria-hidden", "true");
  const copy = element("div", "profile-copy");
  const roleList = element("div", "role-list");
  roleList.setAttribute("aria-label", "Rôles du compte");
  for (const role of roles) roleList.append(element("span", "role-badge", role));
  copy.append(element("p", "profile-label", "Connecté en tant que"), element("strong", "profile-name", username), roleList);
  container.replaceChildren(avatar, copy);
}
