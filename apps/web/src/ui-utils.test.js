import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, formatPrice, friendlyRoles } from "./ui-utils.js";

test("escapeHtml neutralise les caractères HTML sensibles", () => {
  assert.equal(
    escapeHtml('<script>"x" & \'y\'</script>'),
    "&lt;script&gt;&quot;x&quot; &amp; &#039;y&#039;&lt;/script&gt;"
  );
});

test("formatPrice formate un prix en euros français", () => {
  const formatted = formatPrice(49);
  assert.match(formatted, /49,00/);
  assert.match(formatted, /€/);
});

test("friendlyRoles traduit uniquement les rôles métier connus", () => {
  assert.deepEqual(friendlyRoles(["USER"]), ["Membre"]);
  assert.deepEqual(friendlyRoles(["ADMIN", "USER"]), ["Administrateur", "Membre"]);
  assert.deepEqual(friendlyRoles([]), ["Membre"]);
});
