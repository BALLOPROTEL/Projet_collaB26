export function renderAppShell() {
  return `
  <div class="shell">
    <a class="skip-link" href="#catalogue">Aller au catalogue</a>

    <header class="topbar">
      <a class="brand" href="#top" aria-label="Collector.shop — accueil">
        <span class="brand-mark" aria-hidden="true">C</span>
        <span class="brand-lockup">
          <strong class="brand-name">Collector.shop</strong>
          <span class="brand-tagline">Objets choisis, histoires partagées</span>
        </span>
      </a>

      <nav class="site-nav" aria-label="Navigation principale">
        <a href="#catalogue">Catalogue</a>
      </nav>

      <div class="actions">
        <button id="login-btn" class="btn btn-primary">Se connecter</button>

        <div id="profile-menu-wrap" class="profile-menu-wrap hidden">
          <button
            id="profile-trigger"
            class="profile-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded="false"
            aria-controls="profile-menu"
          >
            <span id="profile-trigger-avatar" class="profile-trigger-avatar" aria-hidden="true">U</span>
            <span id="profile-trigger-label" class="profile-trigger-label">Mon profil</span>
            <span class="profile-trigger-chevron" aria-hidden="true">⌄</span>
          </button>

          <div id="profile-menu" class="profile-menu hidden" role="menu" aria-label="Menu du profil">
            <div class="profile-menu-header">
              <span class="profile-menu-overline">Compte connecté</span>
              <strong id="profile-menu-username">Utilisateur</strong>
            </div>

            <a href="#account-panel" role="menuitem">Mon profil</a>
            <a href="#listing-panel" role="menuitem">Publier une annonce</a>
            <a id="profile-admin-link" href="#admin-panel" class="hidden" role="menuitem">Administration</a>

            <div class="profile-menu-separator" aria-hidden="true"></div>
            <button id="profile-logout" type="button" role="menuitem">Se déconnecter</button>
          </div>
        </div>
      </div>
    </header>

    <main id="top">
      <section class="hero" aria-labelledby="page-title">
        <div class="hero-copy">
          <div class="eyebrow">Marketplace de collection</div>
          <h1 id="page-title">Des pièces qui méritent une deuxième histoire.</h1>
          <p>
            Collector.shop rassemble des objets singuliers proposés par la communauté,
            avec une expérience simple pour découvrir, publier et transmettre.
          </p>

          <div class="hero-actions">
            <a class="btn btn-primary" href="#catalogue">Explorer le catalogue</a>
            <a id="hero-publish-link" class="btn btn-link hidden" href="#listing-panel">Publier un objet</a>
          </div>

          <div id="auth-status" class="status" role="status"></div>
        </div>

        <aside class="hero-art" aria-hidden="true">
          <div class="hero-art-ring hero-art-ring-large"></div>
          <div class="hero-art-ring hero-art-ring-small"></div>
          <div class="hero-art-card hero-art-card-main">
            <span class="hero-art-label">Collector</span>
            <strong>C</strong>
            <small>shop</small>
          </div>
          <div class="hero-art-card hero-art-card-side">
            <span>collect</span>
            <span>share</span>
            <span>rediscover</span>
          </div>
        </aside>
      </section>

      <section id="catalogue" class="content catalogue-section" aria-labelledby="catalogue-title" tabindex="-1">
        <div class="section-head">
          <div>
            <div class="eyebrow">Sélection actuelle</div>
            <h2 id="catalogue-title">Objets disponibles</h2>
            <p class="section-lead">Une vitrine claire, sans bruit visuel, centrée sur chaque pièce.</p>
          </div>

          <div class="section-tools">
            <span id="catalog-count" class="catalog-count" aria-live="polite"></span>
            <button id="refresh-btn" class="btn btn-ghost">Actualiser</button>
          </div>
        </div>

        <p id="catalog-status" class="catalog-status" role="status"></p>
        <div id="catalog" class="grid" aria-busy="false"></div>

        <div id="private-area" class="private-area hidden">
          <aside id="account-panel" class="panel account-panel hidden" tabindex="-1" aria-labelledby="account-title">
            <div class="account-kicker">Espace personnel</div>
            <div class="panel-heading">
              <div>
                <div class="eyebrow">Mon compte</div>
                <h3 id="account-title">Votre profil</h3>
              </div>
              <span class="panel-state">En ligne</span>
            </div>
            <div id="me-output" class="account-summary" aria-live="polite">
              <p class="muted">Chargement de votre profil…</p>
            </div>
            <a class="account-shortcut" href="#listing-panel">Publier un nouvel objet <span aria-hidden="true">→</span></a>
          </aside>

          <section id="listing-panel" class="panel listing-panel hidden" tabindex="-1" aria-labelledby="listing-title">
            <div class="panel-heading listing-heading">
              <div>
                <div class="eyebrow">Nouvelle annonce</div>
                <h3 id="listing-title">Mettre un objet en ligne</h3>
                <p class="panel-intro">Quelques informations suffisent. La photo reste facultative.</p>
              </div>
              <span class="form-step">01 / Publication</span>
            </div>

            <form id="listing-form" class="listing-form">
              <div class="field">
                <label for="listing-title-input">Titre de l’objet</label>
                <input id="listing-title-input" name="title" placeholder="Titre de l'objet" required maxlength="120" autocomplete="off" />
                <small>Ex. édition limitée, pressage original, figurine vintage…</small>
              </div>

              <div class="field">
                <label for="listing-description">Description</label>
                <textarea id="listing-description" name="description" placeholder="Description" required></textarea>
                <small>État, édition, particularité ou détail utile à l’acheteur.</small>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="listing-price">Prix</label>
                  <div class="price-input">
                    <input id="listing-price" name="price" type="number" step="0.01" min="0" placeholder="Prix en €" required inputmode="decimal" />
                    <span aria-hidden="true">€</span>
                  </div>
                </div>

                <div class="field">
                  <label for="listing-photo">Photo <span class="optional">(facultative)</span></label>
                  <input id="listing-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help" />
                  <small id="photo-help">JPG, PNG ou WebP · 10 Mo maximum.</small>
                </div>
              </div>

              <div class="form-submit">
                <p id="listing-message" class="form-message" role="status" aria-live="polite"></p>
                <button class="btn btn-primary" type="submit">Publier l'annonce</button>
              </div>
            </form>
          </section>

          <section id="admin-panel" class="panel admin-panel hidden" aria-labelledby="admin-title">
            <div class="panel-heading admin-heading">
              <div>
                <div class="eyebrow">Administration</div>
                <h3 id="admin-title">Vue d’ensemble</h3>
                <p class="panel-intro">Consultez les annonces publiées et gardez une vue simple sur l’activité du catalogue.</p>
              </div>
              <button id="admin-check-btn" class="btn btn-ghost">Actualiser</button>
            </div>
            <div id="admin-output" class="admin-summary" aria-live="polite">
              <p class="muted">Les statistiques seront affichées ici.</p>
            </div>
          </section>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="footer-main">
        <div class="footer-brand-block">
          <div class="footer-brand-row">
            <span class="brand-mark brand-mark-footer" aria-hidden="true">C</span>
            <strong>Collector.shop</strong>
          </div>
          <p>Une marketplace sobre pour donner une nouvelle vie aux objets que l’on choisit de garder, vendre ou transmettre.</p>
        </div>

        <nav class="footer-nav" aria-label="Navigation de pied de page">
          <span>Navigation</span>
          <a href="#catalogue">Catalogue</a>
          <a id="footer-account-link" href="#account-panel" class="hidden">Mon compte</a>
          <a id="footer-publish-link" href="#listing-panel" class="hidden">Publier une annonce</a>
        </nav>

        <div class="footer-note">
          <span>Collector.shop</span>
          <p>Objets de collection · vente entre membres · expérience simple.</p>
        </div>
      </div>

      <div class="footer-bottom">
        <span>Collector.shop</span>
        <span>Conçu pour mettre les objets au premier plan.</span>
      </div>
    </footer>
  </div>
`;
}
