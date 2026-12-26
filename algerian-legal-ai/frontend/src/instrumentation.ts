/** Loads the laws as soon as the server starts, so the first visitor does not wait. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ensureCorpus } = await import("@/lib/corpus");
  ensureCorpus().catch((error: unknown) => {
    console.error("The laws are not loaded yet. The next request will try again.", error);
  });
}
