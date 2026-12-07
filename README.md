# [PROJECT_NAME]

Une plateforme qui réunit les petites boutiques tunisiennes (vêtements, cuisine maison, bijoux, cosmétiques, fait main) qui vendent aujourd'hui surtout sur Instagram, Facebook et TikTok.

Projet front-end : HTML5, CSS3, Bootstrap 5 (CDN), JavaScript (modules ES). Pas de framework, pas d'outil de build.

## Lancer le projet

Les modules JavaScript et le chargement des fichiers JSON ne fonctionnent pas en ouvrant le fichier directement (`file://`).

1. Installer l'extension **Live Server** dans VS Code.
2. Clic droit sur `index.html` puis **Open with Live Server**.

## Comptes de démo

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| Client | `client@demo.tn` | `demo1234` |
| Vendeur (Dar Lella) | `vendeur1@demo.tn` | `demo1234` |
| Vendeurs des boutiques 2 à 8 | `vendeur2@demo.tn` … `vendeur8@demo.tn` | `demo1234` |

Pour remettre les données de démo à zéro : bouton **Réinitialiser** sur `styleguide.html`.

## Structure

```
assets/          images et icônes
css/
  variables.css  toutes les décisions de design (couleurs, polices, espacements…)
  main.css       surcharges de Bootstrap + composants partagés
  pages/         styles propres à une page
js/
  config.js      réglages (nom, devise, numéro WhatsApp de test…)
  api.js         SEUL fichier qui lit/écrit les données
  components.js  navbar, footer, cartes, messages
  utils.js       petites fonctions utiles
  pages/         un fichier par page
data/            données de démo (JSON)
```

## Choix techniques

- **Une seule porte d'accès aux données** : toutes les pages passent par `js/api.js`. Aujourd'hui il utilise les JSON + `localStorage`. Pour brancher un vrai backend, il suffit de réécrire l'intérieur de ses fonctions.
- **Design modifiable en un fichier** : `css/variables.css`.
- **Mobile d'abord** : les styles de base sont pour téléphone, les `@media (min-width: …)` ajoutent la version ordinateur.
- **Sécurité** : tout texte saisi par un utilisateur passe par `escapeHtml()` avant d'être affiché. L'authentification est factice (démo uniquement).
- **WhatsApp** : les numéros des boutiques de démo sont faux. Pour tester, mettez votre numéro dans `TEST_WHATSAPP_NUMBER` (`js/config.js`).

## Documentation

- [docs/PHASES.md](docs/PHASES.md) : ce qui a été fait à chaque phase, les choix et les tests.
- [docs/TECHNIQUES.md](docs/TECHNIQUES.md) : ce qui est utilisé de Bootstrap et de JavaScript à chaque phase, et à quoi ça sert.

## Renommer le projet

Rechercher/remplacer `[PROJECT_NAME]` dans tout le dossier (VS Code : `Ctrl+Shift+H`).
