# Test QI · L’observatoire de l’esprit

**Lien : https://passcool17.github.io/test-qi/**

Application web (PWA) en français, pensée pour le téléphone en portrait (Samsung Galaxy S20 FE). Six épreuves aux questions générées au hasard, environ 20 minutes, puis une **estimation ludique** du score sur l’échelle habituelle (moyenne 100, écart type 15), avec sa marge d’erreur.

## État

Version **1.0.1**. Fonctionne hors ligne après la première visite, s’installe sur l’écran d’accueil. Toutes les données restent sur le téléphone (`localStorage`, clé `testqi.historique`).

## Fonctions

- **Six épreuves** enchaînées, chacune avec une courte présentation illustrée et 1 ou 2 essais corrigés (non comptés) :
  1. **Matrices** (raisonnement logique) : grilles 3×3 en SVG générées par règles (nombre, forme, remplissage, rotation, traits en « ou exclusif », addition). 12 questions adaptatives, 60 s max chacune.
  2. **Suites de nombres** (raisonnement numérique) : 8 niveaux de règles. 10 questions adaptatives, 50 s max.
  3. **Rotation mentale** (vision dans l’espace) : polyominos chiraux en relief ; une pièce tournée parmi trois reflets. 12 questions adaptatives, 25 s max.
  4. **Mémoire des chiffres** (mémoire de travail) : empan endroit, de 4 à 10 chiffres, 2 essais par longueur.
  5. **Recherche de symboles** (vitesse de traitement) : 16 glyphes dessinés pour l’app, 90 s chrono.
  6. **Réflexes** (temps de réaction) : médiane de 10 essais, départs anticipés pénalisés.
- Barre de progression en étoiles, **pause** (le chrono s’arrête, aussi quand on quitte l’app) et **quitter** avec confirmation.
- **Résultat** : score estimé, intervalle à 90 %, courbe en cloche, barres par épreuve, phrase d’interprétation et note honnête bien visible.
- **Historique** : liste des tests, graphique d’évolution avec la marge de chaque test, effacement avec confirmation.
- Illustrations SVG faites main, animations douces (désactivées si « réduire les animations » est activé), sons et ambiance synthétisés en Web Audio (bouton son, démarrage au premier toucher).
- Aucun item copié d’un test publié (pas de planches de Raven, pas d’ICAR). Graine aléatoire par test (`seed` gardée dans l’historique).

## Méthode de score

1. **Matrices, suites, rotation** : test adaptatif. Chaque item a un niveau 1 à 8 (difficulté b = −2,45 + 0,7 × (niveau − 1)). Après chaque réponse, le niveau θ est estimé par **EAP** (modèle logistique, pente 1,6, devinette c = 1/nombre d’options, a priori normal N(0,1)) ; l’item suivant vise ce niveau. Le z de l’épreuve = θ, sa fidélité = 1 − erreur standard².
2. **Normes adultes approximatives**, tirées de la littérature (pas d’étalonnage propre) :
   - empan de chiffres : z = (meilleure longueur − 6,5) / 1,25 ;
   - symboles : z = (justes − erreurs, ramené à 90 s − 30) / 8 ;
   - réflexes : z = (285 + 35 si tactile − médiane en ms) / 45 − 0,08 par départ anticipé (max 5).
   Fidélités supposées : mémoire 0,75, symboles 0,80, réflexes 0,70.
3. **Composite** : moyenne pondérée des z (matrices 0,80 ; suites 0,72 ; rotation 0,65 ; mémoire 0,60 ; symboles 0,55 ; réflexes 0,30), remise à variance 1 en supposant une corrélation de 0,30 entre épreuves. Score = 100 + 15 × z, borné à 55–145. Chaque épreuve est aussi affichée sur l’échelle 100 ± 15.
4. **Marge d’erreur** : erreur de mesure combinée (Σ poids² × (1 − fidélité)) / variance du composite, plus 0,2 écart type d’incertitude ajoutée parce que les normes sont approximatives. Intervalle à 90 % = ± 1,645 × 15 × erreur. Avec un test complet, environ ± 8 à 10 points.

Le code est dans `js/score.js` (calcul), `js/gen.js` (générateurs), `js/render.js` (dessins des items).

**Important** : c’est une estimation ludique, pas un QI officiel ni un outil médical.

## Tests

```bash
npm install
npm test          # 12 tests Node : générateurs et score, dont un audit visuel de 16 000 matrices
npm run test:ui   # 12 vérifications Playwright à 412x915 (parcours démo complet, historique, hors ligne, pause, effacement, 0 erreur console)
BASE_URL=https://passcool17.github.io/test-qi npm run test:ui   # même parcours sur le site publié
```

`?demo=1` (réservé aux tests, non affiché) raccourcit chaque épreuve. Captures dans `../test-qi-shots/`. `npm run icons` régénère les PNG depuis `icons/icon.svg`.

À chaque publication : changer `VERSION` dans `sw.js` et `js/app.js`.

## Historique des versions

- **1.0.1** : matrices corrigées. Deux mauvaises réponses pouvaient se ressembler parfaitement (par exemple deux cercles qui ne diffèrent que par une rotation invisible). Chaque case a maintenant une « clé visuelle » (rotation ramenée à la symétrie de la forme) et les six choix doivent être visuellement différents. Test d'audit : 16 000 items, 0 doublon (214 avant la correction).
- **1.0.0** : première version.

## Crédits

- Basé sur **[NeuroMap](https://github.com/maxmila0219-alt/neuromap)** par **[maxmila0219-alt](https://github.com/maxmila0219-alt)**, licence MIT (« Copyright (c) 2026 NeuroMap contributors », voir `LICENSE`). Les générateurs de matrices et de suites, le calcul EAP, le composite pondéré et la correction tactile des réflexes sont adaptés de NeuroMap. Ce projet est publié sous la même licence MIT.
- Illustrations, icône, glyphes et sons créés pour cette app.

## Prochaines étapes possibles

- Ajuster les normes après quelques vrais passages sur le S20 FE (surtout réflexes et symboles, sensibles à l’écran).
- Option d’âge pour des normes par tranche d’âge.
- Export / import de l’historique.
