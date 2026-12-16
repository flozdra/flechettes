// Ask the browser not to evict our data (IndexedDB) under storage pressure or
// after a long period without use. Best effort: the browser may refuse.
export default defineNuxtPlugin(() => {
  void navigator.storage?.persist?.();
});
