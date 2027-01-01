import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideFrame, Section, Shot, Terms, linkClass } from '../parts'

export const metadata: Metadata = {
  title: 'Soundings : aide',
  description: 'Promenez-vous dans un siècle de musique. Choisissez un style et laissez jouer.',
}

const SECTIONS = [
  { id: 'listen', title: 'Écouter' },
  { id: 'channels', title: 'Les chaînes' },
  { id: 'browse', title: 'Parcourir (Browse)' },
  { id: 'map', title: 'La carte (Map)' },
  { id: 'connections', title: 'Les liens (Connections)' },
  { id: 'history', title: 'L’historique (History)' },
  { id: 'phone', title: 'Sur un téléphone' },
  { id: 'trouble', title: 'Si un morceau ne se lance pas' },
  { id: 'data', title: 'Ce qui est enregistré' },
]

const full = 'Voir en taille réelle'

export default function GuidePageInFrench() {
  return (
    <GuideFrame lang="fr" title="Aide" other={{ href: '/guide', lang: 'en', label: 'In English' }}>
        <header className="space-y-4">
          <p>
            Soundings joue de la musique choisie avec soin sur YouTube : environ 10 000 morceaux répartis dans près de
            60 chaînes, de « A History of Rock Music » au bebop, à la bossa nova et au piano romantique. Il n’y a pas de compte à créer.
          </p>
          <p>
            Promenez-vous dans un siècle de musique. Choisissez un style et laissez jouer. Chaque choix que vous faites est
            une nouvelle playlist. Cliquez sur Next quand vous vous ennuyez. Quand un morceau vous plaît, voyez ce qui lui
            ressemble sur la carte (<Link href="/map" className={linkClass}>Map</Link>), et qui l’a fait
            dans <Link href="/connections" className={linkClass}>Connections</Link>.
          </p>
          <p>
            Choisissez une chaîne dans <Link href="/player" className={linkClass}>Player</Link> et laissez-la jouer, ou
            choisissez des morceaux précis dans <Link href="/browse" className={linkClass}>Browse</Link>.
          </p>
          <p>
            Soundings est silencieux à l’ouverture. Cliquez sur la flèche au milieu de l’image pour commencer. La première
            fois, vous entendez toute la collection (All), mais seulement des morceaux que les auditeurs adorent et dont la
            vidéo bouge, au lieu de montrer une simple pochette. Cliquez sur Clear, à côté de Views, pour entendre aussi tout le reste.
          </p>
          <p className="rounded-lg border border-zinc-700 px-3 py-2 text-zinc-300">
            L’application elle-même est en anglais. Cette page garde donc les noms anglais des boutons, tels que vous les
            voyez à l’écran, et les explique en français.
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
          <Shot hint={full} name="player" width={1584} height={1009} alt="Le lecteur sur un ordinateur : les chaînes à gauche, la vidéo, le morceau et les commandes à droite">
            Le lecteur (Player) sur un ordinateur. Les chaînes sont à gauche, le morceau et ses commandes à droite.
          </Shot>
          <Terms
            items={[
              ['Next (suivant)', 'Joue un autre morceau : le suivant de votre liste si vous êtes parti de Browse ou de History, sinon un morceau de la chaîne en cours que vous n’avez pas encore entendu.'],
              ['Prev (précédent)', 'Revient au morceau d’avant.'],
              ['Pause', 'Cliquez sur la vidéo. Cliquez de nouveau pour reprendre.'],
              ['Curseur rouge', 'Faites-le glisser pour vous déplacer dans le morceau.'],
              ['Nom de l’artiste', 'Cliquez dessus pour voir ses morceaux dans Browse.'],
              ['Après l’année', 'La série (set) dont vient le morceau. Quand vous écoutez All ou plusieurs chaînes, le nom de la chaîne vient d’abord. Cliquez dessus pour voir la série dans Browse.'],
              ['♡', 'Ajoute le morceau à vos favoris. Cliquez de nouveau pour l’enlever. À lui seul, il ne change pas ce qui est joué : voyez « ♥ My favorites » dans la rubrique Les chaînes.'],
              ['YouTube ↗', 'Ouvre la vidéo sur YouTube.'],
              ['Plein écran', 'Le bouton aux quatre coins, sous la vidéo. La vidéo remplit l’écran, et Prev et Next restent à côté. Exit ou la touche Échap ramène la page. Sur un iPhone, utilisez le bouton de YouTube, dans la vidéo.'],
              ['Bouton de partage', 'Crée un lien vers le morceau et la chaîne en cours, avec vos choix dans Views. La personne qui l’ouvre reçoit ces choix à la place des siens, et peut cliquer sur Clear pour les enlever. Vos favoris ne sont pas partagés.'],
              ['Back to what you were hearing', '« Revenir à ce que vous écoutiez ». Apparaît quand vous lancez quelque chose depuis Browse ou History. Cliquez pour retrouver le morceau d’avant. Sinon, il revient à la fin de votre liste.'],
              ['1,234,567 views', 'Après l’année, et sous la bande de couleurs : le nombre de fois que cette vidéo avait été vue sur YouTube quand nous l’avons noté pour la dernière fois. Nous le notons quand un morceau entre dans la collection, puis chaque fois que le nombre a changé d’un dixième.'],
              ['Connections', 'Après l’année et la série. Ouvre la page Connections sur ce morceau, pour voir qui l’a fait et à quoi d’autre ces personnes ont participé.'],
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
              ['All (tout)', 'Joue toute la collection, en donnant à chaque chaîne les mêmes chances, quelle que soit sa taille. Le morceau en cours continue.'],
              ['All, except… (tout, sauf…)', 'Quand All est choisi, toutes les cases sont cochées. Décochez les groupes ou les chaînes que vous ne voulez pas entendre. Ils restent exclus, même si vous revenez un autre jour, jusqu’à ce que vous les recochiez ou que vous cliquiez de nouveau sur All. Le bouton All indique ce qui est exclu.'],
              ['♪', 'Marque le groupe et la chaîne du morceau en cours. Le violet marque ce que vous avez choisi.'],
              ['Le nombre', 'Le nombre de morceaux de la chaîne ou du groupe qui correspondent à vos choix d’années et de qualité. Il change quand vous faites glisser les années. Une chaîne pâle n’en a aucun.'],
              ['Cliquer sur un groupe', 'Choisit toutes ses chaînes pour le prochain morceau. Le morceau en cours continue.'],
              ['Cocher une case', 'Ajoute cette chaîne, ou tout le groupe, à vos choix. Pour entendre Rock et Soul / R&B, cliquez sur Rock, puis cochez Soul / R&B. Décochez pour l’enlever. Un tiret signifie qu’une partie seulement du groupe est choisie. Le morceau en cours continue.'],
              ['Views', 'Sous Prev et Next, ou sous les chaînes sur un téléphone tenu droit. Ce panneau est aussi dans Browse et Map, et un choix fait à un endroit compte pour les trois. Il limite ce que le lecteur choisit au hasard, et ce que Browse et Map montrent, jusqu’à ce que vous l’effaciez : seulement certaines années, des disques distingués, des vidéos très vues ou très aimées, ou vos favoris. Le morceau en cours continue, et une liste lancée depuis Browse est jouée telle quelle. Les choix proposés sont ceux qui existent dans les chaînes choisies ; « See all choices » (voir tous les choix) sélectionne All.'],
              ['Year (année)', 'Cliquez sur une année pour choisir les cinq ans avant et après. Faites glisser une extrémité pour changer la période, ou la partie du milieu pour la déplacer en entier, par exemple d’une décennie à la suivante. « All years » revient à toutes les années et garde vos autres choix. Les nombres au-dessus changent en même temps. Avec une souris, pointez une barre pour voir son année et son nombre de morceaux. La barre verte avec ♪ est l’année du morceau en cours. Le curseur couvre les années des chaînes choisies. Quelques morceaux n’ont pas d’année, et ne passent que si vous n’en avez choisi aucune.'],
              ['On a published list (sur une liste publiée)', 'Les disques du Grammy Hall of Fame ou du National Recording Registry de la Bibliothèque du Congrès, à Washington. Si un album est sur la liste, tous ses morceaux comptent.'],
              ['Huge hits … Hidden gems (des énormes succès aux perles rares)', 'La bande de couleurs sous Views classe les morceaux selon le nombre de vues de leur vidéo, dans le monde entier. Les barres et les nombres montrent combien de morceaux de chaque sorte se trouvent dans les chaînes choisies. Cliquez sur une partie pour entendre cette sorte, et sur d’autres pour les ajouter. Cliquez de nouveau pour en enlever une. Sans choix, vous entendez tout. La flèche verte montre où se situe le morceau en cours, avec son nombre de vues. Il s’agit des vues de notre vidéo : une chanson célèbre peut se retrouver dans Hidden gems si la vidéo mise en ligne par la maison de disques a été peu vue.'],
              ['How loved (à quel point il est aimé)', 'La part des personnes ayant regardé la vidéo qui l’ont aimée, comparée à des morceaux à peu près aussi connus de la même chaîne et de la même décennie. Adored (adoré) est le dixième le plus aimé, Loved (très aimé) le quart qui suit. Combinez-le avec Hidden gems pour trouver des morceaux peu connus que leurs auditeurs adorent.'],
              ['Picture (image)', 'Moving video : il y a quelque chose à regarder, un clip ou un concert par exemple. Still picture : une seule image du début à la fin, en général la pochette de l’album. Quelques diaporamas et disques qui tournent comptent comme des vidéos qui bougent.'],
              ['Sharpness (netteté)', 'Les vidéos HD sont les plus nettes. Une pochette d’album peut aussi être en HD.'],
              ['♥ My favorites (mes favoris)', 'Pour n’entendre que les morceaux marqués d’un ♡, choisissez All, ouvrez Views et cochez cette case. Elle apparaît dès que les chaînes choisies contiennent un favori. Clear revient à tout.'],
              ['Sets (séries)', 'Sous le morceau. Ouvrez la liste et décochez les séries que vous ne voulez pas entendre. Votre choix est mémorisé.'],
            ]}
          />
          <Shot hint={full} name="views" width={1536} height={773} alt="Le panneau Views avec Huge hits choisi">
            Views, avec seulement Huge hits choisi : 2 552 des 9 077 morceaux. Clear revient à tout.
          </Shot>
        </Section>

        <Section id="browse" title="Parcourir (Browse)">
          <p>
            Browse contient la liste de tous les morceaux. La page s’ouvre sur la série en cours, avec son groupe, sa chaîne et
            sa série cochés parmi les autres. Choisissez <strong>clear</strong> pour tout voir.
          </p>
          <Shot hint={full} name="browse" width={1600} height={1203} alt="Browse, avec les filtres à gauche et les morceaux d’une série à droite">
            Browse, ouvert depuis le morceau en cours. La ligne jaune indique que le lecteur est limité aux Huge hits.
          </Shot>
          <Terms
            items={[
              ['Écouter', 'Cliquez sur un morceau. Ceux qui le suivent s’enchaînent dans l’ordre affiché.'],
              ['Réduire la liste', 'Cochez des groupes, des chaînes, des séries ou des artistes, ou cliquez sur un nom pour ne garder que celui-là. Les chaînes proposées sont celles des groupes cochés, et les séries celles des chaînes cochées. Cliquez sur « more » pour voir la suite d’une longue liste.'],
              ['Texte jaune en haut', 'Apparaît quand Views, dans le lecteur, cache des morceaux ici. Clear montre tout de nouveau.'],
              ['Search (recherche)', 'Cherche dans les titres, les artistes, les albums et les notes sur chaque morceau, dans toute la collection. La recherche efface vos coches ; cochez de nouveau pour réduire les résultats.'],
              ['Ask for music (demander de la musique)', 'Écrivez le nom d’un artiste, un style ou un moment de l’histoire, en français si vous voulez. Si nous ne l’avons pas, nous le cherchons pendant la nuit, et la série apparaît ici, sous My Sets, en général le lendemain. Les bonnes séries peuvent être ajoutées à la collection pour tout le monde.'],
              ['Morceaux gris', 'Ils n’ont pas encore de vidéo et ne peuvent donc pas être joués.'],
              ['Changer la largeur', 'Sur un ordinateur, faites glisser la ligne entre les filtres et les morceaux. Double-cliquez dessus pour revenir à la largeur d’origine.'],
            ]}
          />
        </Section>

        <Section id="map" title="La carte (Map)">
          <p>
            Toutes les séries de la collection, disposées de façon que celles qui se ressemblent soient proches. Un modèle de
            langage a noté le son de chaque série, d’après ses interprètes et ses morceaux.
          </p>
          <Shot hint={full} name="map" width={1600} height={1364} alt="La carte entière, avec une petite image pour chaque série et les noms des chaînes">
            La carte entière. Chaque petite image est une série, et les noms sont ceux des chaînes.
          </Shot>
          <Shot hint={full} name="map-close-up" width={1600} height={1369} alt="La carte de près, avec une série dans un cadre orange">
            De près. Le cadre orange marque la série en cours.
          </Shot>
          <Terms
            items={[
              ['Se déplacer', 'Faites glisser la carte, ou gardez une touche fléchée enfoncée. Tournez la molette de la souris, pincez, ou utilisez + et − pour zoomer. Fit montre tout.'],
              ['Views', 'Ne montre que les séries dont des morceaux correspondent à vos choix, rapprochées les unes des autres. Faites glisser les années et regardez la carte changer. Cliquez sur le titre du panneau pour le faire sortir de l’écran, et sur l’onglet au bord gauche pour le ramener. Ce sont les mêmes choix que dans Player : ils limitent donc aussi ce que le lecteur choisit et ce que Browse montre, jusqu’à ce que vous les effaciez.'],
              ['Cliquer sur une image', 'Montre le contenu de la série, avec des lignes vers celles qui lui ressemblent le plus. Le morceau en cours continue.'],
              ['Play set', 'Joue les morceaux de la série dans l’ordre.'],
              ['Cadre orange', 'La série dont vient le morceau en cours. La carte s’y rend à chaque nouveau morceau, jusqu’à ce que vous la déplaciez vous-même. Le bouton au carré orange vous y ramène.'],
            ]}
          />
        </Section>

        <Section id="connections" title="Les liens (Connections)">
          <p>
            Montre qui a fait de la musique avec qui. Les cercles sont des artistes et les carrés des morceaux. Une ligne
            signifie que l’artiste a enregistré le morceau ou y a joué. L’image suit le morceau en cours. Dès que vous y
            touchez, elle reste comme vous l’avez laissée, même si vous visitez d’autres pages.
          </p>
          <Shot hint={full} name="connections" width={1328} height={834} alt="James Brown au milieu de ses morceaux, entouré des musiciens qui y ont joué">
            James Brown, quelques-uns de ses morceaux, et les personnes qui y ont participé.
          </Shot>
          <Terms
            items={[
              ['Cliquer sur une image', 'Éclaire tout ce qui lui est lié et ouvre un petit menu. Cliquez dans un endroit vide pour tout rallumer.'],
              ['▶ Play', 'Dans le menu d’un morceau. Si plusieurs artistes l’ont enregistré, vous pouvez choisir la version à entendre. Le panneau à côté de l’image, ou en dessous sur un téléphone, donne la liste des versions et des musiciens.'],
              ['Show more songs (plus de morceaux)', 'Dans le menu d’un artiste. Ajoute six autres de ses morceaux, avec quelques-unes des personnes qui y ont participé. Le menu d’un morceau propose « Show everyone on it » (montrer tout le monde) quand il manque quelqu’un.'],
              ['Expand leaf nodes (ouvrir les extrémités)', 'Le bouton au-dessus de l’image ouvre chaque artiste et chaque morceau au bord du graphe : deux morceaux par artiste, et jusqu’à trois personnes de plus par morceau. Cliquez encore pour aller plus loin. Dans le menu d’une image, « Expand its leaf nodes » fait la même chose pour ce qui lui est lié.'],
              ['Start a new graph here (repartir d’ici)', 'Efface tout et repart de cet artiste ou de ce morceau.'],
              ['Pointer une ligne', 'Dit ce que l’artiste a fait sur le morceau, par exemple de quel instrument il joue.'],
              ['Faire glisser une image', 'La déplace, et les autres lui font de la place.'],
              ['Cover versions (reprises)', 'Cochez pour relier aussi les artistes qui ont enregistré le même morceau séparément. Décochez pour ne voir que les personnes qui ont travaillé sur le même enregistrement.'],
              ['Compact', 'Resserre le tout.'],
            ]}
          />
          <p>
            Les noms des musiciens viennent de <a href="https://www.discogs.com" target="_blank" rel="noopener noreferrer" className={linkClass}>Discogs</a>, qui
            est écrit par ses utilisateurs : il manque donc des personnes, et il y a quelques erreurs. Les photos des artistes viennent de Wikimedia Commons.
          </p>
        </Section>

        <Section id="history" title="L’historique (History)">
          <p>History montre ce que vous avez écouté, le plus récent en premier.</p>
          <Shot hint={full} name="history" width={1600} height={718} alt="La page History, une liste de morceaux avec leurs chaînes">
            History, avec le dernier morceau en haut.
          </Shot>
          <Terms
            items={[
              ['Cliquer sur un morceau', 'Le joue, puis continue vers le bas de la liste.'],
              ['Cocher des morceaux', 'Choisissez ensuite Play pour n’entendre que ceux-là, ou Delete pour les supprimer.'],
              ['Trier', 'Par date, par titre ou par chaîne. Cliquez de nouveau pour inverser l’ordre.'],
            ]}
          />
        </Section>

        <Section id="phone" title="Sur un téléphone">
          <ul className="list-disc space-y-1 pl-5">
            <li>Dans Player, les chaînes sont sous le morceau. Touchez un groupe, Jazz par exemple, pour voir ses chaînes. Un groupe qui n’a qu’une chaîne la lance tout de suite. Si vous tenez le téléphone en largeur, toutes les chaînes apparaissent sous la vidéo.</li>
            <li>Dans Browse, touchez Filters pour ouvrir ou fermer les filtres.</li>
            <li>Touchez A− ou A+ en haut pour changer la taille du texte. La page s’adapte à l’écran.</li>
          </ul>
        </Section>

        <Section id="trouble" title="Si un morceau ne se lance pas">
          <p>
            <strong>« Video unavailable »</strong> (vidéo non disponible) signifie que la vidéo a été retirée de YouTube,
            qu’elle est bloquée dans votre pays, ou que YouTube refuse pour un moment de jouer des vidéos ici. Soundings passe à un autre
            morceau. Si YouTube refuse deux vidéos de suite qui existent bien, Soundings se met en pause et vous le dit.
            Attendez 15 à 30 minutes, puis choisissez <strong>Try again</strong> (réessayer).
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
