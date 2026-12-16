# Cahier des charges — Fléchettes

Application de **marquage de parties de fléchettes**, utilisée entre amis sur un téléphone, une tablette ou un ordinateur. Ce document décrit le besoin fonctionnel uniquement : il ne dit rien de la technique, volontairement.

## 1. Contexte et contraintes

- Application web installable (PWA), utilisable **hors ligne**, sans compte et sans serveur : toutes les données restent sur l'appareil de l'utilisateur.
- Un seul appareil, un seul utilisateur à la fois (le « marqueur » saisit les lancers de tout le monde). Pas de synchronisation entre appareils.
- Volume : un usage personnel, quelques parties par semaine, quelques centaines à quelques milliers de parties sur la durée de vie de l'application. Quelques joueurs réguliers.
- Les données doivent survivre à la fermeture de l'application et au redémarrage de l'appareil.
- L'application évolue : de nouveaux **modes de jeu** et de nouvelles **statistiques** seront ajoutés, parfois longtemps après que des parties ont été jouées. Les parties déjà jouées doivent rester consultables et profiter des nouvelles statistiques.
- Pas encore de version publique : on peut encore changer la forme des données, mais ce ne sera plus le cas après la première mise en ligne.
- Une ancienne version de l'application stockait ses parties dans le `localStorage` du navigateur. Ces anciennes parties doivent pouvoir être importées une fois, depuis les réglages.

## 2. Vocabulaire

- **Joueur** : une personne, identifiée par son nom. Existe indépendamment des parties.
- **Partie** : une session de jeu entre 1 ou plusieurs joueurs, dans un **mode** donné, avec sa **configuration**.
- **Cible** : la cible de fléchettes. Une **section** est une zone qui rapporte des points : simple, double ou triple d'un numéro de 1 à 20 (par exemple `S20`, `D20`, `T20`), le centre simple (`SB`, 25 points), le centre double (`DB`, 50 points), et `OUT` (la fléchette est hors cible, 0 point).
- **Fléchette** (lancer) : une fléchette lancée, qui atterrit sur une section, à une position précise sur la cible (coordonnées).
- **Tour** : un joueur lance jusqu'à **3 fléchettes**, puis le tour est **confirmé** et c'est au joueur suivant. Un tour peut contenir 0, 1, 2 ou 3 fléchettes (0 = « passe »).
- **Manche** : un tour de chaque joueur.

## 3. Déroulement d'une partie (commun à tous les modes)

1. **Création** : l'utilisateur choisit un mode, sa configuration, et les joueurs (l'ordre de passage est l'ordre de sélection). Il peut créer un joueur à la volée en tapant un nom ; si un joueur du même nom existe déjà, il est réutilisé.
2. **Saisie** : le joueur courant lance ses fléchettes. Le marqueur saisit chaque fléchette en **touchant la section sur une cible dessinée à l'écran** (la position exacte du toucher est conservée) ou, au choix, avec une **grille de boutons** listant toutes les sections.
3. **Fin de tour** : après la 3e fléchette, ou plus tôt si le joueur le souhaite, le tour est **confirmé**. La confirmation peut être manuelle (bouton, raccourci clavier Entrée), ou **automatique** après un court délai (1,5 s) après la 3e fléchette si l'option est active dans les réglages. Confirmer un tour sans fléchette est possible (passe).
4. **Annulation (undo)** : à tout moment, le marqueur peut **annuler la dernière action** (dernière fléchette, ou dernière confirmation de tour, ce qui rouvre le tour du joueur précédent), autant de fois qu'il veut, jusqu'au début de la partie. Annuler la confirmation qui avait terminé la partie la rouvre.
5. **Fin de partie** : quand la condition de victoire du mode est remplie (et le tour confirmé), la partie est terminée : un écran de victoire affiche le gagnant (avec des confettis et un son), le classement et des statistiques de la partie. Depuis cet écran on peut **annuler** (reprendre la partie) ou lancer une **revanche** (nouvelle partie avec les mêmes joueurs et la même configuration).
6. **Reprise** : une partie non terminée peut être quittée et reprise plus tard, exactement là où elle en était (même joueur courant, mêmes lancers du tour en cours).
7. **Affichage pendant la partie** : le joueur courant, le numéro de manche, les fléchettes du tour en cours, les scores ou l'avancement de chaque joueur, l'historique des tours (par joueur, avec le détail des fléchettes), les sections utiles du moment mises en évidence sur la cible.

## 4. Modes de jeu

### 4.1 Double Out (301 ou 501)

- Configuration : score de départ (**301** ou **501**) ; option « sortie en double » (activée ou non).
- Chaque joueur part du score de départ. Chaque fléchette **retire** la valeur de sa section du score restant du joueur.
- **Bust** : si une fléchette ferait passer le score sous 0, ou, avec la sortie en double, à exactement 1, ou à 0 sans que la dernière fléchette soit un double, le joueur « bust » : ses fléchettes du tour restantes ne comptent plus et, à la confirmation, son score **revient à celui du début du tour**.
- **Victoire** : le premier joueur qui atteint exactement 0 (avec un double si l'option est active), en confirmant son tour.
- Aide : une **combinaison de finish suggérée** est affichée quand le score restant est finissable.
- Classement final : par score restant croissant.
- Statistiques de la partie, par joueur : fléchettes lancées, tours joués, moyenne par fléchette ou par tour, tentatives de finish (tours commencés à 170 ou moins), finishs réussis, meilleur finish (au total et en double).

### 4.2 Cricket

- Configuration : liste des **cibles** à fermer (par défaut 15, 16, 17, 18, 19, 20 et le centre, chacune regroupant les sections du numéro, ou `SB` et `DB` pour le centre).
- Chaque fléchette sur une cible compte pour **1 touche** (simple, y compris `SB`), **2** (double, y compris `DB`) ou **3** (triple). Une cible est **fermée** à 3 touches ; les touches au-delà ne comptent pas.
- **Victoire** : le premier joueur qui a fermé toutes les cibles, en confirmant son tour. (Pas de points dans cette version.)
- Classement : par nombre total de touches utiles, puis par ordre de passage.
- Affichage : un tableau par joueur (touches par cible, 0 à 3), les cibles non fermées du joueur courant mises en évidence.
- Statistiques de la partie, par joueur : cibles fermées, touches utiles, tours joués.

### 4.3 Halve It

- Configuration : une **séquence de manches**, chacune ayant un nom et un ensemble de sections cibles (par exemple 20, 19, 18, double, triple, bull…).
- La partie dure exactement autant de manches que la séquence, un tour par joueur et par manche.
- À chaque tour, seules comptent les fléchettes tombées sur une section cible de la manche en cours : leur valeur est **ajoutée** au score du joueur. Si **aucune** fléchette n'a touché la cible, le score du joueur est **divisé par deux** (arrondi au supérieur).
- **Victoire** : à la fin de la dernière manche, le joueur au score le plus élevé gagne ; égalité départagée par l'ordre de passage.
- Affichage : le nom de la manche en cours et ses sections mises en évidence.
- Statistiques de la partie, par joueur : fléchettes lancées, manches jouées, manches réussies, touches, score maximal et minimal encore atteignables.

### 4.4 À venir

- D'autres modes seront ajoutés (par exemple un **mode entraînement**, sans notion de tour ni de vainqueur, où l'on saisit simplement des fléchettes).
- Les règles d'un mode peuvent évoluer ; il faut pouvoir choisir ce que cela implique pour les parties déjà jouées.

## 5. Écrans et interactions hors partie

- **Accueil** :
  - **Statistiques globales** : nombre de parties, parties sur la semaine ou le mois, mode favori, classement des joueurs (parties jouées, parties gagnées, classé selon un score de confiance de Wilson).
  - **Nouvelle partie** (voir §3.1).
  - **Historique** : liste des parties, la plus récente d'abord, paginée ; pour chacune le mode, la date, les joueurs, le statut (en cours ou terminée) et le gagnant. Cliquer ouvre la partie (reprise ou revue). On peut **supprimer** une partie (avec confirmation).
- **Joueurs** : liste de tous les joueurs ; on peut **archiver** un joueur (il disparaît des choix pour les nouvelles parties, mais ses parties passées affichent toujours son nom) et le **restaurer**. On ne supprime jamais un joueur.
- **Réglages** : confirmation automatique des tours, sons, thème clair/sombre, **import des anciennes parties** (voir §1), **réinitialisation complète** des données en cas de problème.
- **Soundboard** : quelques sons à déclencher (anecdotique).

## 6. Besoins sur les données (sans présumer de la solution)

- Pouvoir **afficher l'état exact d'une partie à tout moment**, y compris la reprendre après fermeture de l'application.
- Pouvoir **annuler** n'importe quelle action, plusieurs fois de suite.
- Pouvoir **ajouter une statistique** après coup et la voir sur toutes les parties déjà jouées, y compris sur celles jouées avant son ajout. Les stats de partie (§4) et les stats globales (§5) sont concernées.
- Pouvoir **ajouter un mode de jeu** sans perdre ni casser les parties existantes.
- La **position précise de chaque fléchette** (coordonnées sur la cible) doit être conservée, pour des usages futurs (carte de chaleur, précision).
- Lister rapidement les parties (historique), savoir lesquelles sont terminées et qui les a gagnées, calculer les statistiques globales par joueur.
- Supprimer une partie la supprime entièrement, sans laisser de trace dans les statistiques.
- Importer des parties à partir de l'ancien format, sans doublon si l'import est relancé.
- Les données sont **purement locales** : il n'y a ni serveur ni synchronisation, mais l'application doit rester rapide avec plusieurs milliers de parties.
