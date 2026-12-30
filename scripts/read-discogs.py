#!/usr/bin/env python3
"""
Finds our songs in Discogs' monthly file of all releases (CC0, https://data.discogs.com) and writes down every credit
on them, one line per song and release. build-collab.mjs decides which of these to use.

Usage: python3 scripts/read-discogs.py releases.xml.gz matches.jsonl.gz
"""

import gzip, json, os, re, subprocess, sys, time, unicodedata
from multiprocessing import Pool
from lxml import etree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def plain(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))
    return ' '.join(re.sub(r"[\W_]+", ' ', re.sub(r"['’]", '', s)).split())


def bare(title):
    return plain(re.sub(r'[(\[].*?[)\]]', '', title)) or plain(title)


def name(s):
    """"Prince (2)" and "Beatles, The" as people write them."""
    return re.sub(r'^(.*), The$', r'The \1', re.sub(r' \(\d+\)$', '', s))


songs = {}


def load():
    links = json.load(open(os.path.join(ROOT, 'app/collab/links.json')))
    keys = [re.sub('^the ', '', plain(a)) for a in links['artists']]
    for i, song in enumerate(links['songs']):
        for j, v in enumerate(song['versions']):
            songs.setdefault(bare(song['title']), []).append((i, j, [keys[a] for a in v['by']]))


def people(node):
    if node is None:
        return []
    return [(a.findtext('id'), name(a.findtext('name') or ''), a.findtext('anv') or '', a.findtext('role') or '', a.findtext('tracks') or '')
            for a in node.findall('artist')]


def covers(spec, position, order):
    """Whether "A1, B2 to B4" includes a track."""
    for part in spec.split(','):
        ends = [e.strip() for e in re.split(r'\s+to\s+', part.strip())]
        if ends[0] == position:
            return True
        if len(ends) == 2 and all(e in order for e in ends) and position in order and order[ends[0]] <= order[position] <= order[ends[1]]:
            return True
    return False


def read(chunk):
    out = []
    n = 0
    for raw in chunk.split(b'</release>\n'):
        start = raw.find(b'<release id=')
        if start < 0:
            continue
        n += 1
        # Without anyone credited there is nothing to learn.
        if b'<extraartists><artist>' not in raw:
            continue
        try:
            r = etree.fromstring(raw[start:] + b'</release>', etree.XMLParser(recover=True, huge_tree=True))
        except etree.XMLSyntaxError:
            continue
        tracks = [t for t in r.iter('track') if t.findtext('title')]
        found = [(t, songs[k]) for t in tracks if (k := bare(t.findtext('title'))) in songs]
        if not found:
            continue
        main = people(r.find('artists'))
        various = any(m[1] == 'Various' for m in main)
        extra = people(r.find('extraartists'))
        order = {t.findtext('position'): i for i, t in reversed(list(enumerate(tracks))) if t.findtext('position')}
        for t, ours in found:
            who = people(t.find('artists')) or main
            full = f" {plain(' '.join(m[1] + ' | ' + m[2] for m in who))} "
            hits = [(i, j) for i, j, by in ours if by and f' {by[0]} ' in full]
            if not hits:
                continue
            pos = t.findtext('position') or ''
            credits = [[c[0], c[1], c[3], 0] for c in people(t.find('extraartists'))]
            # Credits for the whole release (marked 1) say nothing about one song on a collection of many artists.
            credits += [[c[0], c[1], c[3], 0 if c[4] else 1] for c in extra if (covers(c[4], pos, order) if c[4] else not various)]
            formats = [d.text for d in r.iter('description') if d.text and len(d.text) < 30 and d.getparent().tag == 'descriptions']
            for i, j in hits:
                out.append(json.dumps({
                    'song': i, 'version': j, 'release': int(r.get('id')), 'album': r.findtext('title'), 'year': (r.findtext('released') or '')[:4],
                    'title': t.findtext('title'), 'by': [[w[0], w[1]] for w in who], 'formats': formats, 'various': various,
                    'time': t.findtext('duration') or '', 'credits': credits,
                }, ensure_ascii=False))
    return n, out


def chunks(path):
    p = subprocess.Popen(['gzcat', path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=1 << 20)
    rest = b''
    while block := p.stdout.read(8 << 20):
        rest += block
        cut = rest.rfind(b'</release>\n')
        if cut >= 0:
            yield rest[:cut + 11]
            rest = rest[cut + 11:]


if __name__ == '__main__':
    began = time.time()
    total = matches = done = 0
    # Reading and unpacking need a processor of their own, and so does whatever else is going on.
    with Pool(max(1, os.cpu_count() - 4), load) as pool, gzip.open(sys.argv[2], 'wt') as out:
        for n, lines in pool.imap_unordered(read, chunks(sys.argv[1])):
            total += n
            matches += len(lines)
            done += 1
            for line in lines:
                out.write(line + '\n')
            if done % 250 == 0:
                print(f'{total} releases, {matches} matches, {time.time() - began:.0f} s', flush=True)
    print(f'done: {total} releases, {matches} matches, {time.time() - began:.0f} s')
