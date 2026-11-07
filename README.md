# Escalier en bois, version légère

Une page web qui dessine et calcule un escalier en bois à partir de quelques cotes relevées sur place.
Elle tourne dans le navigateur, sans serveur et sans connexion.

**Auteur : Daniel Requejo, menuisier charpentier.**

**En ligne, sans rien installer : https://danielou.github.io/escalier-bois/**

> Licence : EUPL-1.2. Gratuit, sans compte, sans publicité.

## Ce que fait l'outil

Douze champs : la forme, la hauteur à monter, le reculement, le dégagement au pied, la 2e direction, la cage et le
jour en U, le choix du giron, la largeur des marches, l'épaisseur du plancher haut, le nombre de rampes.

Dix formes :
- droit ;
- palier dans l'alignement ;
- quart tournant à palier, à gauche ou à droite ;
- quart tournant balancé, à gauche ou à droite ;
- U à palier, à gauche ou à droite ;
- U balancé, à gauche ou à droite.

En retour :
- le nombre de hauteurs, la hauteur de marche, le giron, la pente ;
- les contrôles : module 2h + g, hauteur, giron, emmarchement, dégagement, marches par volée, place occupée,
  plus petit collet des marches balancées, échappée ;
- la vue de dessus et la vue de côté, cotées ;
- la liste de débit et le volume de bois ;
- trois fichiers DXF (vue de dessus, vue de côté, limon à plat avec un carré témoin de 100 mm pour vérifier
  l'échelle à l'impression).

Tous les autres réglages (bois, assemblages, rampe, plaquette, méthode de balancement…) prennent des valeurs de
départ courantes. Elles sont listées dans `moteur/defauts.js`.

## Pour qui

- Le menuisier ou le charpentier qui veut un premier tracé, un débit et un DXF avant l'épure.
- L'amateur qui prépare un escalier et veut savoir si la place suffit.

## Ses limites

- **Ce n'est pas un calcul de structure.** Aucune section n'est vérifiée en charge.
- **Le DTU 36.3 reste la règle.** Les contrôles de la page en reprennent les bornes courantes ; ils ne remplacent
  pas sa lecture, ni celle des normes qu'il cite (garde-corps : NF P01-012).
- Pas de crémaillère, pas de marche de départ riche, pas de contremarches assemblées, pas de réglage fin du
  balancement : ces cas demandent la version complète, qui n'est pas publiée.
- Les cas particuliers (angle hors d'équerre, mur biais, colimaçon, échelle de meunier) ne sont pas traités.
- Un escalier se trace à l'échelle 1 avant de couper. Le DXF aide, il ne dispense pas de l'épure.

## L'ouvrir

Télécharger le dossier, puis ouvrir `index.html` dans un navigateur récent (Firefox, Chrome, Edge, Safari).
Rien à installer. Les quatre fichiers de `moteur/` doivent rester à côté de la page.

```
index.html        la page
moteur/           le calcul : escalier-calcul.js, balancement.js, dxf.js, defauts.js
```

Pour les développeurs : le calcul ne touche pas à l'écran. Sous node, les quatre fichiers se chargent l'un après
l'autre dans le même contexte (`defauts.js`, `dxf.js`, `balancement.js`, `escalier-calcul.js`), puis
`calcul(p)`, `controles(p, c)`, `debit(p, c)`, `pieceDessus(p, c)`, `pieceElevation(p, c)`, `pieceLimon(p, c)`.

## D'où vient le savoir

L'outil est né à l'atelier de Daniel Requejo, menuisier charpentier de métier. Les règles de tracé et les valeurs
de départ viennent de sa pratique. Elles ont été vérifiées dans ces ouvrages :

- **Petit traité d'escaliers pour l'Air du Bois**, de sylvainlefrancomtois, charpentier escaliéteur (L'Air du Bois,
  pas-à-pas 237, licence CC BY-NC-SA 3.0). La méthode du cercle pour la zone de balancement en vient, ainsi que le
  bois laissé au-dessus des nez dans le limon. Merci à lui.
- **DTU 36.3**, escaliers en bois et garde-corps associés ; **NF P01-012** pour les garde-corps.
- Raymond Chaise, *Les escaliers en béton armé* (1978), pour le balancement à fraction de l'axe.
- Étienne Barberot, *Traité pratique de menuiserie*.
- A.-J. Roubo, *L'Art du menuisier* (édition de 1878) ; A. Paulin Desormeaux, *Menuiserie en bâtiments* (1828).
- Chapuis, cours sur l'escalier balancé.
- *Le Bouvet*, revue des métiers du bois : les articles sur les escaliers (index des n° 1 à 220).

Aucun texte ni aucune figure de ces ouvrages n'est repris dans le code. Seules des règles de métier le sont.

## Contributions

Les propositions de modification du code ne sont pas acceptées pour l'instant. Les signalements de problème sont
les bienvenus (onglet « Issues »). La licence permet à chacun de faire sa propre copie et de la modifier.

## Un café ?

L'outil est gratuit. S'il vous a fait gagner du temps sur un chantier, vous pouvez offrir un café à
l'auteur sur Ko-fi : https://ko-fi.com/danieldesalpes

## Licence

© 2026 Daniel Requejo. Sous licence EUPL.

**EUPL-1.2**, licence publique de l'Union européenne. Texte officiel en français dans `LICENCE` (Journal officiel
de l'UE, L 128 du 19/05/2017), en anglais dans `LICENSE` ; les deux versions font également foi.
