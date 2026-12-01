/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The commit the app was built from (set by the Docker build and the Pages workflow); missing in development. */
  readonly VITE_APP_VERSION?: string
  /** The date of that commit, YYYY-MM-DD. */
  readonly VITE_APP_DATE?: string
}
