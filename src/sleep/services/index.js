/**
 * The engine's services for the screens (10, "Engine facade"): reports, trends, clip actions,
 * labels, tags, people, notes, preferences, eviction notice and data actions. Wired once by
 * src/sleep/index.js over the storage half; everything is injected, nothing reads globals.
 */
import { createReports } from "./reports";
import { createClipActions } from "./clips";
import { createPrefs } from "./prefs";
import { createEvictionCheck } from "./eviction";
import { createNightEdits } from "./nightEdits";
import { createDataActions } from "./dataActions";
import { createScoreboard } from "./scoreboard";
import { createShareClip } from "./shareClip";
import { createWrapped } from "./wrapped";
import { createTrends } from "./trends";
import { createTagActions } from "./tagActions";
import { createPeople } from "./people";

/**
 * @param {{ storage: any, config: any, clock: any, log?: any,
 *   platform: { marker: any, objectUrl: any, deliver: Function, card: any, shareFiles: Function },
 *   wav: { decodeWav: Function, peaks: Function } }} deps  wav: injected from clips/ by the facade
 */
export function createServices({ storage, config, clock, log, platform, wav }) {
  const { repos } = storage;
  const eviction = createEvictionCheck({ repos, marker: platform.marker, clock });
  const people = createPeople({ repos, clock });
  return {
    reports: createReports({ repos, config, log, people }),
    trends: createTrends({ repos, config }),
    clips: createClipActions({
      repos,
      clipStore: storage.clipStore,
      objectUrl: platform.objectUrl,
    }),
    night: createNightEdits({ repos, clock }),
    scoreboard: createScoreboard({ repos }),
    wrapped: createWrapped({
      clipStore: storage.clipStore,
      maker: platform.wrapped,
      clipAudio: platform.clipAudio,
      shareFiles: platform.shareFiles,
      log,
      ...wav,
    }),
    share: createShareClip({
      clipStore: storage.clipStore,
      maker: platform.card,
      shareFiles: platform.shareFiles,
      log,
      ...wav,
    }),
    tags: createTagActions({ repos, clock }),
    people,
    prefs: createPrefs({ repos, config }),
    eviction,
    data: createDataActions({ storage, clock, eviction, deliver: platform.deliver }),
  };
}
