import Link from 'next/link'
import { GuideFrame, Section, Shot, Terms, linkClass } from './parts'

const SECTIONS = [
  { id: 'listen', title: 'Listening' },
  { id: 'channels', title: 'Channels' },
  { id: 'browse', title: 'Browse' },
  { id: 'map', title: 'Map' },
  { id: 'connections', title: 'Connections' },
  { id: 'history', title: 'History' },
  { id: 'phone', title: 'On a phone' },
  { id: 'trouble', title: 'If a song won’t play' },
  { id: 'data', title: 'What is saved' },
]

export default function English() {
  return (
    <GuideFrame lang="en" title="Help">
        <header className="space-y-4">
          <p>
            Soundings plays hand-picked music from YouTube: about 10,000 songs in more than 60 channels, from A History of Rock
            Music to Bebop, Bossa Nova and Romantic Piano. There is nothing to sign in to. It speaks English, Spanish, French, Japanese and Chinese: choose at the top of the page.
          </p>
          <p>
            Wander through a century of music. Pick an area and let it play. Every choice you make is a new playlist. Hit Next when you’re bored. When something
            catches your ear, see what’s near it on the <Link href="/map" className={linkClass}>Map</Link>, and who’s behind it
            in <Link href="/connections" className={linkClass}>Connections</Link>.
          </p>
          <p>
            Most music services have you rate songs, then recommend what was liked by the people who liked the same ones as
            you. Soundings puts you at the controls instead. Channels, years, views, the map and search are tools for carving out your own regions of interest: 1960s
            jazz that few people have found, say, or soul and Latin hits together.
          </p>
          <p>
            Pick a channel on <Link href="/player" className={linkClass}>Player</Link> and let it run, or choose
            particular songs in <Link href="/browse" className={linkClass}>Browse</Link>.
          </p>
          <p>
            Soundings is silent when it opens. Click the arrow on the picture to start. The first time, it plays from All, but only songs that listeners love and that have a moving video, not just an album cover. Click Clear, next to
            Views, to hear the rest too.
          </p>
          <nav aria-label="Help sections" className="flex flex-wrap gap-x-4 gap-y-1">
            {SECTIONS.map(s => (
              <a key={s.id} href={`#${s.id}`} className={linkClass}>{s.title}</a>
            ))}
            <Link href="/playback-log" className={linkClass}>Failed tracks report</Link>
          </nav>
        </header>

        <Section id="listen" title="Listening">
          <p>
            The music keeps playing while you look around the other pages. A song stops only when it ends or you choose
            another one. If you reload the page, the same song waits where it left off: click the arrow to go on.
          </p>
          <Shot name="player" width={1600} height={1125} alt="The player on a computer: channels on the left, the video, song and controls on the right">
            The player on a computer. Channels are on the left, and the song and its controls on the right.
          </Shot>
          <Terms
            items={[
              ['Next', 'Plays another song: the next one on your list if you started from Browse or History, otherwise one you haven’t heard yet from the current channel.'],
              ['Prev', 'Goes back to the song before.'],
              ['Pause', 'Click the video. Click again to carry on.'],
              ['Red slider', 'Drag it to move within the song.'],
              ['Artist name', 'Click it to see that artist’s songs in Browse.'],
              ['After the year', 'The set the song is from. When you play All or several channels, its channel comes first. Click it to see the set in Browse.'],
              ['♡', 'Adds the song to your favorites. Click it again to take it off. On its own it doesn’t change what plays: to hear your favorites, see “♡ and Favorites” under Browse.'],
              ['YouTube ↗', 'Opens the video on YouTube.'],
              ['Full screen button', 'The four corners under the video. Makes the video fill the screen and keeps Prev and Next beside it. Exit or the Esc key brings the page back. On an iPhone, use YouTube’s own button in the video.'],
              ['Share button', 'Makes a link to the current song and channel, with your choices under Views. Whoever opens it gets the same choices in place of their own, and can click Clear to drop them. Your favorites are not shared.'],
              ['Back to what you were hearing', 'Appears after you start something from Browse or History. Click it to return to the earlier song. Otherwise the channels you had on go on when your list ends, with a song you haven’t heard yet.'],
              ['1,234,567 views', 'After the year, and under the colored strip. How often this video had been watched on YouTube when we last noted it down, which is when a song joins the collection, and again whenever the number has moved by a tenth.'],
              ['Connections', 'After the year and set. Opens the Connections page on this song, to see who made it and what else they were on.'],
            ]}
          />
        </Section>

        <Section id="channels" title="Channels">
          <p>
            Each channel is a collection on one theme. Songs play in random order, and none repeats until you have heard
            them all.
          </p>
          <Terms
            items={[
              ['Click a channel', 'Switches to it and plays a song from it, unless the song that is playing is already from there.'],
              ['All', 'Plays from the whole collection, giving every channel an equal turn, whatever its size. The song that is playing carries on.'],
              ['All, except…', 'With All on, every box is ticked. Untick the groups or channels you don’t want to hear. They stay out, also when you come back another day, until you tick them or click All again. The All button says what is out.'],
              ['♪', 'Marks the group and channel of the song that is playing. Purple marks what you have chosen.'],
              ['The number', 'How many of its songs fit what you have chosen under Views. A faded channel has none.'],
              ['Click a group', 'Chooses all of its channels for the next song. The song that is playing carries on.'],
              ['Tick a box', 'Adds that channel, or the whole group, to what you have chosen. To hear Rock and Soul / R&B, click Rock, then tick Soul / R&B. Untick it to take it out. A dash means only some of the group is chosen. The song that is playing carries on.'],
              ['Views', 'The line under Prev and Next, or under the channels on a phone held upright, says how you have limited the songs. Change opens the controls on the Map. Clear goes back to everything.'],
              ['Sets', 'Below the song. Open it and untick the sets you want left out. Your choice is remembered.'],
            ]}
          />
        </Section>

        <Section id="browse" title="Browse">
          <p>
            Browse lists every song. It opens on the set that is playing now, with its group, channel and set ticked among the others.
            Choose <strong>clear</strong> to see everything.
          </p>
          <Shot name="browse" width={1600} height={1125} alt="Browse, with filters on the left and the songs of one set on the right">
            Browse, opened from the song that is playing.
          </Shot>
          <Terms
            items={[
              ['Play', 'Click a song. The songs after it follow in the order shown.'],
              ['Narrow the list', 'Tick any groups, channels, sets or artists, or click a name to choose just that one. Channels are those of the ticked groups, and sets those of the ticked channels. Click “more” to see the rest of a long list.'],
              ['Views', 'The line at the top says which limits are hiding songs here. Change opens the controls on the Map, and Clear shows everything again.'],
              ['Search', 'Looks in titles, artists, albums and the notes about each song, through the whole collection. It clears your ticks; tick again to narrow what it found.'],
              ['Ask for music', 'Name an artist, a style or a moment in history. If we don’t have it, we look for it overnight, and the set appears here, under Mine, usually the next morning. Good ones may be added to the collection for everyone.'],
              ['♡ and Favorites', 'Click ♡ beside any song to add it to your favorites, and again to take it off. The ♥ Favorites button above the filters lists them all, with the latest on top. They are also a set in the group Mine, the first under Group. Click one there and the rest follow in order. Views doesn’t hide any of them. To hear them at random instead, click Play ♥ Favorites.'],
              ['Save as channel', 'Makes a channel of your own from what you have ticked and searched for. Give it a name, and it appears on Player in the group Mine, where you can mix it with other channels. It keeps your choices rather than a list of songs, so new songs that match join it. If you have chosen anything under Views, such as years, you can keep that in the channel too: it then always uses its own, and the Views you choose for everything else stay as they are. Without them, it follows the Views chosen now. To change it, click its name above the filters, tick or search for something else, and click Save changes. You can also play, rename or delete it there. If you come from Player while it is on, it is open already.'],
              ['Grey songs', 'These have no video yet, so they can’t be played.'],
              ['Resize', 'On a computer, drag the line between the filters and the songs. Double-click it to reset.'],
            ]}
          />
        </Section>

        <Section id="map" title="Map">
          <p>
            Every set in the collection, arranged so that sets that sound alike are near each other. A language model
            rated how each set sounds, from its performers and songs.
          </p>
          <Shot name="map" width={1600} height={1125} alt="The whole map, with a small picture for each set and the names of the channels">
            The whole map. Each small picture is a set, and the labels are channels.
          </Shot>
          <Shot name="map-close-up" width={1600} height={1125} alt="The map up close, with one set in an orange frame">
            Up close. The orange frame marks the set that is playing.
          </Shot>
          <Terms
            items={[
              ['Move around', 'Drag to move, or hold an arrow key. Turn the mouse wheel, pinch, or use + and − to zoom. Fit shows everything.'],
              ['Views', 'The panel at the left has the controls. They limit what the player picks at random, and what Browse and the Map show, until you clear them: only certain years, honored records, popular or well-loved videos, or your favorites. The map keeps only the sets with songs that fit, moved close together, so drag the years and watch it change. The song that is playing carries on, and a list you start from Browse plays as shown. If you have chosen channels on Player, only their sets are here, and the numbers and choices are for them; “See all choices” selects All. Click the title to slide the panel off the screen, and the tab at the left edge to bring it back.'],
              ['Year', 'Click a year to choose the five years before and after it. Drag either end to change the range, or drag the part between them to move all of it, say from one decade to the next. “All years” goes back to every year and keeps your other choices. The numbers above change as you go. With a mouse, point at a bar to see its year and how many songs it has. The green bar with ♪ is the year of the song that is playing. The slider covers the years of the channels you have chosen. A few songs have no year, and only play when you haven’t chosen any.'],
              ['On a published list', 'Records in the Grammy Hall of Fame or the Library of Congress’s National Recording Registry. If an album is on the list, all its songs count.'],
              ['Huge hits … Hidden gems', 'The colored strip under Views sorts songs by how often their videos have been watched, anywhere in the world. The bars and numbers show how many songs of each kind the channels you have chosen have. Click a part to hear that kind, and click others to add them. Click one again to take it out. With none chosen, you hear everything. The green arrow points to where the song that is playing stands, with its number of views. The views are for our video: a famous song can land in Hidden gems when a record label’s own upload has few.'],
              ['How loved', 'How many of the people who watched a song’s video liked it, compared with other songs from the same channel and decade that are about as well known. Adored is the top tenth, Loved the quarter after it. Choose it with Hidden gems to find little-known songs that people treasure.'],
              ['Picture', 'Moving video has something to watch, such as a music video or a concert. Still picture shows one picture from start to end, usually the album cover. A few slideshows and turning records count as moving.'],
              ['Sharpness', 'HD videos are the sharper ones. An album cover can be HD too.'],
              ['♥ My favorites', 'To hear only the songs you marked with ♡, choose All, and tick this. It is there once the channels you have chosen have a favorite in them. Clear goes back to everything.'],
              ['Click a picture', 'Shows what is in the set, with lines to the sets most like it. The song that is playing carries on.'],
              ['Play set', 'Plays its songs in order.'],
              ['Orange frame', 'The set the current song is from. The map goes to it when a new song starts, until you move the map yourself. The orange square button takes you back to it.'],
            ]}
          />
        </Section>

        <Section id="connections" title="Connections">
          <p>
            Shows who made music with whom. Circles are artists and squares are songs. A line means that the artist
            recorded the song or played on it. It follows the song that is playing. Once you do something with the
            graph, it stays as you left it, also when you visit other pages.
          </p>
          <Shot name="connections" width={1328} height={834} alt="James Brown in the middle of his songs, with the musicians who played on them around them">
            James Brown, some of his songs, and the people on them.
          </Shot>
          <Terms
            items={[
              ['Click a picture', 'Lights up what it is connected to and opens a small menu. Click an empty place to bring everything back.'],
              ['▶ Play', 'In a song’s menu. If several artists recorded the song, you can choose whose version to hear. The panel beside the picture, or below it on a phone, lists the versions and who played on them.'],
              ['Show more songs', 'In an artist’s menu. Adds six more of their songs, with some of the people on each. A song’s menu has “Show everyone on it” when some are missing.'],
              ['Expand leaf nodes', 'The button above the picture opens every artist and song at the edge of the graph: two songs for each artist, and up to three more people for each song. Click it again to go further. In a node’s menu, “Expand its leaf nodes” does the same for what is joined to that one.'],
              ['Start a new graph here', 'Clears the picture and starts again from that artist or song.'],
              ['Point at a line', 'Tells what the artist did on the song, such as which instrument they played.'],
              ['Drag a picture', 'Moves it, and the others make room.'],
              ['Cover versions', 'Tick it to also join artists who recorded the same song separately. Untick it to see only people who worked on the same recording.'],
              ['Compact', 'Packs everything closely together.'],
            ]}
          />
          <p>
            Who played on what comes from <a href="https://www.discogs.com" target="_blank" rel="noopener noreferrer" className={linkClass}>Discogs</a>, which
            its users write, so some people are missing and a few are wrong. Photos of artists come from Wikimedia Commons.
          </p>
        </Section>

        <Section id="history" title="History">
          <p>History shows what you have played, latest first.</p>
          <Shot name="history" width={1600} height={450} alt="The history page, a list of songs with their channels">
            History, with the latest song on top.
          </Shot>
          <Terms
            items={[
              ['Click a song', 'Plays it, then continues down the list.'],
              ['Tick songs', 'Then choose Play to hear just those, or Delete to remove them.'],
              ['♡', 'Adds the song to your favorites, as in Browse.'],
              ['Sort', 'By time, title or channel. Click again to reverse the order.'],
            ]}
          />
        </Section>

        <Section id="phone" title="On a phone">
          <ul className="list-disc space-y-1 pl-5">
            <li>On Player, the channels are below the song. Tap a group such as Jazz to see its channels. A group with just one channel starts playing it. Held sideways, every channel is listed below the video.</li>
            <li>The language is chosen at the very bottom of the page, or at the top of Help.</li>
            <li>In Browse, tap Filters to open or close the filters.</li>
            <li>Tap A− or A+ at the top to change the text size. The page adjusts to fit the screen.</li>
          </ul>
        </Section>

        <Section id="trouble" title="If a song won’t play">
          <p>
            <strong>“Video unavailable”</strong> means the video has been taken off YouTube, or YouTube is refusing to
            play videos here for a while. Soundings skips to another song. If YouTube refuses two in a row that do
            exist, Soundings pauses and says so. Wait 15 to 30 minutes, then choose <strong>Try again</strong>.
          </p>
          <p>
            The <Link href="/playback-log" className={linkClass}>failed tracks report</Link> lists each track that
            failed, when it failed, and whether it had played before. It needs a password, and so does
            the <Link href="/requests" className={linkClass}>list of requests</Link>.
          </p>
        </Section>

        <Section id="data" title="What is saved">
          <p>
            Your channels, history and favorites are kept in this browser, so your phone and computer each have their own.
            Clearing the browser’s data for this site erases them.
          </p>
          <p>
            The playback log is different: it is stored on the Soundings server, not in your browser. Each time a
            video plays or fails, it saves the song, the time, the site address, how many videos you loaded recently,
            and a random code for your browser. It does not save your name or email. The failed tracks report is made
            from this log and needs a password to open.
          </p>
          <p>
            When you ask for music, your words, the time and the same random code are saved on the server with the set
            we make, so please leave out anything private. This browser remembers which sets are yours.
          </p>
          <p>
            <Link href="/privacy" className={linkClass}>Privacy</Link>
          </p>
        </Section>
    </GuideFrame>
  )
}
