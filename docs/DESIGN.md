# Système de design FlowReader

« Calme, lisible, rapide. » Ce document décrit le système tel qu’il est défini dans
`web/src/index.css`. Ce fichier fait foi : si une valeur diffère entre ce document et le
CSS, c’est le CSS qui a raison et ce document qu’il faut corriger.

## 1. Thèmes et palette

Trois thèmes, appliqués par une classe sur `<html>` (`applyTheme` dans
`web/src/stores/prefsStore.ts`, doublé par `public/theme-init.js` pour éviter un flash au
chargement) :

- **Clair** (« papier ») : valeurs du bloc `@theme`, sans classe.
- **Sépia** (lecture longue) : classe `.sepia`.
- **Sombre** (« Deep Forest », jamais de noir ni de blanc purs) : classe `.dark`.

La préférence « Auto » suit `prefers-color-scheme` (clair ou sombre). Un token absent d’un
thème hérite de la valeur claire (cases « = clair » ci-dessous).

### Surfaces

| Token | Rôle | Clair | Sépia | Sombre |
|---|---|---|---|---|
| `carbon` | fond de l’application | `#F6F4EE` | `#F1E7D0` | `#0F1311` |
| `carbon-light` | surface surélevée : volets, cartes, modales | `#FFFFFF` | `#FBF4E4` | `#161B18` |
| `carbon-dark` | surface creuse : rail du segmented, survol | `#EFECE4` | `#E8DCC2` | `#0B0E0C` |
| `line` | filets entre lignes et volets | `#E4E0D6` | `#DFD1B5` | `#252C28` |
| `select` | ligne sélectionnée, entrée de navigation courante | `#E8F1EA` | `#ECE6CF` | `#18291F` |

### Encre

| Token | Rôle | Clair | Sépia | Sombre |
|---|---|---|---|---|
| `paper-white` | texte principal | `#1A1C19` | `#3B2F24` | `#E7E9E4` |
| `paper-muted` | texte secondaire, métadonnées | `#5F625B` | `#6B5A47` | `#9BA39C` |

Le nom `paper-white` est historique : c’est l’encre principale, sombre en clair et claire
en sombre.

### Marque : vert forêt

| Token | Rôle | Clair | Sépia | Sombre |
|---|---|---|---|---|
| `nature` | actions, liens, état « non lu » | `#1B6B43` | `#2D5F34` | `#45D18A` |
| `nature-light` | survol des boutons pleins | `#23804F` | `#3B7A44` | `#6BE0A5` |
| `nature-dark` | voile des modales | `#0A2E1B` | `#1C3320` | `#0E1C12` |
| `nature-soft` | fond des puces, résumé IA | `#E4EFE8` | `#E6E6CC` | `#163024` |
| `on-nature` | texte sur un fond `nature` | `#FFFFFF` | = clair | `#062012` |
| `ring` | contour de focus | `#1B6B43` | `#3B7A44` | `#45D18A` |

### Accent : terracotta

| Token | Rôle | Clair | Sépia | Sombre |
|---|---|---|---|---|
| `earth` | favoris (étoile) | `#B4532A` | `#9A4A2A` | `#E8946F` |
| `earth-light` | variante claire | `#C9714F` | = clair | `#EDA585` |
| `on-earth` | texte sur un fond `earth` | `#FFFFFF` | = clair | `#2A0F05` |

### Sémantique

| Token | Rôle | Clair | Sépia | Sombre |
|---|---|---|---|---|
| `danger` | erreurs, suppression | `#A8401A` | = clair | `#F08A65` |

## 2. Typographie

Polices auto-hébergées (`@fontsource`, importées dans `web/src/main.tsx`) : aucune requête
vers un tiers, mises en cache hors ligne par le service worker.

| Token | Familles | Usage |
|---|---|---|
| `--font-serif` | Newsreader Variable, Newsreader, Georgia, serif | titres (`h1`–`h6` par défaut), titres d’articles |
| `--font-sans` | Inter Variable, Inter, system-ui, sans-serif | interface (corps par défaut) |
| `--font-reading` | Newsreader Variable, Newsreader, Georgia, serif | corps des articles (option « Serif ») |
| `--font-legible` | Atkinson Hyperlegible, Inter Variable, system-ui, sans-serif | option de lecture « Lisible » |

Échelle utilisée dans l’interface :

- Titres d’écran : serif, 32 px, graisse 600, interlignage 1,1, approche −0,015 em.
- Titre d’article dans le lecteur : serif, `clamp(1.8rem, 1.4rem + 1.4vw, 2.5rem)`,
  interlignage 1,13.
- Corps d’interface : 15 px ; texte secondaire 13–14 px ; segmented 13 px.
- En-têtes de groupe (jour, sections) : 12 px, graisse 600, capitales, approche 0,06 em,
  couleur `paper-muted`.
- Titres de liste : deux lignes maximum (`clamp-title`) ; extrait : une ligne
  (`clamp-excerpt`, ordinateur uniquement).

Corps des articles (`.magazine-content`), piloté par les préférences du lecteur :

- Taille `--reader-size` : 19 px par défaut, de 15 à 26 px.
- Interlignage `--reader-leading` : 1,5 (serré), **1,65** (normal, défaut), 1,85 (aéré).
- Mesure : 58 ch (étroite), **66 ch** (moyenne, défaut), 76 ch (large) ; le token
  `--reader-measure` vaut 68 ch. Cible : 50 à 75 caractères par ligne.
- Paragraphes espacés de 1,15 em, `text-wrap: pretty`, césure automatique sous 640 px.
- Liens soulignés (soulignement à 45 % de la couleur, plein au survol), couleur `nature`.

## 3. Rayons, ombres, espacements

Rayons : `--radius-xs` 0,375 rem (6 px, contour de focus) · `--radius-sm` 0,625 rem
(10 px) · `--radius-md` 0,875 rem (14 px) · `--radius-lg` 1,25 rem (20 px) ·
`--radius-xl` 1,75 rem (28 px). Les boutons, puces et segmented sont en pilule
(`rounded-full`), les champs en `rounded-xl`, les cartes en `rounded-2xl`.

Ombres (redéfinies, plus denses, en thème sombre) :

| Token | Usage | Clair |
|---|---|---|
| `--shadow-soft` | cartes, panneaux | `0 1px 2px rgba(26,28,25,.05), 0 4px 16px -8px rgba(26,28,25,.10)` |
| `--shadow-lift` | éléments flottants (bouton « retour en haut », annonce de nouveaux articles) | `0 12px 32px -12px rgba(26,28,25,.18)` |
| `--shadow-float` | surfaces au-dessus de tout : lecteur en superposition, recherche, tiroir, cartes du mode focus | `0 24px 60px -20px rgba(10,46,27,.28)` |

Densité et mise en page (`:root`, dans `@layer base`) :

| Token | Valeur | Rôle |
|---|---|---|
| `--row-py` | 8 px | marge verticale d’une ligne de liste |
| `--thumb-w` × `--thumb-h` | 56 × 42 px | vignette d’une ligne |
| `--reader-measure` | 68 ch | mesure de lecture de référence |
| `--sidebar-w` | 248 px | largeur de la barre latérale |

Les espacements suivent l’échelle Tailwind (pas de 4 px). Les en-têtes de groupe font
32 px de haut, avec 20 px de marge horizontale.

## 4. Composants

Classes définies dans `@layer components` ; toujours les réutiliser plutôt que recomposer
des utilitaires.

- **Boutons** — tous ont une hauteur minimale de 44 px (`min-h-11`), un retour
  `active:scale` et un état `disabled` à opacité réduite.
  - `.btn-primary` : pilule pleine `nature`, texte `on-nature`. Une seule action
    principale par écran.
  - `.btn-secondary` : pilule bordée `nature` à 35 %, texte `nature` ; se remplit au survol.
  - `.btn-ghost` : texte `paper-muted`, sans bordure ; actions tertiaires (« Annuler »).
  - `.icon-btn` : bouton rond 44 × 44 px bordé de vert.
  - `.tool-btn` : bouton d’icône 44 × 44 px sans bordure (barres d’outils), `paper-muted`
    qui passe à `paper-white` au survol.
- **Champs** — `.input-field` : fond `carbon-light`, bordure `line`, `rounded-xl`,
  placeholder `paper-muted`, anneau vert à 25 % au focus. Toujours un `<label>` associé.
- **Segmented** — `.segmented` : rail `carbon-dark` en pilule ; boutons de 36 px,
  13 px, le bouton actif (`aria-pressed` ou `aria-checked="true"`) passe sur
  `carbon-light` avec une ombre légère.
- **Cartes** — `.surface-card` (fond `carbon-light`, bordure `line`, `rounded-2xl`,
  `--shadow-soft`) ; `paper-panel` pour les panneaux. Grille magazine : `article-grid`
  (colonnes d’environ 20 rem, 5 au maximum).
- **Lignes de liste** — `ArticleRow` : ligne source (avatar, flux, heure), titre sur deux
  lignes, extrait sur une ligne, méta, vignette 56 × 42 ; actions révélées au survol et au
  focus (`hover-actions`), toujours visibles sur écran tactile. Navigation : `.nav-item`
  (44 px, ligne courante en `select` et graisse 600). En-tête de jour collant :
  `date-group`.
- **Puces** — `.chip` : fond `nature-soft`, texte `nature`, 12 px graisse 600.
- **Modales** — voile `nature-dark` à 50 %, contenu `.surface-card` ; feuille ancrée en
  bas sur mobile, centrée sur ordinateur. `role="dialog"`, `aria-modal`, titre relié par
  `aria-labelledby`, fermeture par Échap et clic sur le voile, focus rendu à l’élément
  d’origine.
- **Toasts** — pilule `.surface-card` fixée en bas au centre, `role="status"`, une action
  `.btn-primary` compacte (36 px) et une action `.btn-ghost` pour refuser
  (`UpdateToast`).
- **Raccourcis** — `.kbd` pour afficher une touche.

## 5. Accessibilité

- **Contrastes** — texte courant ≥ 4,5:1 sur toutes les surfaces où il apparaît ; icônes
  porteuses de sens ≥ 3:1. Vérifié automatiquement par `web/scripts/check-contrast.mjs`
  (voir § 7) pour les trois thèmes ; la CI échoue en dessous du seuil.
- **Cibles** — 44 × 44 px minimum pour tout élément interactif (`min-h-11`, `w-11 h-11`).
  Les variantes compactes (36–40 px) sont réservées aux contrôles groupés (segmented,
  toasts) et aux lignes qui offrent une autre cible.
- **Focus** — `:focus-visible` : contour 2 px `ring`, décalé de 2 px. Jamais de
  suppression du contour sans remplacement visible (`.nav-item` remplace le contour par
  un fond `carbon-dark`). Le focus n’apparaît qu’au clavier.
- **`sr-only`** — pour compléter un libellé visuel ambigu (« Non lu : », nom du flux
  après « Ajouter », compteurs), et pour les annonces `aria-live`. Les icônes décoratives
  portent `aria-hidden`, les icônes seules ont un `aria-label` ou un `label`.
- **Mouvement réduit** — `prefers-reduced-motion: reduce` ramène animations et
  transitions à 0,01 ms et désactive le défilement doux ; le code JavaScript consulte
  `prefersReducedMotion()` avant tout défilement animé.
- **États** — l’information n’est jamais portée par la couleur seule : « non lu » combine
  la pastille verte, la graisse et un texte `sr-only` ; les erreurs ont un texte lisible et
  `role="alert"`.

## 6. Règles d’usage

**Vert (`nature`)** : actions (bouton principal, liens, icônes d’action), état « non lu »,
sélection et focus, contenus produits par l’application (résumé IA, puces). C’est la
seule couleur d’action.

**Terracotta (`earth`)** : uniquement les favoris (étoile, balayage vers la gauche en liste et en magazine). Dans Focus, le balayage gauche garde un article dans « Plus tard » et utilise le vert de l’horloge. Ne jamais l’utiliser pour une action générique, une
alerte ou une décoration.

**Rouge (`danger`)** : erreurs et actions destructrices, rien d’autre.

À ne pas faire :

- Ajouter une couleur, un hexadécimal en dur ou une nuance hors tokens dans un composant
  (exception tolérée : les pastilles de thème du réglage d’apparence, qui montrent la
  couleur du thème cible). Une nouvelle couleur passe par `index.css` dans les trois
  thèmes, avec sa paire ajoutée au contrôle de contraste.
- Ajouter des ombres plus lourdes que `--shadow-float` ou empiler les ombres : la
  hiérarchie se fait d’abord par la surface (`carbon` / `carbon-light` / `carbon-dark`)
  et les filets `line`.
- Animer sans raison : une animation doit expliquer un changement d’état (apparition
  d’une modale, retour d’un geste). Pas d’animation en boucle décorative, pas de durée
  au-delà de 0,45 s, et toujours compatible avec le mouvement réduit.
- Utiliser du noir pur ou du blanc pur en thème sombre.

## 7. Contrôle de contraste

`web/scripts/check-contrast.mjs` (Node, sans dépendance) lit les déclarations
`--color-*` des blocs `@theme`, `.sepia` et `.dark` de `index.css`, calcule le rapport
WCAG 2.1 et sort en code 1 si une paire est sous son seuil. Paires vérifiées dans chacun
des trois thèmes :

| Texte / icône | Fond | Seuil |
|---|---|---|
| `paper-white`, `paper-muted` | `carbon`, `carbon-light`, `carbon-dark`, `select` | 4,5:1 |
| `on-nature` | `nature` | 4,5:1 |
| `nature` (liens, actions) | `carbon-light` | 4,5:1 |
| `earth` (usage icône) | `carbon-light` | 3:1 |

Lancer : `cd web && node scripts/check-contrast.mjs`. Le job `web` de
`.github/workflows/ci.yml` l’exécute avant `tsc`, `eslint` et le build.

### Exceptions de contraste

Aucune. Les 33 paires passent avec les valeurs actuelles (paire la plus juste :
`paper-muted` sur `carbon-dark` en sépia, 4,86:1). Toute exception future doit être
ajoutée à la liste `EXCEPTIONS` du script **et** justifiée ici.
