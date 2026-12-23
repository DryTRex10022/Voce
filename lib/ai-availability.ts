// Re-enable only after the owner asks. This is shared by the UI and server.
// Existing model, consent, budget and task restrictions still apply when enabled.
export const aiEnabled: boolean = false
export const aiDisabledMessage = 'AI features are turned off in VOCE.'

// Direct lookup and inspection of Wikisource are not model-backed.
export function studyActionAvailable(action: string) {
  return aiEnabled || action === 'search' || action === 'source'
}
