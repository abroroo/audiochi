/**
 * Night tags (06 TagRecord). The defaults are written once, the first time tags are listed;
 * after that the list is the person's own (archived tags stay for old nights).
 */
import { STORES } from "../schema";
import { retryOnce } from "./retry";
import { keepValid } from "../validate";
import { DEFAULT_TAGS } from "../defaultTags";

const T = STORES.TAGS;
const SEEDED = "tags.seeded";

/** @param {{ recordStore: any, settings: any, log?: any }} deps */
export function createTagsRepo({ recordStore, settings, log }) {
  async function seed() {
    if (await settings.get(SEEDED)) return;
    await recordStore.putMany(
      T,
      DEFAULT_TAGS.map((t) => ({ ...t, archived: false })),
    );
    await settings.set(SEEDED, true);
  }
  return {
    /** Every tag, defaults seeded on first call. @returns {Promise<object[]>} */
    async list() {
      await seed();
      return keepValid(T, await recordStore.query(T), log);
    },
    put: (tag) => retryOnce(() => recordStore.put(T, { archived: false, kind: "factor", ...tag })),
    archive: (id, archived = true) => retryOnce(() => recordStore.patch(T, id, { archived })),
  };
}
