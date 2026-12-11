import test from "node:test";
import assert from "node:assert/strict";
import { renderAccount } from "./account-view.js";

function fixture() {
  const doc = {
    createElement(tag) {
      return {
        tag, className: "", textContent: "", children: [], attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...nodes) { this.children.push(...nodes); },
        replaceChildren(...nodes) { this.children = nodes; }
      };
    }
  };
  return Object.assign(doc.createElement("section"), { ownerDocument: doc });
}

test("account render preserves classes and writes API data only as literal text", () => {
  const container = fixture();
  const username = '<b data-security-fixture="profile">Exemple</b>';
  renderAccount(container, { username, roles: ["USER", "ADMIN", "<b>unknown</b>"] }, null);
  const [avatar, copy] = container.children;
  assert.equal(avatar.className, "profile-avatar");
  assert.equal(avatar.attributes["aria-hidden"], "true");
  assert.equal(avatar.textContent, "<");
  assert.equal(copy.className, "profile-copy");
  assert.equal(copy.children[0].textContent, "Connecté en tant que");
  assert.equal(copy.children[1].tag, "strong");
  assert.equal(copy.children[1].className, "profile-name");
  assert.equal(copy.children[1].textContent, username);
  assert.deepEqual(copy.children[1].children, []);
  const roles = copy.children[2];
  assert.equal(roles.attributes["aria-label"], "Rôles du compte");
  assert.deepEqual(roles.children.map(node => node.textContent), ["Administrateur", "Membre"]);
  assert.ok(roles.children.every(node => node.tag === "span" && node.className === "role-badge"));
});

test("account render preserves fallback and replaces previous content", () => {
  const container = fixture();
  renderAccount(container, { roles: null }, "camille");
  assert.equal(container.children[0].textContent, "C");
  assert.equal(container.children[1].children[1].textContent, "camille");
  renderAccount(container, {}, null);
  assert.equal(container.children.length, 2);
  assert.equal(container.children[0].textContent, "U");
  assert.equal(container.children[1].children[1].textContent, "Utilisateur");
  assert.deepEqual(container.children[1].children[2].children.map(node => node.textContent), ["Membre"]);
});
