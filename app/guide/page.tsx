import Link from 'next/link'
import AppHeader from '@/app/components/AppHeader'

const linkClass = 'text-indigo-300 underline underline-offset-2 hover:text-indigo-100'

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

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 space-y-3">
      <h2 className="text-lg font-semibold">{SECTIONS.find(s => s.id === id)?.title}</h2>
      {children}
    </section>
  )
}

function Terms({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-zinc-800 border-y border-zinc-800">
      {items.map(([term, text]) => (
        <div key={term} className="py-2 sm:flex sm:gap-4">
          <dt className="shrink-0 font-medium sm:w-44">{term}</dt>
          <dd className="text-zinc-300">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A picture from public/guide. Click it to see it full size. */
function Shot({ name, width, height, alt, children }: { name: string; width: number; height: number; alt: string; children: React.ReactNode }) {
  const src = `/guide/${name}.webp`
  return (
    <figure className="space-y-1.5 py-1">
      <a href={src} target="_blank" rel="noopener" title="See it full size">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={width} height={height} loading="lazy" className="h-auto w-full rounded-lg border border-zinc-700" />
      </a>
      <figcaption className="text-sm text-zinc-400">{children}</figcaption>
    </figure>
  )
}

export default function GuidePage() {
  return (
    <div className="flex min-h-screen scheme-dark flex-col bg-zinc-950 text-zinc-100">
      <AppHeader />
      <main className="mx-auto w-full max-w-[800px] space-y-10 px-4 pb-16 pt-4 text-[0.9375rem] leading-relaxed">
        <header className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/soundings.png" alt="" className="h-auto w-full" />
          <h1 className="text-2xl font-semibold">Help</h1>
          <p>
            Soundings plays hand-picked music from YouTube: about 10,000 songs in nearly 60 channels, from A History of Rock
            Music to Bebop, Bossa Nova and Romantic Piano. There is nothing to sign in to.
          </p>
          <p>
            Wander through a century of music. Pick an area and let it play. Every choice you make is a new playlist. Hit Next when you’re bored. When something
            catches your ear, see what’s near it on the <Link href="/map" className={linkClass}>Map</Link>, and who’s behind it
            in <Link href="/connections" className={linkClass}>Connections</Link>.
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

        <Section id="listen">
          <p>
            The music keeps playing while you look around the other pages. A song stops only when it ends or you choose
            another one. If you reload the page, the same song waits where it left off: click the arrow to go on.
          </p>
          <Shot name="player" width={1584} height={1009} alt="The player on a computer: channels on the left, the video, song and controls on the right">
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
              ['♡', 'Adds the song to your favorites. Click it again to take it off. On its own it doesn’t change what plays: see “♥ My favorites” under Channels.'],
              ['YouTube ↗', 'Opens the video on YouTube.'],
              ['Full screen button', 'The four corners under the video. Makes the video fill the screen and keeps Prev and Next beside it. Exit or the Esc key brings the page back. On an iPhone, use YouTube’s own button in the video.'],
              ['Share button', 'Makes a link to the current song and channel, with your choices under Views. Whoever opens it gets the same choices in place of their own, and can click Clear to drop them. Your favorites are not shared.'],
              ['Back to what you were hearing', 'Appears after you start something from Browse or History. Click it to return to the earlier song. Otherwise that song comes back when your list ends.'],
              ['1,234,567 views', 'After the year, and under the colored strip. How often this video had been watched on YouTube when we last noted it down, which is when a song joins the collection, and again whenever the number has moved by a tenth.'],
              ['Connections', 'After the year and set. Opens the Connections page on this song, to see who made it and what else they were on.'],
            ]}
          />
        </Section>

        <Section id="channels">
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
              ['The number', 'How many songs the channel or group has within the years and quality you have chosen. It changes as you drag the years. A faded channel has none.'],
              ['Click a group', 'Chooses all of its channels for the next song. The song that is playing carries on.'],
              ['Tick a box', 'Adds that channel, or the whole group, to what you have chosen. To hear Rock and Soul / R&B, click Rock, then tick Soul / R&B. Untick it to take it out. A dash means only some of the group is chosen. The song that is playing carries on.'],
              ['Views', 'Under Prev and Next, or under the channels on a phone held upright. It is on Browse and the Map too, and a choice made on one counts on all three. Limits what the player picks at random, and what Browse and the Map show, until you clear it: only certain years, honored records, popular or well-loved videos, or your favorites. The song that is playing carries on, and a list you start from Browse plays as shown. The choices listed are those the chosen channels have; “See all choices” selects All.'],
              ['Year', 'Click a year to choose the five years before and after it. Drag either end to change the range, or drag the part between them to move all of it, say from one decade to the next. “All years” goes back to every year and keeps your other choices. The numbers above change as you go. With a mouse, point at a bar to see its year and how many songs it has. The green bar with ♪ is the year of the song that is playing. The slider covers the years of the channels you have chosen. A few songs have no year, and only play when you haven’t chosen any.'],
              ['On a published list', 'Records in the Grammy Hall of Fame or the Library of Congress’s National Recording Registry. If an album is on the list, all its songs count.'],
              ['Huge hits … Hidden gems', 'The colored strip under Views sorts songs by how often their videos have been watched, anywhere in the world. The bars and numbers show how many songs of each kind the channels you have chosen have. Click a part to hear that kind, and click others to add them. Click one again to take it out. With none chosen, you hear everything. The green arrow points to where the song that is playing stands, with its number of views. The views are for our video: a famous song can land in Hidden gems when a record label’s own upload has few.'],
              ['How loved', 'How many of the people who watched a song’s video liked it, compared with other songs from the same channel and decade that are about as well known. Adored is the top tenth, Loved the quarter after it. Choose it with Hidden gems to find little-known songs that people treasure.'],
              ['Picture', 'Moving video has something to watch, such as a music video or a concert. Still picture shows one picture from start to end, usually the album cover. A few slideshows and turning records count as moving.'],
              ['Sharpness', 'HD videos are the sharper ones. An album cover can be HD too.'],
              ['♥ My favorites', 'To hear only the songs you marked with ♡, choose All, open Views, and tick it. It is there once the channels you have chosen have a favorite in them. Clear goes back to everything.'],
              ['Sets', 'Below the song. Open it and untick the sets you want left out. Your choice is remembered.'],
            ]}
          />
          <Shot name="views" width={1536} height={773} alt="The Views panel with Huge hits chosen">
            Views, with only Huge hits chosen: 2,552 of the 9,077 songs. Clear goes back to everything.
          </Shot>
        </Section>

        <Section id="browse">
          <p>
            Browse lists every song. It opens on the set that is playing now, with its group, channel and set ticked among the others.
            Choose <strong>clear</strong> to see everything.
          </p>
          <Shot name="browse" width={1600} height={1203} alt="Browse, with filters on the left and the songs of one set on the right">
            Browse, opened from the song that is playing. The yellow line says that the player is set to Huge hits only.
          </Shot>
          <Terms
            items={[
              ['Play', 'Click a song. The songs after it follow in the order shown.'],
              ['Narrow the list', 'Tick any groups, channels, sets or artists, or click a name to choose just that one. Channels are those of the ticked groups, and sets those of the ticked channels. Click “more” to see the rest of a long list.'],
              ['Yellow line at the top', 'Appears when Views in the player is hiding songs here. Clear shows everything again.'],
              ['Search', 'Looks in titles, artists, albums and the notes about each song, through the whole collection. It clears your ticks; tick again to narrow what it found.'],
              ['Ask for music', 'Name an artist, a style or a moment in history. If we don’t have it, we look for it overnight, and the set appears here, under My Sets, usually the next morning. Good ones may be added to the collection for everyone.'],
              ['Grey songs', 'These have no video yet, so they can’t be played.'],
              ['Resize', 'On a computer, drag the line between the filters and the songs. Double-click it to reset.'],
            ]}
          />
        </Section>

        <Section id="map">
          <p>
            Every set in the collection, arranged so that sets that sound alike are near each other. A language model
            rated how each set sounds, from its performers and songs.
          </p>
          <Shot name="map" width={1600} height={1364} alt="The whole map, with a small picture for each set and the names of the channels">
            The whole map. Each small picture is a set, and the labels are channels.
          </Shot>
          <Shot name="map-close-up" width={1600} height={1369} alt="The map up close, with one set in an orange frame">
            Up close. The orange frame marks the set that is playing.
          </Shot>
          <Terms
            items={[
              ['Move around', 'Drag to move, or hold an arrow key. Turn the mouse wheel, pinch, or use + and − to zoom. Fit shows everything.'],
              ['Views', 'Shows only the sets with songs that fit, moved close together. Drag the years to watch the map change. Click its title to slide the panel off the screen, and the tab at the left edge to bring it back. These are the same choices as on Player, so they also limit what it picks and what Browse shows, until you clear them.'],
              ['Click a picture', 'Shows what is in the set, with lines to the sets most like it. The song that is playing carries on.'],
              ['Play set', 'Plays its songs in order.'],
              ['Orange frame', 'The set the current song is from. The map goes to it when a new song starts, until you move the map yourself. The orange square button takes you back to it.'],
            ]}
          />
        </Section>

        <Section id="connections">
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

        <Section id="history">
          <p>History shows what you have played, latest first.</p>
          <Shot name="history" width={1600} height={718} alt="The history page, a list of songs with their channels">
            History, with the latest song on top.
          </Shot>
          <Terms
            items={[
              ['Click a song', 'Plays it, then continues down the list.'],
              ['Tick songs', 'Then choose Play to hear just those, or Delete to remove them.'],
              ['Sort', 'By time, title or channel. Click again to reverse the order.'],
            ]}
          />
        </Section>

        <Section id="phone">
          <ul className="list-disc space-y-1 pl-5">
            <li>On Player, the channels are below the song. Tap a group such as Jazz to see its channels. A group with just one channel starts playing it. Held sideways, every channel is listed below the video.</li>
            <li>In Browse, tap Filters to open or close the filters.</li>
            <li>Tap A− or A+ at the top to change the text size. The page adjusts to fit the screen.</li>
          </ul>
        </Section>

        <Section id="trouble">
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

        <Section id="data">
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
      </main>
    </div>
  )
}
