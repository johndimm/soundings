import type { GraphLink, GraphNode } from '@johndimm/constellations/types'

export type Found = { id: string; title: string; detail: string }
export type Piece = { nodes: GraphNode[]; links: GraphLink[]; /** Connections left out for now. */ more: number }

/**
 * Where the connections come from. The page and its drawing know nothing else about them, so a source can answer
 * from our own collection (ourSource.ts) or, one day, by asking a language model.
 * Artists connect only to songs, and songs only to artists.
 */
export type GraphSource = {
  /** People and songs whose name fits what was typed, best first. */
  search: (text: string) => Found[]
  node: (id: string) => GraphNode | null
  /**
   * One step out: the songs of an artist, or the people on a song. `known` are the ones already shown.
   * For an artist `limit` counts songs, for a song its people.
   */
  expand: (id: string, known: Set<string>, limit: number) => Promise<Piece>
}
