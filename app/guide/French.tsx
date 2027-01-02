import Link from 'next/link'
import { GuideFrame, Section, Shot, Terms, linkClass } from './parts'

const SECTIONS = [
  { id: 'listen', title: 'Écouter' },
  { id: 'channels', title: 'Les chaînes' },
  { id: 'browse', title: 'Parcourir' },
  { id: 'map', title: 'Carte' },
  { id: 'connections', title: 'Liens' },
  { id: 'history', title: 'Historique' },
  { id: 'phone', title: 'Sur un téléphone' },
  { id: 'trouble', title: 'Si un morceau ne se lance pas' },
  { id: 'data', title: 'Ce qui est enregistré' },
]

const full = 'Voir en taille réelle'

export default function French() {
  return (
    <GuideFrame lang="fr" title="Aide">
        <header className="space-y-4">
          <p>
            Soundings joue de la musique choisie avec soin sur YouTube : environ 10 000 morceaux répartis dans plus de
            60 chaînes, de « Une histoire du rock » au bebop, à la bossa nova et au piano romantique. Il n’y a pas de compte à créer. La langue se choisit en haut de la page.
          </p>
          <p>
            Promenez-vous dans un siècle de musique. Choisissez un style et laissez jouer. Chaque choix que vous faites est
            une nouvelle playlist. Cliquez sur Suivant quand vous vous ennuyez. Quand un morceau vous plaît, voyez ce qui lui
            ressemble sur la <Link href="/map" className={linkClass}>Carte</Link>, et qui l’a fait
            dans <Link href="/connections" className={linkClass}>Liens</Link>.
          </p>
          <p>
            La plupart des services de musique vous font noter des morceaux, puis vous recommandent ceux qu’ont aimés les
            gens qui ont les mêmes goûts que vous. Ici, c’est vous qui êtes aux commandes. Les chaînes, les années, le nombre de vues, la carte et la recherche sont des outils
            pour délimiter vos propres territoires : le jazz méconnu des années 1960, par exemple, ou les grands succès
            soul et latins réunis.
          </p>
          <p>
            Choisissez une chaîne dans <Link href="/player" className={linkClass}>Écouter</Link> et laissez-la jouer, ou
            choisissez des morceaux précis dans <Link href="/browse" className={linkClass}>Parcourir</Link>.
          </p>
          <p>
            Soundings est silencieux à l’ouverture. Cliquez sur la flèche au milieu de l’image pour commencer. La première
            fois, vous entendez toute la collection (Tout), mais seulement des morceaux que les auditeurs adorent et dont la
            vidéo bouge, au lieu de montrer une simple pochette. Cliquez sur Effacer, à côté de Critères, pour entendre aussi tout le reste.
          </p>
          <nav aria-label="Rubriques de l’aide" className="flex flex-wrap gap-x-4 gap-y-1">
            {SECTIONS.map(s => (
              <a key={s.id} href={`#${s.id}`} className={linkClass}>{s.title}</a>
            ))}
            <Link href="/playback-log" className={linkClass}>Rapport des échecs de lecture</Link>
          </nav>
        </header>

        <Section id="listen" title="Écouter">
          <p>
            La musique continue pendant que vous visitez les autres pages. Un morceau ne s’arrête que s’il est terminé ou si
            vous en choisissez un autre. Si vous rechargez la page, le même morceau vous attend là où il en était : cliquez sur la flèche pour continuer.
          </p>
          <Shot hint={full} name="fr-player" width={1600} height={1125} alt="Le lecteur sur un ordinateur : les chaînes à gauche, la vidéo, le morceau et les commandes à droite">
            Le lecteur sur un ordinateur. Les chaînes sont à gauche, le morceau et ses commandes à droite.
          </Shot>
          <Terms
            items={[
              ['Suivant', 'Joue un autre morceau : le suivant de votre liste si vous êtes parti de Parcourir ou de l’Historique, sinon un morceau de la chaîne en cours que vous n’avez pas encore entendu.'],
              ['Précédent', 'Revient au morceau d’avant.'],
              ['Pause', 'Cliquez sur la vidéo. Cliquez de nouveau pour reprendre.'],
              ['Curseur rouge', 'Faites-le glisser pour vous déplacer dans le morceau.'],
              ['Nom de l’artiste', 'Cliquez dessus pour voir ses morceaux dans Parcourir.'],
              ['Après l’année', 'La série dont vient le morceau. Quand vous écoutez Tout ou plusieurs chaînes, le nom de la chaîne vient d’abord. Cliquez dessus pour voir la série dans Parcourir.'],
              ['♡', 'Ajoute le morceau à vos favoris. Cliquez de nouveau pour l’enlever. À lui seul, il ne change pas ce qui est joué : pour écouter vos favoris, voyez « ♡ et Favoris » dans la rubrique « Parcourir ».'],
              ['YouTube ↗', 'Ouvre la vidéo sur YouTube.'],
              ['Plein écran', 'Le bouton aux quatre coins, sous la vidéo. La vidéo remplit l’écran, et Précédent et Suivant restent à côté. Quitter ou la touche Échap ramène la page. Sur un iPhone, utilisez le bouton de YouTube, dans la vidéo.'],
              ['Bouton de partage', 'Crée un lien vers le morceau et la chaîne en cours, avec vos critères. La personne qui l’ouvre reçoit ces critères à la place des siens, et peut cliquer sur Effacer pour les enlever. Vos favoris ne sont pas partagés.'],
              ['Revenir à ce que vous écoutiez', 'Apparaît quand vous lancez quelque chose depuis Parcourir ou l’Historique. Cliquez pour retrouver le morceau d’avant. Sinon, à la fin de votre liste, les chaînes d’avant reprennent avec un morceau que vous n’avez pas encore entendu.'],
              ['1 234 567 vues', 'Après l’année, et sous la bande de couleurs : le nombre de fois que cette vidéo avait été vue sur YouTube quand nous l’avons noté pour la dernière fois. Nous le notons quand un morceau entre dans la collection, puis chaque fois que le nombre a changé d’un dixième.'],
              ['Liens', 'Après l’année et la série. Ouvre la page Liens sur ce morceau, pour voir qui l’a fait et à quoi d’autre ces personnes ont participé.'],
            ]}
          />
        </Section>

        <Section id="channels" title="Les chaînes">
          <p>
            Chaque chaîne est une collection autour d’un thème. Les morceaux passent au hasard, et aucun ne revient avant que
            vous les ayez tous entendus.
          </p>
          <Terms
            items={[
              ['Cliquer sur une chaîne', 'Passe à cette chaîne et en joue un morceau, sauf si celui que vous écoutez en vient déjà.'],
              ['Tout', 'Joue toute la collection, en donnant à chaque chaîne les mêmes chances, quelle que soit sa taille. Le morceau en cours continue.'],
              ['Tout, sauf…', 'Quand Tout est choisi, toutes les cases sont cochées. Décochez les groupes ou les chaînes que vous ne voulez pas entendre. Ils restent exclus, même si vous revenez un autre jour, jusqu’à ce que vous les recochiez ou que vous cliquiez de nouveau sur Tout. Ce bouton indique ce qui est exclu.'],
              ['♪', 'Marque le groupe et la chaîne du morceau en cours. Le violet marque ce que vous avez choisi.'],
              ['Le nombre', 'Le nombre de morceaux qui correspondent à vos critères. Une chaîne pâle n’en a aucun.'],
              ['Cliquer sur un groupe', 'Choisit toutes ses chaînes pour le prochain morceau. Le morceau en cours continue.'],
              ['Cocher une case', 'Ajoute cette chaîne, ou tout le groupe, à vos choix. Pour entendre Rock et Soul / R&B, cliquez sur Rock, puis cochez Soul / R&B. Décochez pour l’enlever. Un tiret signifie qu’une partie seulement du groupe est choisie. Le morceau en cours continue.'],
              ['Critères', 'La ligne sous Précédent et Suivant, ou sous les chaînes sur un téléphone tenu droit, indique comment vous avez limité les morceaux. Modifier ouvre les commandes sur la Carte. Effacer revient à tout.'],
              ['Séries', 'Sous le morceau. Ouvrez la liste et décochez les séries que vous ne voulez pas entendre. Votre choix est mémorisé.'],
            ]}
          />
        </Section>

        <Section id="browse" title="Parcourir">
          <p>
            Parcourir contient la liste de tous les morceaux. La page s’ouvre sur la série en cours, avec son groupe, sa chaîne et
            sa série cochés parmi les autres. Choisissez <strong>effacer</strong> pour tout voir.
          </p>
          <Shot hint={full} name="fr-browse" width={1600} height={1125} alt="Parcourir, avec les filtres à gauche et les morceaux d’une série à droite">
            Parcourir, ouvert depuis le morceau en cours.
          </Shot>
          <Terms
            items={[
              ['Écouter', 'Cliquez sur un morceau. Ceux qui le suivent s’enchaînent dans l’ordre affiché.'],
              ['Réduire la liste', 'Cochez des groupes, des chaînes, des séries ou des artistes, ou cliquez sur un nom pour ne garder que celui-là. Les chaînes proposées sont celles des groupes cochés, et les séries celles des chaînes cochées. Cliquez sur « de plus » pour voir la suite d’une longue liste.'],
              ['Critères', 'La ligne du haut indique quels critères cachent des morceaux ici. Modifier ouvre les commandes sur la Carte, et Effacer montre tout de nouveau.'],
              ['Rechercher', 'Cherche dans les titres, les artistes, les albums et les notes sur chaque morceau, dans toute la collection. La recherche efface vos coches ; cochez de nouveau pour réduire les résultats.'],
              ['Demander de la musique', 'Écrivez le nom d’un artiste, un style ou un moment de l’histoire, en français si vous voulez. Si nous ne l’avons pas, nous le cherchons pendant la nuit, et la série apparaît ici, sous « À moi », en général le lendemain. Les bonnes séries peuvent être ajoutées à la collection pour tout le monde.'],
              ['♡ et Favoris', 'Cliquez sur ♡ à côté d’un morceau pour l’ajouter à vos favoris, et de nouveau pour l’enlever. Le bouton ♥ Favoris, au-dessus des filtres, les affiche tous, le plus récent en premier. Ils forment aussi une série du groupe « À moi », le premier de la liste des groupes. Cliquez sur l’un d’eux et les suivants s’enchaînent. Les critères n’en cachent aucun. Pour les entendre au hasard, cliquez sur Écouter ♥ Favoris.'],
              ['Enregistrer comme chaîne', 'Crée votre propre chaîne à partir de ce que vous avez coché et recherché. Donnez-lui un nom : elle apparaît dans Écouter, dans le groupe « À moi », où vous pouvez la combiner avec d’autres chaînes. Elle garde vos choix, et non une liste de morceaux : les nouveaux morceaux qui y correspondent s’y ajoutent. Si vous avez choisi des critères, des années par exemple, la chaîne peut les garder aussi : elle utilise alors toujours les siens, et les critères choisis pour tout le reste ne changent pas. Sinon, elle suit les critères du moment. Pour la modifier, cliquez sur son nom au-dessus des filtres, cochez ou cherchez autre chose, puis cliquez sur Enregistrer les changements. Vous pouvez aussi l’y écouter, la renommer ou la supprimer. Si vous venez d’Écouter pendant qu’elle est choisie, elle est déjà ouverte.'],
              ['Morceaux gris', 'Ils n’ont pas encore de vidéo et ne peuvent donc pas être joués.'],
              ['Changer la largeur', 'Sur un ordinateur, faites glisser la ligne entre les filtres et les morceaux. Double-cliquez dessus pour revenir à la largeur d’origine.'],
            ]}
          />
        </Section>

        <Section id="map" title="Carte">
          <p>
            Toutes les séries de la collection, disposées de façon que celles qui se ressemblent soient proches. Un modèle de
            langage a noté le son de chaque série, d’après ses interprètes et ses morceaux.
          </p>
          <Shot hint={full} name="fr-map" width={1600} height={1125} alt="La carte entière, avec une petite image pour chaque série et les noms des chaînes">
            La carte entière. Chaque petite image est une série, et les noms sont ceux des chaînes.
          </Shot>
          <Shot hint={full} name="fr-map-close-up" width={1600} height={1125} alt="La carte de près, avec une série dans un cadre orange">
            De près. Le cadre orange marque la série en cours.
          </Shot>
          <Terms
            items={[
              ['Se déplacer', 'Faites glisser la carte, ou gardez une touche fléchée enfoncée. Tournez la molette de la souris, pincez, ou utilisez + et − pour zoomer. Tout montre la carte entière.'],
              ['Critères', 'Le panneau de gauche contient les commandes. Il limite ce que le lecteur choisit au hasard, et ce que Parcourir et la Carte montrent, jusqu’à ce que vous l’effaciez : seulement certaines années, des disques distingués, des vidéos très vues ou très aimées, ou vos favoris. La carte ne garde que les séries dont des morceaux correspondent, rapprochées les unes des autres : faites glisser les années et regardez-la changer. Le morceau en cours continue, et une liste lancée depuis Parcourir est jouée telle quelle. Si vous avez choisi des chaînes dans Écouter, seules leurs séries sont ici, et les nombres et les choix sont les leurs ; « Voir tous les choix » sélectionne Tout. Cliquez sur le titre du panneau pour le faire sortir de l’écran, et sur l’onglet au bord gauche pour le ramener.'],
              ['Année', 'Cliquez sur une année pour choisir les cinq ans avant et après. Faites glisser une extrémité pour changer la période, ou la partie du milieu pour la déplacer en entier, par exemple d’une décennie à la suivante. « Toutes les années » revient à toutes les années et garde vos autres choix. Les nombres au-dessus changent en même temps. Avec une souris, pointez une barre pour voir son année et son nombre de morceaux. La barre verte avec ♪ est l’année du morceau en cours. Le curseur couvre les années des chaînes choisies. Quelques morceaux n’ont pas d’année, et ne passent que si vous n’en avez choisi aucune.'],
              ['Sur une liste publiée', 'Les disques du Grammy Hall of Fame ou du National Recording Registry de la Bibliothèque du Congrès, à Washington. Si un album est sur la liste, tous ses morceaux comptent.'],
              ['Énormes succès … Perles rares', 'La bande de couleurs sous Critères classe les morceaux selon le nombre de vues de leur vidéo, dans le monde entier. Les barres et les nombres montrent combien de morceaux de chaque sorte se trouvent dans les chaînes choisies. Cliquez sur une partie pour entendre cette sorte, et sur d’autres pour les ajouter. Cliquez de nouveau pour en enlever une. Sans choix, vous entendez tout. La flèche verte montre où se situe le morceau en cours, avec son nombre de vues. Il s’agit des vues de notre vidéo : une chanson célèbre peut se retrouver dans Perles rares si la vidéo mise en ligne par la maison de disques a été peu vue.'],
              ['Appréciation', 'La part des personnes ayant regardé la vidéo qui l’ont aimée, comparée à des morceaux à peu près aussi connus de la même chaîne et de la même décennie. Adoré est le dixième le plus aimé, Très aimé le quart qui suit. Combinez-le avec Perles rares pour trouver des morceaux peu connus que leurs auditeurs adorent.'],
              ['Image', 'Vidéo animée : il y a quelque chose à regarder, un clip ou un concert par exemple. Image fixe : une seule image du début à la fin, en général la pochette de l’album. Quelques diaporamas et disques qui tournent comptent comme des vidéos qui bougent.'],
              ['Netteté', 'Les vidéos HD sont les plus nettes. Une pochette d’album peut aussi être en HD.'],
              ['♥ Mes favoris', 'Pour n’entendre que les morceaux marqués d’un ♡, choisissez Tout et cochez cette case. Elle apparaît dès que les chaînes choisies contiennent un favori. Effacer revient à tout.'],
              ['Cliquer sur une image', 'Montre le contenu de la série, avec des lignes vers celles qui lui ressemblent le plus. Le morceau en cours continue.'],
              ['Écouter la série', 'Joue les morceaux de la série dans l’ordre.'],
              ['Cadre orange', 'La série dont vient le morceau en cours. La carte s’y rend à chaque nouveau morceau, jusqu’à ce que vous la déplaciez vous-même. Le bouton au carré orange vous y ramène.'],
            ]}
          />
        </Section>

        <Section id="connections" title="Liens">
          <p>
            Montre qui a fait de la musique avec qui. Les cercles sont des artistes et les carrés des morceaux. Une ligne
            signifie que l’artiste a enregistré le morceau ou y a joué. L’image suit le morceau en cours. Dès que vous y
            touchez, elle reste comme vous l’avez laissée, même si vous visitez d’autres pages.
          </p>
          <Shot hint={full} name="fr-connections" width={1600} height={1000} alt="James Brown au milieu de ses morceaux, entouré des musiciens qui y ont joué">
            James Brown, quelques-uns de ses morceaux, et les personnes qui y ont participé.
          </Shot>
          <Terms
            items={[
              ['Cliquer sur une image', 'Éclaire tout ce qui lui est lié et ouvre un petit menu. Cliquez dans un endroit vide pour tout rallumer.'],
              ['▶ Écouter', 'Dans le menu d’un morceau. Si plusieurs artistes l’ont enregistré, vous pouvez choisir la version à entendre. Le panneau à côté de l’image, ou en dessous sur un téléphone, donne la liste des versions et des musiciens.'],
              ['Montrer plus de morceaux', 'Dans le menu d’un artiste. Ajoute six autres de ses morceaux, avec quelques-unes des personnes qui y ont participé. Le menu d’un morceau propose « Montrer tout le monde » quand il manque quelqu’un.'],
              ['Ouvrir les extrémités', 'Le bouton au-dessus de l’image ouvre chaque artiste et chaque morceau au bord du graphe : deux morceaux par artiste, et jusqu’à trois personnes de plus par morceau. Cliquez encore pour aller plus loin. Dans le menu d’une image, « Ouvrir ses extrémités » fait la même chose pour ce qui lui est lié.'],
              ['Repartir d’ici', 'Efface tout et repart de cet artiste ou de ce morceau.'],
              ['Pointer une ligne', 'Dit ce que l’artiste a fait sur le morceau, par exemple de quel instrument il joue.'],
              ['Faire glisser une image', 'La déplace, et les autres lui font de la place.'],
              ['Reprises', 'Cochez pour relier aussi les artistes qui ont enregistré le même morceau séparément. Décochez pour ne voir que les personnes qui ont travaillé sur le même enregistrement.'],
              ['Compact', 'Resserre le tout.'],
            ]}
          />
          <p>
            Les noms des musiciens viennent de <a href="https://www.discogs.com" target="_blank" rel="noopener noreferrer" className={linkClass}>Discogs</a>, qui
            est écrit par ses utilisateurs : il manque donc des personnes, et il y a quelques erreurs. Les photos des artistes viennent de Wikimedia Commons.
          </p>
        </Section>

        <Section id="history" title="Historique">
          <p>L’historique montre ce que vous avez écouté, le plus récent en premier.</p>
          <Shot hint={full} name="fr-history" width={1600} height={450} alt="La page Historique, une liste de morceaux avec leurs chaînes">
            L’historique, avec le dernier morceau en haut.
          </Shot>
          <Terms
            items={[
              ['Cliquer sur un morceau', 'Le joue, puis continue vers le bas de la liste.'],
              ['Cocher des morceaux', 'Choisissez ensuite Écouter pour n’entendre que ceux-là, ou Supprimer pour les supprimer.'],
              ['♡', 'Ajoute le morceau à vos favoris, comme dans Parcourir.'],
              ['Trier', 'Par date, par titre ou par chaîne. Cliquez de nouveau pour inverser l’ordre.'],
            ]}
          />
        </Section>

        <Section id="phone" title="Sur un téléphone">
          <ul className="list-disc space-y-1 pl-5">
            <li>Dans Écouter, les chaînes sont sous le morceau. Touchez un groupe, Jazz par exemple, pour voir ses chaînes. Un groupe qui n’a qu’une chaîne la lance tout de suite. Si vous tenez le téléphone en largeur, toutes les chaînes apparaissent sous la vidéo.</li>
            <li>La langue se choisit tout en bas de la page, ou en haut de l’aide.</li>
            <li>Dans Parcourir, touchez Filtres pour ouvrir ou fermer les filtres.</li>
            <li>Touchez A− ou A+ en haut pour changer la taille du texte. La page s’adapte à l’écran.</li>
          </ul>
        </Section>

        <Section id="trouble" title="Si un morceau ne se lance pas">
          <p>
            <strong>« Video unavailable »</strong> (vidéo non disponible) signifie que la vidéo a été retirée de YouTube,
            qu’elle est bloquée dans votre pays, ou que YouTube refuse pour un moment de jouer des vidéos ici. Soundings passe à un autre
            morceau. Si YouTube refuse deux vidéos de suite qui existent bien, Soundings se met en pause et vous le dit.
            Attendez 15 à 30 minutes, puis choisissez <strong>Réessayer</strong>.
          </p>
          <p>
            Nous vérifions que les vidéos peuvent être vues aux États-Unis. Il se peut donc que quelques-unes ne soient pas disponibles en France.
          </p>
          <p>
            Le <Link href="/playback-log" className={linkClass}>rapport des échecs de lecture</Link> donne la liste des
            morceaux qui ont échoué, quand, et s’ils avaient déjà été joués. Il faut un mot de passe pour le lire, comme
            pour la <Link href="/requests" className={linkClass}>liste des demandes</Link>.
          </p>
        </Section>

        <Section id="data" title="Ce qui est enregistré">
          <p>
            Vos chaînes, votre historique et vos favoris sont gardés dans ce navigateur : votre téléphone et votre ordinateur
            ont donc chacun les leurs. Si vous effacez les données du navigateur pour ce site, ils disparaissent.
          </p>
          <p>
            Le journal de lecture est différent : il est conservé sur le serveur de Soundings, et non dans votre navigateur. Chaque fois
            qu’une vidéo est jouée ou échoue, il enregistre le morceau, l’heure, l’adresse du site, le nombre de vidéos que
            vous avez chargées récemment, et un code aléatoire pour votre navigateur. Il n’enregistre ni votre nom ni votre
            adresse e-mail. Le rapport des échecs de lecture est tiré de ce journal, et il faut un mot de passe pour l’ouvrir.
          </p>
          <p>
            Quand vous demandez de la musique, vos mots, l’heure et le même code aléatoire sont enregistrés sur le serveur
            avec la série que nous préparons : n’y mettez donc rien de privé. Ce navigateur se souvient des séries qui sont les vôtres.
          </p>
          <p>
            <Link href="/privacy" className={linkClass}>Confidentialité (en anglais)</Link>
          </p>
        </Section>
    </GuideFrame>
  )
}
