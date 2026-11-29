/**
 * One-time requests other pages hand to the application details page through the router state. The details page
 * carries them out once and then clears the state, so a reload or going back does not repeat them.
 */
export interface DetailsNavigationState {
  /** Quick add: summarize the pasted description with AI. */
  generateSummary?: boolean
  /** Today, "Not applied yet": open the apply dialog. */
  openApply?: boolean
}
