// Keep the initial session fail-closed if startup rejects unexpectedly.
export function createBootFailureHandler(state, renderSession, reportError = console.error) {
  return (error) => {
    reportError("Application initialization failed:", error);
    Object.assign(state, {
      authenticated: false,
      username: null,
      roles: [],
      authReady: false
    });
    try {
      renderSession();
    } catch (renderError) {
      // A failure in the DOM renderer must not cause another unhandled rejection.
      reportError("Session rendering failed:", renderError);
    }
  };
}
