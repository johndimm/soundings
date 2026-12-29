import AppHeader from '@/app/components/AppHeader'

export default function JournalPage() {
  return (
    <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-200 flex flex-col">
      <AppHeader />
      <style>{`
        .journal-body { font-family: monospace; max-width: 800px; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; color: #d4d4d8; }
        .journal-body h1 { color: #1db954; }
        .journal-body h2 { color: #f4f4f5; border-bottom: 1px solid #27272a; padding-bottom: 0.3rem; margin-top: 2rem; }
        .journal-body h3 { color: #a1a1aa; }
        .journal-body code { background: #18181b; padding: 0.1em 0.3em; border-radius: 3px; color: #34d399; }
        .journal-body ul { padding-left: 1.5rem; }
        .journal-body li { margin: 0.3rem 0; color: #d4d4d8; }
        .problem { color: #f87171; }
        .fix { color: #4ade80; }
        .pending { color: #fbbf24; }
      `}</style>
      <div className="journal-body" dangerouslySetInnerHTML={{ __html: JOURNAL_CONTENT }} />
    </div>
  )
}

const JOURNAL_CONTENT = `
<h1>Soundings Dev Diary</h1>

<h2>2026-12-28</h2>

<h3>The Map follows Year and quality</h3>
<ul>
  <li class="fix">Year and quality now works on the Map too. Sets without a song that fits fade out, and the rest glide together, also while the years are being dragged. The choices are the same ones the player and Browse use.</li>
  <li class="fix">The new arrangement is worked out in the browser (<code>app/map/arrange.ts</code>): each set starts from its home position, all move toward the middle in proportion, and pictures that overlap push each other apart. It took under 0.1 seconds in every case measured, and similar sets stay as close together as on the full map.</li>
  <li class="fix">The panel slides off the left edge and leaves a tab to bring it back. Arrow keys pan the map, and stop at the last pictures.</li>
  <li class="pending">Dragging the years stutters a little.</li>
</ul>

<h3>Opening the player</h3>
<ul>
  <li class="fix">First-time visitors start on All with Huge hits, instead of A History of Rock Music. Those who arrive on another page first get no limits, so that nothing they came for is hidden.</li>
  <li class="problem">Browsers block sound before the first click, so the player could open silent, with a still picture and no hint of what to do. A play button existed, but didn't show in this case. Where sound was allowed, the button appeared and the song then started without a click.</li>
  <li class="fix">Soundings now always opens silent, with a play button on the picture, and waits for a click. After a reload the song waits where it left off.</li>
</ul>

<h3>Channel list</h3>
<ul>
  <li class="fix">Every channel and group shows how many of its songs fit the chosen years and quality, and the numbers change as the slider moves.</li>
  <li class="fix">Whole groups have tick boxes, to mix Rock with Soul / R&amp;B for example. Each group is framed with its channels, under a bigger name.</li>
  <li class="fix">The list spreads over more columns in a wide window. On an upright phone it comes before Year and quality.</li>
</ul>

<h3>Browse, History and Help</h3>
<ul>
  <li class="fix">Browse and History show songs in as many columns as fit, read across and then down.</li>
  <li class="fix">Unticking a group or channel in Browse no longer unticks what was chosen under it: an experiment, undoing the rule from a few days ago.</li>
  <li class="problem">History named the channel that was on, so with All on, every song said "All".</li>
  <li class="fix">It now names the channel each song belongs to. Clicking anywhere on a song plays it, not only its picture.</li>
  <li class="fix">Help has seven pictures of the app.</li>
</ul>

<h3>Techno</h3>
<ul>
  <li class="fix">New Techno channel in the Electronic group: 11 sets, from Kraftwerk and Detroit to Berlin and now. "Detroit Calling" moved there from Deep House. 146 YouTube searches found 140 of 141 songs; every video's title was checked, and six were replaced or filled in by hand.</li>
</ul>

<h3>Album covers in Connections</h3>
<ul>
  <li class="problem">Songs in Connections never had a cover: the look-up leaves out copyrighted pictures, and wants an exact title, while the graph calls a song "T.N.T. (AC/DC)".</li>
  <li class="fix">Soundings now looks for the cover itself on Wikipedia (<code>app/connections/covers.ts</code>), using the name in parentheses as the artist. If there is none, it uses the album's cover, then the video's picture.</li>
  <li class="problem">"Stand By Me (John Lennon)" got the label of Ben E. King's record.</li>
  <li class="fix">The name in parentheses now decides whose version it is, for the picture and for the link back to Soundings.</li>
</ul>

<h3>2,263 popular songs, ten new channels</h3>
<ul>
  <li class="problem">Only 287 of our videos had more than 100 million views, so the best-known end of the collection was thin.</li>
  <li class="fix">Read 16 public YouTube playlists of much-watched videos and kept 2,263 songs we didn't have. The playlists already contain the video ids, so this used no YouTube searches.</li>
  <li class="fix">Each song was filed by style, not by popularity: there is no "popular" channel. About 760 joined existing channels. The rest are in Pop, K-Pop, Latin Pop, Reggaeton, Mexican, Brazilian, Bollywood &amp; Punjabi, World Pop, EDM &amp; Eurodance and Modern Country, with new Pop and Latin groups.</li>
  <li class="fix">DeepSeek named the artist, title, year and channel from each video's title. A second pass checked the years; the errors we were sure of were corrected by hand.</li>
  <li class="fix">Woodstock moved from Psychedelic Underground to Classic Rock. The collection is now 8,900 songs in 682 sets and 55 channels.</li>
  <li class="pending">Some years are still wrong, mostly for older Latin songs, and about 60 of the new songs have none.</li>
</ul>

<h3>From famous to obscure</h3>
<ul>
  <li class="fix">A strip under Prev and Next sorts songs by YouTube views, with a bar and a count for each range: Huge hits, Big hits, Well loved, Deep cuts, Rarely heard. The top range was first called "Everyone knows", which stopped being true once it held hits in Hindi and Spanish.</li>
  <li class="fix">The range of years can be dragged as a whole, the counts follow while it moves, and pointing at a bar shows its year and number of songs.</li>
  <li class="fix">The playing song shows its YouTube views. Browse now shows a song's neighbors: the other sets, channels and groups stay listed beside the ones that are ticked.</li>
</ul>

<h3>Song list built once per deploy</h3>
<ul>
  <li class="problem">The song list was made for every request, and Vercel limits such an answer to 4.5 MB, about 11,000 songs.</li>
  <li class="fix"><code>/api/browse-catalog</code> and <code>/api/set-map</code> are now static, built at deploy time and served from the cache. A mistake in the data stops the deploy instead of giving an empty list.</li>
</ul>

<h3>Faster deploys</h3>
<ul>
  <li class="problem">Deploys went from about 30 seconds to two and a half minutes on December 25, when Vercel was told to install every package fresh so that changed patches would apply. Most of the extra time was not the installing but npm's security audit, which looks up every package again and takes over a minute.</li>
  <li class="fix">Only the patched package, <code>@johndimm/constellations</code>, is now installed fresh; the rest come from Vercel's cache. Deploys skip the audit, which never affected them; run <code>npm audit</code> by hand to see it.</li>
</ul>

<h3>Connections page</h3>
<ul>
  <li class="problem">The Constellations graph was looked up for every song played, and each lookup costs money.</li>
  <li class="fix">Moved it from the player to its own Connections page, where it is looked up only when asked for. Connections and Map have black backgrounds and a black menu bar, like the player.</li>
  <li class="fix">Removed Gemini, and pointed Constellations at its own server on Vercel.</li>
</ul>

<h2>2026-12-27</h2>

<h3>Year, quality and favorites</h3>
<ul>
  <li class="fix">Songs can be limited by year, YouTube views, honors (such as the Grammy Hall of Fame and the National Recording Registry), kind of video, and favorites (♡). The limits apply to what the player picks at random and to Browse, which warns when they hide songs.</li>
  <li class="fix">"See all choices" brings back years and qualities that the chosen channels lack.</li>
</ul>

<h3>Channels</h3>
<ul>
  <li class="fix">The player shows which group, channel and set a song is from, and marks the group of the playing song. Whole groups can be chosen for the next song.</li>
  <li class="problem">Clicking All stopped the song, and some channels appeared twice.</li>
  <li class="fix">All keeps the song playing, and doubled channels are merged. All is also back on phones.</li>
  <li class="fix">Phones held sideways use the desktop layout. The taste profile is gone from the player.</li>
</ul>

<h3>Requests made on demand</h3>
<ul>
  <li class="fix">A set asked for in Browse is now made right away, with the morning job as backup when the YouTube quota is used up.</li>
</ul>

<h2>2026-12-26</h2>

<h3>A map of the sets</h3>
<ul>
  <li class="fix">New Map page: every set is a picture on a plane, with similar sets near each other. The language model rates how each set sounds on scales such as energy, swing and rawness, and <code>scripts/build-set-map.mjs</code> arranges them with t-SNE. The daily job slips new sets in without moving the rest far. It opens on the set that is playing.</li>
</ul>

<h3>Ask for music</h3>
<ul>
  <li class="fix">Listeners can ask for music in Browse. Requests are kept in the database and made into sets; the owner approves them on <code>/requests</code> before they join the collection.</li>
</ul>

<h3>A bigger collection</h3>
<ul>
  <li class="fix">Added Field Recordings, House, three Hip-Hop channels, The Musicians' Strike (1940s records with choirs in place of bands), 42 essential albums and a set of boxed sets.</li>
  <li class="fix">Then moved the albums and boxed sets into the channels of their genres, which added Classic Jazz, Modern Jazz, Early Music, Opera &amp; Song, Alternative Rock, Old-Time &amp; Folk and Classical Guitar.</li>
  <li class="fix">Soundings now describes itself as a collection of music videos, not as music discovery that learns your taste.</li>
</ul>

<h3>Player and Browse</h3>
<ul>
  <li class="fix">Year slider, which covers only the current selection; 183 missing years filled in for A History of Rock Music.</li>
  <li class="fix">Our own full screen, which keeps Prev and Next. No more YouTube quota checks, counter or banner.</li>
  <li class="fix">Long titles wrap in Browse instead of being cut off, and the top menu stays in the same place on every page.</li>
</ul>

<h2>2026-12-25</h2>

<h3>New channels</h3>
<ul>
  <li class="fix">Christmas &amp; Holidays: 18 sets, 210 songs.</li>
  <li class="fix">World Classical: Ustad Mohammad Omar, Hamza El Din, Diga Rhythm Band.</li>
  <li class="fix">After the Beatles, Up from the Roots, Red Clay, Swiss Movement, Elephant Mountain and Aoxomoxoa.</li>
</ul>

<h3>Constellations</h3>
<ul>
  <li class="problem">Nodes sometimes lost their lines, or spun forever.</li>
  <li class="fix">A search that finishes after a newer one has started no longer replaces the graph. The spinner now stops when duplicate nodes are merged, and lookups that never answer are given up. Both are patches to <code>@johndimm/constellations</code>.</li>
  <li class="problem">The patches had no effect on Vercel, which reused old packages.</li>
  <li class="fix">Vercel now installs packages fresh for every deploy.</li>
  <li class="fix">A node's menu links to the artist or song in Browse, when we have it.</li>
</ul>

<h3>Daily job</h3>
<ul>
  <li class="problem">19 songs had been removed by mistake.</li>
  <li class="fix">Restored them. The job now checks that a video matches its song, replaces wrong ones, waits for the network, and never runs twice at once.</li>
</ul>

<h2>2026-12-24</h2>

<h3>Browse</h3>
<ul>
  <li class="fix">Browse uses filterpanel: group, channel, set and artist, with text search. A click plays a song in place and continues down the list.</li>
  <li class="problem">The filterpanel package changes its masks in place, which React 19 doesn't notice, so the counts stood still.</li>
  <li class="fix">Replaced it with a local TypeScript copy.</li>
</ul>

<h3>Never interrupt a song</h3>
<ul>
  <li class="fix">The music stops only when the listener picks something else. Moving between Player and Browse keeps the song, a reload resumes it where it was, and the player's group and channel follow it.</li>
</ul>

<h3>Phones</h3>
<ul>
  <li class="problem">Pinching could enlarge the page but not shrink it. Several viewport widths were tried; each broke something else.</li>
  <li class="fix">The app reads the pinch itself and changes the text size, so the page always fits the screen. A- and A+ do the same.</li>
  <li class="fix">Channels are grouped, with larger buttons. Held sideways, the video fits beside the song and its buttons. New app icon, and the app can be installed.</li>
</ul>

<h3>"Video unavailable"</h3>
<ul>
  <li class="problem">YouTube gives error 150 both when a video is gone and when it is blocking us, and the player couldn't tell which.</li>
  <li class="fix">The app now asks YouTube whether the video still exists. Every play and error is logged, with a private report for the owner. 32 dead links were cleared, and the daily job looks for more and replaces them.</li>
  <li class="problem">A failed search (HTTP 429) was treated as "not found", which deleted the song.</li>
  <li class="fix">Songs are no longer removed because a search failed.</li>
</ul>

<h3>Simpler</h3>
<ul>
  <li class="fix">Removed ratings, Settings, the Channels page, creating and deleting channels, and logout. New channels reach people who already use Soundings without clearing localStorage. Help was rewritten.</li>
</ul>

<h2>2026-12-23</h2>

<h3>From discovery to a collection</h3>
<ul>
  <li class="problem">Searching YouTube while people listened used up the quota, and making a new player for each song set off error 150, YouTube's rate limit.</li>
  <li class="fix">Songs now come from sets made in advance: 27 genres and 2,784 songs, 1,882 of them with videos already found. One YouTube player is reused with <code>loadVideoById()</code>.</li>
  <li class="fix">Channels play like a shuffled deck of cards, and several can be mixed.</li>
  <li class="fix">A daily job finds the missing videos within the quota, then commits and pushes them.</li>
  <li class="fix">YouTube is the default, with no login. First Browse page; Laurel Canyon, Orchestral Classical and Bond, James Bond added; "500 Songs" became A History of Rock Music, with credit to Andrew Hickey.</li>
</ul>

<h2>2026-05-06</h2>

<h3>YouTube ToS compliance</h3>
<ul>
  <li class="fix">Fixed YouTube branding icon: replaced the single-path red rectangle with two paths — red background + white play triangle — to meet YouTube's brand guidelines requiring the official red/white logo.</li>
  <li class="fix">Added <code>/privacy</code> page (Privacy Policy) with sections covering: no user accounts, localStorage-only personal data, LLM summary transmission, YouTube API Services, data export, cookies, and a Beta notice about future optional accounts.</li>
  <li class="fix">Added <code>/terms</code> page (Terms of Use) with anchor IDs <code>#acceptance</code> and <code>#youtube-tos</code>. Explicit callout: "By using Soundings, you agree to be bound by the YouTube Terms of Service."</li>
  <li class="fix">Added <code>/docs/youtube-response</code> page: point-by-point response to the YouTube API Services violations report V.1 (violations III.D.1c, III.A.1, III.A.2a/b/c/d/e/g/i, III.F.2a,b). Each card links with an anchor to the relevant section of the privacy or terms page.</li>
  <li class="fix">Added Privacy and Terms links to the landing page footer.</li>
</ul>

<h3>Music playing on /privacy and /terms</h3>
<ul>
  <li class="problem">Visiting <code>/privacy</code> or <code>/terms</code> would start background music because <code>PersistentPlayerHost</code> was mounting the off-screen Spotify player on those routes.</li>
  <li class="fix">Added an <code>isStaticPage</code> check in <code>PersistentPlayerHost</code>: when the current pathname is <code>/privacy</code> or <code>/terms</code>, the component returns <code>{children}</code> directly without mounting the player, exactly like the home-page exclusion already in place.</li>
  <li class="fix">Created <code>app/components/AudioSilencer.tsx</code>: a client component that polls every 350ms to pause any <code>&lt;audio&gt;</code> or <code>&lt;video&gt;</code> elements and post a pause message to YouTube iframes. Used on static pages as a belt-and-suspenders guard.</li>
</ul>

<h3>Channels tab row: word-wrap instead of horizontal scroll</h3>
<ul>
  <li class="problem">When many channels existed, the channel tab strip in <code>PlayerClient</code> overflowed horizontally, requiring the user to scroll sideways to see all tabs.</li>
  <li class="fix">Changed the channel container from <code>overflow-x-auto</code> to <code>overflow-y-auto overflow-x-hidden max-h-[min(42vh,12rem)]</code> and added <code>flex-wrap</code> to the inner row so tabs wrap naturally across multiple lines.</li>
</ul>

<h3>DEFAULT_LLM_PROVIDER from environment</h3>
<ul>
  <li class="fix">Added <code>DEFAULT_LLM_PROVIDER</code> constant in <code>app/lib/llm.ts</code>, reading from <code>process.env.DEFAULT_LLM_PROVIDER</code> with a fallback to <code>'deepseek'</code>. Changed the default parameter in <code>getNextSongQuery</code> to use it. Added <code>DEFAULT_LLM_PROVIDER=deepseek</code> to <code>.env.local</code>.</li>
</ul>

<h3>Discovery docs: how Soundings differs from Spotify</h3>
<ul>
  <li class="fix">Added <code>/docs/discovery</code> page covering three differentiators from Spotify's prompt-to-playlist: (1) interaction model — "just click Next", tracks pushed one at a time rather than browsed from a list; (2) tuning — the prompt is only the seed, ratings are fed back into every subsequent LLM request; (3) control — ratings in localStorage, viewable/editable, exportable as JSON.</li>
  <li class="fix">Added the discovery card to the <code>/docs</code> index, positioned first.</li>
</ul>

<h2>2026-04-19</h2>

<h3>"Load startup channels" button</h3>
<ul>
  <li class="problem">After System Reset the persisted channel list is exactly one empty <code>All</code> row. The blank-slate auto-loader intentionally skips the server fetch in that case (<code>allOnlyEmptyWipe</code> short-circuit), so the user lands on a barren player with nothing to play and no obvious next step.</li>
  <li class="fix">Player now renders a <code>Load startup channels</code> button in the empty state (no current card, no queue, channels ≤ 1 and either empty or the empty All). Clicking it hits <code>GET /api/startup-channels?source=spotify|youtube</code>, which reads the user-curated bundles (<code>data/factory-channels-youtube.json</code> or <code>data/factory-channels.json</code>). Response is parsed through <code>parseChannelsImport</code>, wrapped with <code>ensureAllChannel</code>, persisted via <code>saveChannels</code>, and the preferred active channel is hydrated. A missing file or invalid shape renders a small error under the button instead of silently failing.</li>
  <li class="fix">Button is source-aware: label copy and file fetched follow the active source so the Spotify bundle never leaks into a YouTube session and vice-versa.</li>
</ul>

<h3>Spotify login flicker loop (YouTube-test fixture leak)</h3>
<ul>
  <li class="problem">Logout → pick Spotify → screen flickers; server log floods with <code>POST /api/youtube-resolve-test 200</code>. Root cause: <code>youtubeResolveTestActive</code> lingering from a dev server env sent <code>youtubeResolveTest: true</code> on every <code>/api/next-song</code> call regardless of source, returning YouTube fixtures to Spotify sessions and triggering a resolve retry loop.</li>
  <li class="fix">Renamed effective flag to <code>testModeForSource = youtubeResolveTestActive &amp;&amp; sourceRef.current === 'youtube'</code>. Applied across all three call sites. Server-side guard added: <code>rawSource === 'youtube'</code> required before fixture short-circuit fires.</li>
</ul>

<h3>YouTube: force start at 0s</h3>
<ul>
  <li class="problem">Some tracks jumped straight to ~30s on first play due to YouTube's "resume where you left off" feature applying saved offsets to embedded iframes.</li>
  <li class="fix">Three-layer fix: <code>&amp;start=0</code> in embed URL; unconditional <code>seekTo(0, true)</code> in <code>onReady</code> before <code>playVideo()</code>; one-shot safety seek in <code>onStateChange</code> on first PLAYING transition if <code>getCurrentTime() &gt; 1.5</code>.</li>
</ul>

<h3>Queue delete = 0.5★ skip</h3>
<ul>
  <li class="problem">Clicking × on an Up Next row silently dropped the track — the DJ had no signal and would suggest the same sonic territory again.</li>
  <li class="fix">Removing a track from the queue now records a 0.5-star rating in both <code>cardHistory</code> and <code>sessionHistory</code>. Guard: if the track is already in history, the existing rating is not overwritten.</li>
</ul>

<h3>All channel learns from every channel</h3>
<ul>
  <li class="fix">When the active channel is <code>earprint-all</code>, the DJ merges <code>sessionHistory</code> and <code>cardHistory</code> across every channel before calling the LLM. All's own refs take precedence; other channels overlay dedup-by-<code>track|artist</code>. Per-channel sampling caps each non-All contribution to a stratified sample (last 15 recent + top 10 highest-rated + 5 lowest-rated). The merge is read-only at query time and does not mutate any channel's stored state.</li>
</ul>

<h3>Per-source factory channels</h3>
<ul>
  <li class="fix">Factory snapshots are now source-specific. The <code>save-factory</code> API accepts <code>?source=spotify|youtube</code> and writes <code>data/factory-channels.&lt;source&gt;.json</code>. Added a dev-only "Save factory file" button in Settings that captures the current session as the factory default for whichever source is active.</li>
</ul>

<h3>Source switch clears per-channel playback, preserves user data</h3>
<ul>
  <li class="fix">Flipping source wipes <code>currentCard</code>, <code>queue</code>, <code>playbackPositionMs</code>, and <code>playbackTrackUri</code> on every channel but keeps history, ratings, genres, notes, sliders, and the taste profile.</li>
</ul>

<h3>Source selector removed from Settings</h3>
<ul>
  <li class="problem">The in-app "Playback Source" toggle allowed inconsistent state: source set to YouTube, localStorage full of Spotify entries, Spotify SDK still connected.</li>
  <li class="fix">Removed the selector. Source is implied by login path — Spotify OAuth appends <code>?spotify_login=1</code>; <code>/api/auth/youtube</code> appends <code>?youtube_login=1</code>. One source of truth.</li>
</ul>

<h3>Fresh-login localStorage scrub</h3>
<ul>
  <li class="problem">Race condition: <code>PersistentPlayerHost</code>'s <code>&lt;Suspense&gt;</code> wrapper causes the fallback (including <code>PlayerClient</code>) to hydrate before the Suspense resolves, letting <code>PlayerClient</code> read stale cross-source channel data from localStorage.</li>
  <li class="fix">Extracted reset into <code>app/lib/freshLogin.ts</code> with a module-level idempotence flag. Called from both <code>PersistentPlayerHostInner</code>'s render body and the top of <code>PlayerClient</code>'s hydration effect — whichever fires first wins.</li>
</ul>

<h3>YouTube playback: three separate failure modes fixed</h3>
<ul>
  <li class="problem"><strong>Autoplay reliability.</strong> Chrome blocks cross-origin iframe autoplay-with-sound. <code>autoplay=1</code> alone was not enough.</li>
  <li class="fix"><code>PlayerClient</code> now imperatively calls <code>youtubePlayerRef.current?.play()</code> on <code>currentCard</code> change, using a YT JS API → postMessage → <code>pendingPlayRef</code> fallback chain.</li>
  <li class="problem"><strong>postMessage origin mismatch.</strong> Target origin <code>https://www.youtube.com</code> fails when the iframe's <code>contentWindow.location</code> is still <code>about:blank</code>.</li>
  <li class="fix">Changed to <code>'*'</code> — matches the upstream YT IFrame API's own behavior.</li>
  <li class="problem"><strong>React Strict Mode double-wrap.</strong> Effects run twice in dev: two <code>new YT.Player()</code> calls bound to the same iframe; second wrapper never receives <code>onReady</code>; <code>getCurrentTime()</code> returns 0 forever.</li>
  <li class="fix">Added <code>wrapperCreatedRef</code> to gate wrapper creation to once per instance. Stopped calling <code>YT.Player.destroy()</code> in cleanup — it removes the iframe from the DOM under React.</li>
</ul>

<h3>Misleading "Connecting to Spotify…" in YouTube mode</h3>
<ul>
  <li class="fix">Gated the loading message on source. <code>deviceId</code> is forever-null in YouTube-only mode so the message was perpetually shown until the first track resolved.</li>
</ul>

<h2>2026-04-18</h2>

<h3>Music map on channels page</h3>
<ul>
  <li class="fix">Added the 3D music map to the bottom of each channel on <code>/channels</code>. Reuses the existing <code>MusicMap</code> component with history normalized from the channel export type (<code>albumArt ?? null</code>, <code>uri ?? null</code>, <code>stars ?? null</code>).</li>
</ul>

<h3>Queue population decoupled from auto-advance</h3>
<ul>
  <li class="problem">Three guards in <code>PlayerClient</code> checked <code>autoNextAtEndRef.current</code> before populating the queue, so with auto-advance off the queue stayed empty and the user saw only "Up Next" pending suggestions, never a ready queue.</li>
  <li class="fix">Removed all three <code>autoNextAtEndRef.current</code> guards from queue-filling code paths (<code>promoteDjPendingByIdOnly</code> max-take calculation, rest-cards slice, and <code>consumeDjSuggestionBuffer</code> top-up guard). Auto-advance now only controls whether the player advances automatically at track end — queue always fills to depth 3.</li>
</ul>

<h3>Proactive queue and buffer refill</h3>
<ul>
  <li class="fix">Changed the auto-fill trigger from <code>suggestionBuffer.length === 0</code> to <code>suggestionBuffer.length &lt;= 1 || queue.length &lt;= 1</code>. Both the DJ suggestion buffer and the ready queue now refill one step earlier, preventing the gap between the last song finishing and the next LLM response arriving. Existing <code>djInventoryFull()</code> (both ≥3) and 15s <code>FETCH_COOLDOWN_MS</code> guards prevent over-requesting.</li>
</ul>

<h3>Slot label stripped from DJ reasons</h3>
<ul>
  <li class="problem">The LLM was echoing its internal slot terminology ("Slot 1 — …" or "Slot 2:") into the <code>reason</code> field that appears in the player UI.</li>
  <li class="fix">Added a regex strip in <code>parseLLMResponse</code> in <code>llm.ts</code>: removes leading "Slot N —" and "Slot N:" patterns. Also updated the system prompt to instruct the model not to include slot labels in reason strings.</li>
</ul>

<h3>Album art gradient lightened</h3>
<ul>
  <li class="fix">The gradient overlay at the bottom of the album art panel was too heavy (<code>from-black via-black/60</code>), making all cover art look faded. Changed to <code>from-black/80 via-transparent</code> so the gradient fades to clear instead of staying dark across the full image.</li>
</ul>

<h3>Guide fully rewritten</h3>
<ul>
  <li class="fix">Rewrote all sections of <code>app/guide/page.tsx</code> to match the current UI: channel tabs, channel settings page, auto-advance checkbox, queue vs. Up next distinction, and the music map.</li>
  <li class="fix">Removed the old album-indicator.png screenshot; added channel-settings.png with a walkthrough for creating a channel. Swapped music-map.svg for music-map.png.</li>
  <li class="fix">Removed the LLM provider section (no longer shown to end users).</li>
</ul>

<h3>Music map grid lines brightened</h3>
<ul>
  <li class="fix">Grid lines in <code>MusicMap.tsx</code> were nearly invisible against the dark background. Changed both face-grid and connecting-edge colors from <code>#3f3f46</code>/<code>#52525b</code> (zinc-700/600) to <code>#71717a</code> (zinc-500).</li>
</ul>

<h3>Channel-switch race condition — wrong album art</h3>
<ul>
  <li class="problem">Switching channels while a Spotify resolve was in flight let the old channel's results (e.g. Saint-Saëns artwork) apply to the new channel's state (e.g. Charles Mingus track).</li>
  <li class="fix">Added <code>resolvingRef.current = false</code> in <code>loadChannelIntoState</code> so any in-flight resolve from the previous channel is abandoned. Also captured the active channel ID before each async resolve in <code>promoteDjPendingByIdOnly</code>, <code>startPlaybackFromSuggestions</code>, and <code>topUpQueueFromSuggestions</code>; after the await, the result is discarded if the channel has since changed.</li>
</ul>

<h3>Multiple artists on SpotifyTrack</h3>
<ul>
  <li class="fix">Spotify's API returns the full <code>artists</code> array but only the first was stored. Added <code>artists?: string[]</code> to the <code>SpotifyTrack</code> interface and populated it in both <code>searchTrack</code> and <code>getTracksByIds</code> in <code>spotify.ts</code>.</li>
  <li class="fix">Player display uses <code>track.artists.join(', ')</code> when more than one artist is credited, falling back to <code>track.artist</code> otherwise.</li>
</ul>

<h3>Composed year hallucination fix</h3>
<ul>
  <li class="problem">The LLM was setting <code>composed</code> for living artists (e.g. Chappell Roan shown as 1959), because the guidance only said "omit for contemporary recordings" without a hard cutoff.</li>
  <li class="fix">Strengthened the system prompt: "NEVER set <code>composed</code> for any living artist or any song written after 1970. If in doubt, omit it." Also added a display-layer guard: if <code>releaseYear &gt; 1990</code>, trust Spotify's year rather than showing the LLM-provided <code>composed</code> value.</li>
</ul>

<h2>2026-04-09</h2>

<h3>Gemini model</h3>
<ul>
  <li class="fix">Added <code>gemini-2.0-flash</code> as a selectable LLM provider. Wired up the Gemini REST endpoint (<code>generateContent</code>) with proper error reporting (status + body on non-200).</li>
</ul>

<h3>Time period quick-pick buttons</h3>
<ul>
  <li class="fix">Added toggle buttons below the Time period text field in <code>SessionPanel</code>: decade presets (<strong>40s – Recent</strong>) and classical era presets (<strong>Medieval, Renaissance, Baroque, Classical, Romantic, 20th C.</strong>).</li>
  <li class="fix">Single-select toggle — clicking a selected button clears the field; clicking another sets it. Custom free-text entry still works alongside the buttons.</li>
</ul>

<h3>Region list rebalanced</h3>
<ul>
  <li class="fix">Region quick-pick had no entry for Western Europe but three for Africa. Replaced <em>West Africa / East Africa / North Africa &amp; Middle East</em> with <em>Africa</em> and <em>Middle East</em> as separate entries; added <em>Western Europe</em>. Final list: US &amp; Canada, UK &amp; Ireland, Western Europe, Scandinavia, Eastern Europe, Latin America, Brazil, Caribbean, Africa, Middle East, India, East Asia, Southeast Asia.</li>
</ul>

<h3>YouTube HTML entity decoding</h3>
<ul>
  <li class="fix">YouTube Data API returns HTML-encoded video titles (e.g. <code>Groovin&#39; High</code> instead of <code>Groovin' High</code>). Added <code>decodeHtmlEntities()</code> in <code>app/lib/youtube.ts</code> and applied it to the raw snippet title before parsing artist / track name.</li>
</ul>

<h2>2026-04-08</h2>

<h3>Mobile map and guide polish</h3>
<ul>
  <li class="fix">Adjusted <code>MusicMap</code> responsive styles so the embedded map renders correctly on small screens.</li>
  <li class="fix">Guide link visible on mobile.</li>
</ul>

<h3>Map touch-scroll fix</h3>
<ul>
  <li class="problem">On mobile, dragging the music map also scrolled the page — React registers touch listeners as passive by default, so <code>preventDefault()</code> was silently ignored.</li>
  <li class="fix">Attached <code>touchstart</code> / <code>touchmove</code> / <code>touchend</code> listeners directly on the canvas element with <code>{ passive: false }</code> so <code>preventDefault()</code> works and page scroll is suppressed while panning the map.</li>
</ul>

<h2>2026-04-07</h2>

<h3>Mobile layout</h3>
<ul>
  <li class="fix">Full responsive pass on the player. Top-level layout switches from <code>flex-col</code> to <code>flex-row</code> at the <code>sm</code> breakpoint. Session sidebar hidden on mobile; music map moves below the player on small screens (shown via a dedicated mobile-only block in <code>SessionPanel</code>).</li>
  <li class="fix"><code>globals.css</code>: <code>overflow-x: hidden</code> on <code>html/body</code>, <code>min-width: 0</code> on inputs to prevent horizontal blowout.</li>
</ul>

<h2>2026-04-06</h2>

<h3>YouTube playback — progress bar</h3>
<ul>
  <li class="fix"><code>YoutubePlayer.tsx</code> now fires <code>onTimeUpdate</code> (current time) and <code>onDurationChange</code> callbacks so <code>PlayerClient</code> can drive the shared progress slider and auto-advance logic — same path as Spotify local timer. Iterated through three commits to get slider syncing right.</li>
</ul>

<h3>Source toggle hidden when YouTube-only</h3>
<ul>
  <li class="fix">When the player is launched in <code>youtubeOnly</code> mode (no Spotify token), the source-picker radio group is hidden in <code>SessionPanel</code> so users aren't shown an irrelevant choice.</li>
</ul>

<h3>Status page</h3>
<ul>
  <li class="fix">Added <code>/status</code> page: shows server-side Spotify and YouTube health at a glance — useful for diagnosing rate-limit and auth issues without digging through logs.</li>
</ul>

<h3>Guide update</h3>
<ul>
  <li class="fix">Refreshed <code>public/guide.html</code> and <code>public/guide.md</code> to cover YouTube source, artist quick-picks, and the music map.</li>
</ul>

<h2>2026-04-05</h2>

<h3>LLM-suggested artist quick-pick buttons</h3>
<ul>
  <li class="fix">Added <code>suggested_artists</code> to the LLM JSON response — 8–12 artist names that fit the user's taste and constraints. Prompt instructs the model to use canonical names, vary styles, and return fewer rather than invent names.</li>
  <li class="fix"><code>SessionPanel</code>: artist chips rendered as toggle buttons below the Artist section. LLM suggestions appear first; any already-selected names not in the latest response stay visible until toggled off. Clicking adds the artist to the filter; clicking again removes it.</li>
  <li class="fix">Free-text artist hint field still available for open-ended guidance ("lean Coltrane, avoid smooth jazz").</li>
</ul>

<h3>YouTube video ID hints in LLM response</h3>
<ul>
  <li class="fix">LLM can now include <code>youtube_url</code> or <code>youtube_video_id</code> on any song row. When present, YouTube resolve skips the expensive <code>search.list</code> call (100 quota units) and builds the track directly from the known ID. Prompt warns the model not to invent fake IDs.</li>
  <li class="fix">Parsing handled by <code>rawYoutubeVideoIdFromRow()</code> in <code>llm.ts</code>, which accepts all four key spellings and runs the result through the existing <code>extractYoutubeVideoId()</code> validator.</li>
</ul>

<h3>Music map extracted and embedded in main player</h3>
<ul>
  <li class="fix">Extracted the map canvas into <code>app/player/MusicMap.tsx</code> (was inlined in <code>/map/page.tsx</code>). <code>SessionPanel</code> accepts an optional <code>musicMap</code> ReactNode and renders it to the right of the Up next queue on desktop.</li>
  <li class="fix">The standalone <code>/map</code> page still works and shows the full legend.</li>
</ul>

<h3>Demo Channels</h3>
<ul>
  <li class="fix">Added <code>app/lib/demoChannel.ts</code> with pre-populated channel data used by the guide demo. Lets new users experience a working player with history and a profile without needing a Spotify login.</li>
</ul>

<h3>YouTube playback integration</h3>
<ul>
  <li class="fix">Integrated <code>YoutubePlayer.tsx</code> alongside the Spotify Web Playback SDK. When source is <code>youtube</code>, the player loads the IFrame API and plays via an embedded iframe. Crossfade (<code>fadeOut</code> on the <code>YoutubePlayerHandle</code> ref) works across source switches.</li>
  <li class="fix">Added <code>/api/youtube/ping</code> route for health-check and quota-remaining display.</li>
</ul>

<h2>2026-04-04</h2>

<h3>Music map beside Up next only</h3>
<ul>
  <li class="fix">The map had been in a second column next to the entire session sidebar. Moved it so it sits only to the right of the <strong>Up next</strong> block (the three queued tracks).</li>
  <li class="fix"><code>SessionPanel</code> accepts optional <code>musicMap</code> (React node). <code>PlayerClient</code> passes a compact <code>MusicMap</code> there and uses a single session column again.</li>
</ul>

<h3>"Now playing" on the map</h3>
<ul>
  <li class="fix"><code>MusicMap</code>: props <code>currentPlaying</code> and <code>hasRatedCurrent</code>. Until the user rates, the current track is drawn as a larger amber marker with a white ring (distinct from green/red/gray history dots).</li>
  <li class="fix">After rating, that position uses the normal history styling only. If the same song is already in history (replay), the old history dot is hidden until rated so two markers don't stack.</li>
  <li class="fix">Tooltip for the live marker: "Now playing · rate to save." Full <code>/map</code> page unchanged (no deck props).</li>
</ul>

<h3>Embedded map chrome</h3>
<ul>
  <li class="fix">Removed the small dot legend under the embedded map on the main player. The standalone <code>/map</code> page still shows the full legend.</li>
</ul>

<h3>Documentation</h3>
<ul>
  <li class="fix"><code>docs/llm-dj-queue-and-suggestions.md</code> — How LLM batches feed the DJ suggestion buffer vs <strong>Up next</strong>, <code>profileOnly</code> vs resolve-only paths, queue targets, and guard rules (points at <code>PlayerClient.tsx</code> / <code>next-song/route.ts</code>).</li>
  <li class="fix"><code>docs/youtube-data-api-services-design.md</code> — YouTube Data API v3 usage for reviewers: <code>search.list</code> vs zero-quota video-id path, IFrame playback, key handling, quota justification.</li>
</ul>

<h3>Dev diary</h3>
<ul>
  <li class="fix">Added this <strong>2026-04-04</strong> block; moved the music-map notes here from the prior day so the log matches when the work landed.</li>
</ul>

<h2>2026-04-03</h2>

<h3>Problem: "Joseph Haydn 2021" — release year meaningless for classical music</h3>
<ul>
  <li class="problem">Spotify's <code>album.release_date</code> reflects when a recording was issued on Spotify, not when the music was written. A Haydn symphony shows "2021"; a Mozart concerto shows "2019". The year displayed to the user was useless for classical repertoire.</li>
</ul>

<h3 class="fix">Fix: Composition year via LLM</h3>
<ul>
  <li class="fix">Added <code>composed?: number</code> to the <code>SongSuggestion</code> interface in <code>app/lib/llm.ts</code>.</li>
  <li class="fix">Updated the LLM system prompt JSON example to include <code>"composed":1791</code> with the instruction: "omit for contemporary recordings where the release year is meaningful."</li>
  <li class="fix">Updated <code>parseLLMResponse</code> to extract and validate the <code>composed</code> field.</li>
  <li class="fix">Added <code>composed?: number</code> to <code>CardState</code> in <code>PlayerClient.tsx</code> and threaded it through <code>fetchCards</code>, <code>resolvePending</code>, and the player display.</li>
  <li class="fix">Display logic: <code>currentCard.composed ?? currentCard.track.releaseYear</code> — composition year takes priority; falls back to Spotify release year for contemporary tracks.</li>
  <li class="fix">Also threaded <code>composed</code> through <code>route.ts</code>: added to <code>FoundSong</code> type, <code>idToComposed</code> map for batch lookup path, and <code>searchSongsSequential</code> parameter type.</li>
</ul>

<h3 class="problem">Problem: Build error from stray line outside template literal</h3>
<ul>
  <li class="problem">The <code>composed</code> instruction was accidentally placed outside the closing backtick of the LLM <code>SYSTEM_PROMPT</code> template literal. Turbopack reported: <em>"Expected ';', '}' or &lt;eof&gt; … The 'composed' field is the year of composition…"</em></li>
  <li class="fix">Moved the sentence inside the template literal before the closing backtick.</li>
</ul>

<h3 class="problem">Problem: TypeScript error — <code>composed</code> not on <code>resolveSongs</code> parameter type</h3>
<ul>
  <li class="problem"><code>resolveSongs()</code> declared its <code>songs</code> parameter without <code>composed</code>, so <code>idToComposed.set(id, song.composed)</code> failed type-checking: <em>"Property 'composed' does not exist on type…"</em></li>
  <li class="fix">Added <code>composed?: number</code> to the inline type for both <code>resolveSongs</code> and <code>searchSongsSequential</code> parameter signatures.</li>
</ul>

<h3>Channels</h3>
<ul>
  <li class="fix">Added named channel system. Each channel independently stores: listen history, session history, AI taste profile, and all settings (Discovery, Genres, Region, Time period, Popularity, Tell the DJ).</li>
  <li class="fix">Channel tab bar between header and body. Click to switch; click active channel name to rename (Enter/Escape); × to delete (blocked if only one channel remains).</li>
  <li class="fix">Auto-naming: channel name derived from top-2 genre categories heard, falling back to genre keywords extracted from the profile text.</li>
  <li class="fix">Legacy migration: existing <code>earprint-history</code> data automatically imported as the first channel on first load.</li>
  <li class="fix">Persistence: two <code>localStorage</code> keys — <code>earprint-channels</code> (array) and <code>earprint-active-channel</code> (active channel ID).</li>
</ul>

<h3>Rating editor improvements</h3>
<ul>
  <li class="fix">Heard list rating slider: widened from 56px to 96px, shows percentage, colored accent (green ≥75%, red &lt;45%, neutral in between), height 14→16px.</li>
</ul>

<h3>Settings "queued" indicator</h3>
<ul>
  <li class="fix">Discovery, Genres, Region, Time period, and Tell the DJ labels show <code>· queued</code> in amber when they've been changed but not yet sent in an LLM call. Cleared when <code>fetchToBuffer</code> fires.</li>
</ul>

<h3>Other UX fixes</h3>
<ul>
  <li class="fix">Persistent ▶/⏸ indicator in top-right of album art (always visible, not just on hover).</li>
  <li class="fix">Release year displayed next to artist name (dimmed). Composition year takes priority over release year for classical/jazz.</li>
  <li class="fix">Album art pan animation slowed from 20s to 60s.</li>
  <li class="fix">Mobile portrait support: <code>min-w-[900px]</code> on root div + viewport pinch-to-zoom enabled.</li>
  <li class="fix">Spotify <code>authentication_error</code> now redirects to <code>/api/auth/login</code> instead of showing a dead screen.</li>
  <li class="fix"><code>getOAuthToken</code> redirects to login instead of calling callback with a stale token.</li>
  <li class="fix">"Try now" button in rate limit banner pings Spotify and clears React <code>backoffUntil</code> state immediately on success.</li>
  <li class="fix">Race condition: old song playing while new artwork was visible. Fixed by calling <code>player.pause()</code> before starting playback of new track.</li>
</ul>

<h3>Rate limiting hardening</h3>
<ul>
  <li class="fix">Persistent search cache: <code>.spotify-cache.json</code> survives server restarts. Previously cache was in-memory and lost on every restart.</li>
  <li class="fix">1s server-side throttle between any two real Spotify API calls (<code>throttledFetch</code>).</li>
  <li class="fix">1.5s delay between sequential text searches (was 400ms).</li>
  <li class="fix">15s minimum between <code>fetchToBuffer</code> calls (<code>FETCH_COOLDOWN_MS</code>).</li>
  <li class="fix">+5s jitter on client-side backoff timer after rate limit.</li>
  <li class="fix">Pre-flight threshold lowered: refill triggers at 15 buffered (was 60).</li>
  <li class="fix">Concurrent fetch guard: <code>resolvingRef</code> checked in <code>fetchToBuffer</code> to prevent overlapping calls.</li>
  <li class="fix">LLM errors (DeepSeek 502, Gemini 403) no longer set Spotify <code>backoffUntil</code>. Instead: hold <code>fetchingRef</code> for 30s and show "LLM may be unavailable. Will retry." banner — keeps Spotify available.</li>
  <li class="fix">Batch endpoint 403/401: falls back to text search instead of hard auth failure.</li>
  <li class="fix">Ping endpoint (<code>/api/spotify/ping</code>) calls <code>resetSpotifyState()</code> on success, clearing server-side rate limit timer.</li>
</ul>

<h3 class="problem">Problem: Vercel infinite reload (OAuth redirect loop)</h3>
<ul>
  <li class="problem"><code>getOAuthToken</code> treated any failed token fetch like session expiry: <code>!r.ok</code> or network <code>catch</code> → redirect to <code>/api/auth/login</code>. After OAuth, <code>/player</code> loaded again; transient failures (outage, 5xx, flaky network) repeated the redirect. Module-level <code>spotifyLoginRedirectScheduled</code> only blocks within one page load, so full navigations could loop forever.</li>
</ul>

<h3 class="fix">Fix: Token fetch and redirect loop breaker</h3>
<ul>
  <li class="fix"><code>PlayerClient.tsx</code> <code>getOAuthToken</code>: only redirect on HTTP <strong>401</strong>. Other statuses and fetch failures set a visible error and optionally pass the last known token from <code>accessTokenRef</code> to the SDK so playback can recover without another OAuth round trip.</li>
  <li class="fix">Session-based cap: up to <strong>5</strong> login redirects per <strong>10 minutes</strong> (<code>sessionStorage</code>); then show an error instead of redirecting. Counter cleared after a successful <code>200</code> token response.</li>
  <li class="fix"><code>authentication_error</code> uses the same redirect helper via a ref so cooldown applies consistently.</li>
</ul>

<h3 class="problem">Problem: Production build failed — invalid <code>logs</code> symlink</h3>
<ul>
  <li class="problem">Turbopack panicked: <em>Symlink <code>logs/llm-spotify-ids.jsonl</code> is invalid, it points out of the filesystem root</em>. Locally <code>logs</code> had been a symlink to Cursor's <code>terminals</code> folder (outside the repo).</li>
  <li class="fix">Removed the symlink; use a normal <code>logs/</code> directory inside the project for <code>llmSpotifyIdLog.ts</code> append output. <code>logs</code> remains gitignored.</li>
</ul>

<h3 class="problem">Problem: Wasted LLM calls while Spotify is offline</h3>
<ul>
  <li class="problem"><code>POST /api/next-song</code> with <code>profileOnly: true</code> (DJ buffer) bypassed the global Spotify gate so the LLM always ran even when <code>isSpotifyOffline()</code> was true — useless if Spotify IDs cannot be resolved.</li>
</ul>

<h3 class="fix">Fix: Gate profile-only LLM on offline state</h3>
<ul>
  <li class="fix"><code>app/api/next-song/route.ts</code>: <code>skipGlobalSpotifyGate</code> is now <code>hasResolveOnly || (llmOnlyNoSpotify &amp;&amp; !isSpotifyOffline())</code>. When the server has marked Spotify offline (5xx / network backoff / <code>SPOTIFY_OFFLINE</code>), profile-only requests return <strong>429</strong> with <code>retryAfterMs</code> before <code>getNextSongQuery</code> runs. Resolve-only requests still bypass the outer gate and handle offline inside <code>resolveSongs</code>.</li>
</ul>

<h2>2026-04-01</h2>

<h3>Problem: Spotify rate limiting — stats show nothing</h3>
<ul>
  <li class="problem">Hitting Spotify's 30-request/30s rate limit repeatedly. But the in-app call tracker showed zero calls at the time of the 429.</li>
  <li class="problem">Root cause: the call tracker only measures calls through <code>/api/next-song</code>. All browser-side Spotify calls — SDK internal retries, polling, device reclaim — are invisible to it.</li>
  <li class="problem">Three sources identified:
    <ol>
      <li>SDK auth retry loop: on <code>authentication_error</code> the SDK kept retrying <code>_refreshToken → GET /v1/melody/v1/check_scope</code> in a tight loop.</li>
      <li>Polling: <code>getCurrentState()</code> every 1 second — 60 calls/minute direct to Spotify.</li>
      <li><code>visibilitychange</code> reclaim: fired <code>PUT /v1/me/player</code> on every tab switch with no throttle.</li>
    </ol>
  </li>
</ul>

<h3 class="fix">Fix: Stop SDK retry loop</h3>
<ul>
  <li class="fix">In <code>authentication_error</code> listener: call <code>player.disconnect()</code> before setting error state. This stops the SDK from spinning on failed token refresh.</li>
</ul>

<h3 class="fix">Fix: Replace Spotify polling with local animation</h3>
<ul>
  <li class="fix">Removed <code>getCurrentState()</code> polling entirely — was the largest source of invisible Spotify calls.</li>
  <li class="fix">Replaced with a 250ms local <code>setInterval</code> that increments <code>sliderRef</code> by 250ms when not paused and not seeking. Zero Spotify API calls.</li>
  <li class="fix">Auto-advance (fire at 98% of duration) moved into the local timer. Progress bar is smooth; <code>player_state_changed</code> events resync position on real state changes.</li>
  <li class="fix"><code>visibilitychange</code> handler throttled to at most one reclaim every 10 seconds.</li>
</ul>

<h3 class="fix">Fix: Crossfade between tracks</h3>
<ul>
  <li class="fix">Added <code>fadeVolume(player, from, to)</code>: 20 steps over 700ms using <code>player.setVolume()</code> (SDK-local call, not a Spotify Web API call — no rate limit concern).</li>
  <li class="fix"><code>advanceWithFade()</code>: fades out current track, sets <code>pendingFadeInRef</code>, calls <code>advance()</code>.</li>
  <li class="fix">Play effect: when <code>pendingFadeInRef</code> is set, starts new track at volume 0 then fades in.</li>
</ul>

<h3 class="fix">Fix: Rating hammering Spotify</h3>
<ul>
  <li class="problem">Every rating triggered a full LLM + Spotify lookup cycle, hammering the rate limit on rapid slider adjustments.</li>
  <li class="fix">Split into two phases:
    <ol>
      <li><strong>On rating</strong>: <code>fetchProfileOnly()</code> — calls <code>/api/next-song</code> with <code>profileOnly: true</code>. LLM runs, Spotify lookup skipped. Returns raw song suggestions + updated profile. Suggestions shown in "DJ is thinking…" panel below the player.</li>
      <li><strong>When songs actually needed</strong>: <code>resolvePending()</code> — calls <code>/api/next-song</code> with <code>songsToResolve: [...]</code>. Skips LLM entirely, just resolves the suggestions to Spotify tracks. Triggered lazily by the fill effect when buffer is empty.</li>
    </ol>
  </li>
</ul>

<h3 class="fix">Fix: Profile text quality</h3>
<ul>
  <li class="problem">The "What I know about you" profile was a structured coordinate log (<code>LIKED: (42,28) warm soul | DISLIKED: ...</code>) — more like a debug dump than a human description.</li>
  <li class="fix">Updated the LLM system prompt: <code>profile</code> field is now 2-3 natural sentences describing the listener's taste in terms of genres, eras, moods, instruments, and energy. Under 60 words. "Write like a DJ's notes on their audience."</li>
</ul>

<h2>2026-03-30</h2>

<h3>Problem: 401 Unauthorized spam on Vercel</h3>
<ul>
  <li class="problem">On Vercel, <code>POST /api/next-song</code> immediately returned 401 (Unauthorized).</li>
  <li class="problem">The client had no backoff for this error — the auto-fill effect loop retried immediately and endlessly (hundreds of requests per session).</li>
  <li class="problem">User saw "Could not load songs. Try again." with the browser network tab flooding with 401s.</li>
  <li class="problem">Root cause #1: Infinite retry loop — any non-rate-limited error from <code>fetchToBuffer</code> set <code>loadingQueue=false</code> in <code>.finally()</code>, which re-triggered the auto-fill <code>useEffect</code>, which called <code>fetchToBuffer()</code> again. No backoff for generic errors.</li>
</ul>

<h3 class="fix">Fix: Infinite retry loop</h3>
<ul>
  <li class="fix">Added <code>class AuthError extends Error</code> for 401 responses specifically.</li>
  <li class="fix">In <code>fetchCards</code>: throw <code>AuthError</code> when <code>res.status === 401</code>.</li>
  <li class="fix">In <code>fetchToBuffer</code> catch: on <code>AuthError</code>, redirect to <code>/</code> (re-auth). On generic errors, apply the same 30-second backoff used for rate limiting.</li>
</ul>

<h3 class="problem">Problem: Refresh token cookie missing on Vercel</h3>
<ul>
  <li class="problem">The 401 from <code>/api/next-song</code> was caused by missing cookies: access token and/or refresh token not found server-side.</li>
  <li class="problem">Vercel log: <em>"refreshSpotifyAccessToken: no refresh token cookie found"</em>.</li>
  <li class="problem">The user <em>was</em> on <code>/player</code> (SSR reads the access token cookie fine), but the API route couldn't find it.</li>
  <li class="problem">Root cause #2: The OAuth callback (<code>app/callback/route.ts</code>) used <code>cookies().set()</code> from <code>next/headers</code> followed by <code>redirect()</code> from <code>next/navigation</code>. In Next.js 16, <code>redirect()</code> throws a special error — cookies set before the throw may not be flushed into the response headers. On Vercel this meant only the first cookie (access token) was reliably set; the expiry and refresh token cookies were dropped.</li>
</ul>

<h3 class="fix">Attempts to fix cookie setting</h3>
<ul>
  <li>Tried <code>NextResponse.redirect()</code> with <code>response.cookies.set()</code> — broke local login entirely.</li>
  <li>Reverted; added logging to confirm Spotify returns a refresh token (it does).</li>
  <li>Tried plain <code>new Response(null, { status: 302, headers })</code> with explicit <code>Set-Cookie</code> headers — worked locally, still failed on Vercel.</li>
  <li class="pending">Current attempt: return a <strong>200 HTML response</strong> with <code>Set-Cookie</code> headers and <code>window.location.replace('/player')</code>. Avoids redirect entirely — Vercel's edge network may strip <code>Set-Cookie</code> from 3xx responses but should leave them on 200 responses.</li>
</ul>

<h3>Why it works locally but not on Vercel</h3>
<ul>
  <li>Locally (<code>http://localhost:3000</code>): <code>NODE_ENV=development</code>, cookies have no <code>Secure</code> flag, responses flow directly from Next.js dev server to browser with no proxy.</li>
  <li>On Vercel: <code>NODE_ENV=production</code>, cookies have <code>Secure; SameSite=Lax</code>. All traffic goes through Vercel's edge network proxy. The proxy may strip <code>Set-Cookie</code> headers from 302 redirect responses (either for security, caching, or CDN normalisation reasons). The 200 HTML approach bypasses this.</li>
</ul>

<h3>Status</h3>
<ul>
  <li class="fix">Infinite retry loop: fixed (30-second backoff on all errors; immediate redirect to login on 401).</li>
  <li class="pending">Cookie persistence on Vercel: in progress — testing 200 HTML response approach.</li>
</ul>
`
