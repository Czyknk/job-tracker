/**
 * The version Settings shows, from the one the app was built with (VITE_APP_VERSION): a release tag in full
 * ("v0.1.0-rc.1"), a commit shortened as git does (the Pages demo and builds from source pass the commit);
 * undefined for a development build.
 */
export function displayVersion(built: string | undefined): string | undefined {
  if (!built) return undefined
  return /^v\d/.test(built) ? built : built.slice(0, 7)
}
