#!/usr/bin/env node
/**
 * Generate pre-curated music sets for Soundings.
 *
 * Usage:
 *   node scripts/generate-sets.mjs                # generate all 20 categories
 *   node scripts/generate-sets.mjs --category 3   # generate only category index 3
 *   node scripts/generate-sets.mjs --list          # list the 20 categories
 *
 * Outputs JSON files to data/sets/<slug>.json
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SETS_DIR = resolve(ROOT, 'data/sets')
const ENV_PATH = resolve(ROOT, '.env.local')

// ── Load API key from .env.local ──────────────────────────────────────────────
function loadApiKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY
  try {
    const env = readFileSync(ENV_PATH, 'utf8')
    const match = env.match(/^ANTHROPIC_API_KEY=(.+)$/m)
    if (match) return match[1].trim()
  } catch {}
  throw new Error('ANTHROPIC_API_KEY not found in environment or .env.local')
}

// ── Categories ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { slug: 'cool-jazz',         name: 'Cool Jazz',              era: '1949–1965', desc: 'West Coast cool, modal jazz, laid-back swing' },
  { slug: 'bebop',             name: 'Bebop',                  era: '1945–1960', desc: 'Fast tempos, complex harmony, virtuoso improvisation' },
  { slug: 'soul-rnb',          name: 'Soul & R&B',             era: '1960–1980', desc: 'Motown, Stax, Philly soul, deep grooves' },
  { slug: 'bossa-nova',        name: 'Bossa Nova',             era: '1958–1970', desc: 'Brazilian jazz fusion, gentle samba rhythms' },
  { slug: 'classic-rock',      name: 'Classic Rock',           era: '1965–1980', desc: 'Guitar-driven album rock, anthems and deep cuts' },
  { slug: 'baroque',           name: 'Baroque',                era: '1600–1750', desc: 'Bach, Vivaldi, Handel — counterpoint and ornamentation' },
  { slug: 'chamber-music',     name: 'Chamber Music',          era: '1750–1920', desc: 'String quartets, piano trios, intimate classical' },
  { slug: 'deep-house',        name: 'Deep House',             era: '1990–present', desc: 'Warm pads, four-on-the-floor, soulful electronic' },
  { slug: 'hip-hop-golden',    name: 'Golden Age Hip-Hop',     era: '1986–1996', desc: 'Boom bap, golden era lyricism, East Coast and beyond' },
  { slug: 'motown',            name: 'Motown',                 era: '1959–1972', desc: 'The Hitsville sound — pop-soul crossover perfection' },
  { slug: 'indie-folk',        name: 'Indie Folk',             era: '2000–present', desc: 'Acoustic warmth, literate songwriting, intimate production' },
  { slug: 'synthwave',         name: 'Synthwave',              era: '2005–present', desc: 'Retro-futuristic synths, 80s nostalgia, neon drives' },
  { slug: 'blues',             name: 'Blues',                  era: '1930–1975', desc: 'Delta, Chicago, electric — the root of everything' },
  { slug: 'reggae',            name: 'Reggae',                 era: '1968–1985', desc: 'Roots reggae, rocksteady, dub vibrations' },
  { slug: 'film-scores',       name: 'Film Scores',            era: '1960–present', desc: 'Orchestral cinema — sweeping themes and atmosphere' },
  { slug: 'ambient',           name: 'Ambient & Electronic',   era: '1978–present', desc: 'Textural soundscapes, downtempo, IDM' },
  { slug: 'funk',              name: 'Funk',                   era: '1967–1983', desc: 'Tight grooves, horn sections, bass-heavy pocket' },
  { slug: 'classic-country',   name: 'Classic Country',        era: '1950–1980', desc: 'Honky-tonk, outlaw country, Nashville sound' },
  { slug: 'afrobeat',          name: 'Afrobeat',               era: '1968–present', desc: 'West African grooves, polyrhythm, Fela and beyond' },
  { slug: 'romantic-piano',    name: 'Romantic Piano',         era: '1810–1910', desc: 'Chopin, Liszt, Rachmaninoff — virtuoso keyboard poetry' },
]

// ── Claude API ────────────────────────────────────────────────────────────────
async function callClaude(apiKey, prompt) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Claude API ${res.status}: ${body}`)
  }
  const data = await res.json()
  return data.content[0].text
}

function buildPrompt(category) {
  return `You are a music curator building DJ sets for a music discovery app. Create 10 themed sets for the category "${category.name}" (${category.era} — ${category.desc}).

CRITICAL RULES:
- Each set has exactly 10 songs
- Order songs for DJ-style flow: smooth transitions in tempo, energy, mood, and key
- Build each set with an arc — opening, build, peak, cool-down, closer
- Choose songs that are WELL-KNOWN and likely to be on YouTube as official uploads or Topic channel videos
- Prefer songs from major labels, famous albums, and recognized artists
- NO obscure deep cuts that might not be on YouTube
- NO live versions, remixes, or alternate takes — originals only
- Each set should have a creative, evocative title (3-5 words)
- Sets should cover different moods/sub-styles within the category

For each SET include:
- title: creative evocative title (3-5 words)
- description: one sentence on the set's mood/theme
- flow: 2-3 sentences describing the arc of the set as a DJ would — how the energy builds, shifts, and resolves. Written for the listener.

For each SONG include:
- title: exact official song title
- artist: primary artist name
- album: album name
- year: release year
- note: 1-2 sentences for the LISTENER — what makes this track special, how it connects to what came before or sets up what's next. Write like a knowledgeable friend, not a textbook. Example: "The bass line locks in where the last track left off, but now the horns open up into something huge."

Respond with ONLY valid JSON, no markdown fences. Use this exact structure:
{
  "category": "${category.name}",
  "slug": "${category.slug}",
  "sets": [
    {
      "title": "Set Title Here",
      "description": "One sentence describing the set's mood/theme",
      "flow": "The arc of this set...",
      "songs": [
        {
          "title": "Song Title",
          "artist": "Artist Name",
          "album": "Album Name",
          "year": 1960,
          "note": "Opens with a gentle invitation..."
        }
      ]
    }
  ]
}`
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function generateCategory(apiKey, category, index) {
  const outPath = resolve(SETS_DIR, `${category.slug}.json`)
  if (existsSync(outPath)) {
    console.log(`  [${index + 1}/20] ${category.name} — already exists, skipping`)
    return
  }

  console.log(`  [${index + 1}/20] ${category.name} — generating...`)
  const prompt = buildPrompt(category)
  const raw = await callClaude(apiKey, prompt)

  let parsed
  try {
    // Strip markdown fences if present
    const cleaned = raw.replace(/^```json?\s*\n?/m, '').replace(/\n?```\s*$/m, '')
    parsed = JSON.parse(cleaned)
  } catch (e) {
    console.error(`  ERROR parsing JSON for ${category.name}:`, e.message)
    // Save raw for debugging
    writeFileSync(outPath + '.raw.txt', raw, 'utf8')
    return
  }

  // Validate structure
  if (!parsed.sets || parsed.sets.length !== 10) {
    console.warn(`  WARNING: ${category.name} has ${parsed.sets?.length ?? 0} sets (expected 10)`)
  }
  for (const set of parsed.sets ?? []) {
    if (!set.songs || set.songs.length !== 10) {
      console.warn(`  WARNING: set "${set.title}" has ${set.songs?.length ?? 0} songs (expected 10)`)
    }
  }

  writeFileSync(outPath, JSON.stringify(parsed, null, 2), 'utf8')
  const songCount = (parsed.sets ?? []).reduce((n, s) => n + (s.songs?.length ?? 0), 0)
  console.log(`  [${index + 1}/20] ${category.name} — ${parsed.sets?.length ?? 0} sets, ${songCount} songs`)
}

async function main() {
  const args = process.argv.slice(2)

  if (args.includes('--list')) {
    console.log('Categories:')
    CATEGORIES.forEach((c, i) => console.log(`  ${i}: ${c.name} (${c.era}) — ${c.desc}`))
    return
  }

  const apiKey = loadApiKey()
  mkdirSync(SETS_DIR, { recursive: true })

  const catIndex = args.indexOf('--category')
  if (catIndex !== -1) {
    const idx = parseInt(args[catIndex + 1], 10)
    if (isNaN(idx) || idx < 0 || idx >= CATEGORIES.length) {
      console.error(`Invalid category index. Use --list to see options (0-${CATEGORIES.length - 1})`)
      process.exit(1)
    }
    await generateCategory(apiKey, CATEGORIES[idx], idx)
    return
  }

  console.log(`Generating ${CATEGORIES.length} categories...\n`)
  for (let i = 0; i < CATEGORIES.length; i++) {
    await generateCategory(apiKey, CATEGORIES[i], i)
    // Small delay between API calls
    if (i < CATEGORIES.length - 1) await new Promise(r => setTimeout(r, 1000))
  }

  console.log('\nDone! Files in data/sets/')
}

main().catch(e => { console.error(e); process.exit(1) })
