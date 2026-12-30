/** Apart from limits.ts, which only works in the browser. */
export const VIEW_STEPS = ['under 100 thousand', '100 thousand to 1 million', '1 to 10 million', '10 to 100 million', 'over 100 million']
/** The same steps by character, for the strip in the player. */
export const VIEW_NAMES = ['Rarely heard', 'Lesser known', 'Well known', 'Big hits', 'Huge hits']
/** By likes per view, against other songs of the same kind. */
export const LOVED_STEPS = ['Fewer likes', 'Liked', 'Loved', 'Adored']
/** Whether anything moves in the video, or it shows one picture, usually the album cover. */
export const MOVES = { yes: 'Moving video', no: 'Still picture' }
export const PICTURES = { hd: 'HD', other: 'Not HD' }
export const VIDEO_KINDS = { label: 'From the record label', live: 'Live performance', other: 'From someone else' }
