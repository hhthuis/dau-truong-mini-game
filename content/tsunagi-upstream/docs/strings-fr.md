# Tsunagi's words, in English and French

Made from `src/strings.ts` by `pnpm docs:make`; a test fails if the two differ, so this list is never out of date.

**The French has not yet been reviewed by a native reader.** If a line reads wrongly or unnaturally, please
open a *Fix a translation* issue with the string's name. `{name}` and the other braces are filled in when shown. A line
with `One` at the end of its name is the singular, said in English and French when the count is 1.

| Name | English | French |
| --- | --- | --- |
| `board` | Tsunagi board, {size} by {size} | Grille Tsunagi, {size} sur {size} |
| `boardShape` | Tsunagi board, {cols} by {rows} | Grille Tsunagi, {cols} sur {rows} |
| `boardHex` | Tsunagi board of hexagons, {size} across | Grille Tsunagi d'hexagones, {size} de large |
| `boardHexShape` | Tsunagi board of hexagons, {rows} rows | Grille Tsunagi d'hexagones, {rows} rangées |
| `marble` | marble {n}, row {row}, column {col} | bille {n}, rangée {row}, colonne {col} |
| `portal` | portal {mark}, between row {row}, column {col} and row {row2}, column {col2} | portail {mark}, entre la rangée {row}, colonne {col} et la rangée {row2}, colonne {col2} |
| `undo` | Undo | Annuler |
| `restart` | Restart | Recommencer |
| `check` | Check | Vérifier |
| `cheat` | Cheat | Tricher |
| `cheatTitle` | Draws one unfinished line. A solve that used it counts as helped. | Trace une ligne inachevée. Un niveau résolu avec cette aide compte comme assisté. |
| `keyboardHelp` | Tsunagi keyboard board. Arrow keys move; Enter or Space begins or ends a line on a marble. Escape cancels a line. On hexagons, Q and E reach the other neighbours. | Grille Tsunagi au clavier. Les flèches permettent de se déplacer; Entrée ou Espace commence ou termine une ligne sur une bille. Échap annule une ligne. Sur les hexagones, Q et E mènent aux autres cases voisines. |
| `keyboardCell` | Row {row}, column {col} | Rangée {row}, colonne {col} |
| `hint` | Press a marble and drag to its partner. Drag back to shorten a line; tap a marble to clear it. | Appuyez sur une bille et glissez jusqu'à sa jumelle. Revenez en arrière pour raccourcir une ligne; touchez une bille pour effacer sa ligne. |
| `progress` | {joined} of {pairs} joined · {percent}% of the board | {joined} sur {pairs} paires reliées · {percent} % de la grille |
| `fullButEmpty` | Every pair joined; {n} cells are still empty. | Toutes les paires sont reliées; {n} cases sont encore vides. |
| `solved` | Solved. Every pair is joined and every cell is filled. | Résolu. Toutes les paires sont reliées et toutes les cases sont remplies. |
| `strokesLeft` | {left} of {limit} strokes left. | Il reste {left} traits sur {limit}. |
| `outOfStrokes` | Out of strokes. Restart to try again. | Plus de traits. Recommencez pour réessayer. |
| `boomIn` | An explosion in {n} strokes. | Une explosion dans {n} traits. |
| `boomNext` | The next stroke sets off an explosion. | Le prochain trait déclenche une explosion. |
| `boom` | Boom! A line was cut back to half. | Boum! Une ligne a été raccourcie de moitié. |
| `blast` | Blast! A line was wiped, and the one beside it cut back to half. | Kaboum! Une ligne a été effacée, et sa voisine raccourcie de moitié. |
| `checkMissing` | {n} pairs are not joined yet: their marbles are flashing. | {n} paires ne sont pas encore reliées : leurs billes clignotent. |
| `checkEmpty` | Every pair is joined; {n} cells are still empty. | Toutes les paires sont reliées; {n} cases sont encore vides. |
| `helpExplosionsOff` | Explosions are off: a solve counts as helped. | Les explosions sont désactivées : un niveau résolu ainsi compte comme assisté. |
| `helpExplosionsSoft` | Explosions are softened: a solve counts as helped. | Les explosions sont adoucies : un niveau résolu ainsi compte comme assisté. |
| `helpCheated` | Cheat has been used: a solve counts as helped. | Vous avez triché : un niveau résolu ainsi compte comme assisté. |
| `zoomLabel` | Move and zoom the board | Déplacer la grille et zoomer |
| `zoomIn` | Zoom in | Zoom avant |
| `zoomOut` | Zoom out | Zoom arrière |
| `fit` | Fit | Ajuster |
| `up` | Up | Haut |
| `down` | Down | Bas |
| `left` | Left | Gauche |
| `right` | Right | Droite |
| `difficulty` | Difficulty | Difficulté |
| `difficultyOf` | {n} of 5 | {n} sur 5 |
| `difficultySays` | How hard this level measured among this size's levels: its corners, the guessing it asks for, the cells you cannot fill by forced moves, and its longest line. | La difficulté mesurée de ce niveau parmi ceux de sa taille : ses coins, les essais qu'il demande, les cases qu'on ne peut pas remplir par des coups forcés, et sa plus longue ligne. |
| `teaches` | New: {what} | Nouveau : {what} |
| `teachesSays` | This block's new idea: its 15th level shows it gently. | La nouvelle idée de ce bloc : son 15e niveau la montre en douceur. |
| `tests` | Block's test | Épreuve du bloc |
| `testsSays` | This block's test: its 16th level uses its twist hard. | L'épreuve de ce bloc : son 16e niveau pousse sa particularité à fond. |
| `bridges` | Bridges | Ponts |
| `bridgesSays` | A bridge is crossed by two lines: one straight across, a different one straight down. Neither may turn on it, and both must cross. | Deux lignes traversent un pont : l'une tout droit à l'horizontale, l'autre tout droit à la verticale. Aucune ne peut y tourner, et les deux doivent le traverser. |
| `walls` | Walls | Murs |
| `wallsSays` | No line may cross a wall, or go into a blocked cell. | Aucune ligne ne peut traverser un mur ni entrer dans une case bloquée. |
| `waypoints` | Waypoints | Points de passage |
| `waypointsSays` | A ring on a cell is a waypoint: the line of its colour must pass through it, and no other line may. | Un anneau sur une case est un point de passage : la ligne de sa couleur doit y passer, et aucune autre ligne ne peut le faire. |
| `wrap` | Wrap | Bords reliés |
| `wrapSays` | The edges join: a line leaving one side comes back in on the other. Drag off an edge onto its faded copy, then carry on from the line's end on the far side. | Les bords se rejoignent : une ligne qui sort d'un côté revient par l'autre. Glissez au-delà d'un bord sur sa copie pâle, puis continuez depuis le bout de la ligne, de l'autre côté. |
| `explosions` | Explosions | Explosions |
| `explosionsSays` | Every few strokes, a drawn line is broken: cut back to half, or on the hardest boards wiped with a line beside it cut too. The count under the board says when the next one goes off. The same strokes always break the same line, and the stroke that solves the level sets nothing off. | Après chaque série de quelques traits, une ligne tracée se brise : raccourcie de moitié ou, sur les grilles les plus difficiles, effacée, sa voisine étant elle aussi raccourcie. Le compte sous la grille indique quand viendra la prochaine. Les mêmes traits brisent toujours la même ligne, et le trait qui résout le niveau ne déclenche rien. |
| `strokes` | Stroke limit | Traits limités |
| `strokesSays` | Only so many strokes: every time you lift your finger having changed the board, one is spent, and Undo gives none back. Run out before it is solved and Restart gives you them all again. | Un nombre limité de traits : chaque fois que vous levez le doigt après avoir changé la grille, un trait est dépensé, et Annuler n'en rend aucun. Si vous n'en avez plus avant d'avoir résolu le niveau, Recommencer vous les rend tous. |
| `sparse` | Few lines | Peu de lignes |
| `sparseSays` | Fewer pairs than a board this size usually has, so each line is long and has far to go. No new rule: the distance is the difficulty. | Moins de paires que d'habitude pour une grille de cette taille, donc chaque ligne est longue et va loin. Aucune règle nouvelle : la distance fait la difficulté. |
| `portals` | Portals | Portails |
| `portalsSays` | Two rings alike are a portal. A line that goes into one comes out of the other, going the same way, and both rings are cells it fills. Each portal is gone through by exactly one line, once. Point at a ring, or tap it, to see its partner. | Deux anneaux pareils forment un portail. Une ligne qui entre dans l'un ressort par l'autre, dans la même direction, et les deux anneaux sont des cases qu'elle remplit. Chaque portail est traversé par une seule ligne, une seule fois. Pointez ou touchez un anneau pour voir son jumeau. |
| `hexagon` | Hexagon | Hexagone |
| `hexagonSays` | A honeycomb: every cell has six neighbours, so a line may run up and down, side to side, and along both slants. | Un nid d'abeilles : chaque case a six voisines, donc une ligne peut aller de haut en bas, d'un côté à l'autre et le long des deux diagonales. |
