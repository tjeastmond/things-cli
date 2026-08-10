/** Built-in show IDs supported by Things URL scheme. */
export const BUILTIN_SHOW_IDS = [
  'inbox',
  'today',
  'anytime',
  'upcoming',
  'someday',
  'logbook',
  'tomorrow',
  'deadlines',
  'repeating',
  'all-projects',
  'logged-projects',
] as const;

export type BuiltinShowId = (typeof BUILTIN_SHOW_IDS)[number];

export function isBuiltinShowId(id: string): id is BuiltinShowId {
  return (BUILTIN_SHOW_IDS as readonly string[]).includes(id);
}
