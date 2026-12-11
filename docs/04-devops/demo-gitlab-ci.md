# Démonstration GitLab CI/CD — archive historique

> GitHub Actions est le pipeline de référence depuis la migration. Ce document ne constitue pas une procédure opérationnelle.

La version historique et les anciennes commandes restent accessibles dans l'historique Git. Les termes Actions, Run workflow et workflow_dispatch sont propres à GitHub Actions et ne doivent pas être présentés comme une procédure GitLab.

Pour la soutenance actuelle, utiliser :
- [Démonstration GitHub Actions](demo-github-actions.md)
- [Démonstration Jenkins](demo-jenkins.md)
- [Comparaison CI/CD](comparaison-cicd.md)
- [Preuves de certification du 10/12/2026](preuves-cicd-2026-12-10.md)
- [Migration GitLab vers GitHub](migration-gitlab-github.md)

## Retrait du pipeline historique — FINAL-07

Le fichier [.gitlab-ci.yml historique](https://github.com/BALLOPROTEL/Projet_collaB26/blob/86268b8da39affb115d6f85770de8d6001cabc67/.gitlab-ci.yml) reste consultable dans Git, mais est retiré de l'arbre actif : son contrôle SCM attendait encore GitLab alors que Jenkins utilise GitHub. Les workflows GitHub Actions et Jenkins actuels sont conservés, de même que les preuves de migration. Ne pas réactiver l'ancien pipeline.
