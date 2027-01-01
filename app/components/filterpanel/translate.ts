/** Puts a text in another language, with `{name}` replaced by its value. */
export type Translate = (text: string, values?: Record<string, string | number>) => string

/** Without one: the English text. */
export const inEnglish: Translate = (text, values = {}) => text.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all))
