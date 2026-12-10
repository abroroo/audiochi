/**
 * One simulated app "process": real supervisor, repos, clip recorder and launch recovery on
 * the fake world. Several can run one after another on the same RecordStore (the disk), so a
 * night can be killed and relaunched. kill() is a dead process: nothing more reaches storage.
 */
import { createBus } from "../core/bus";
import { createIds } from "../core/ids";
import { createSupervisor } from "../session/supervisor";
import { createLaunchRecovery } from "../session/launchRecovery";
import { createClassifierClient } from "../worker/client";
import { createClipRecorder } from "../clips/clipRecorder";
import { createSimStore } from "./store";
import { createWorld } from "./world";
import { createFakePlatform } from "./platform";

/** A RecordStore view that stops doing anything once its process is dead. */
function killable(recordStore) {
  let dead = false;
  const never = new Promise(() => {});
  const view = Object.fromEntries(
    Object.entries(recordStore).map(([k, fn]) => [k, (...a) => (dead ? never : fn(...a))]),
  );
  return { view, kill: () => void (dead = true) };
}

/**
 * @param {{ clock: any, config: any, script: any, startAt: number, labels: string[],
 *   recordStore: any }} opts
 */
export function bootEngine({ clock, config, script, startAt, labels, recordStore }) {
  const bus = createBus();
  const disk = killable(recordStore);
  const { repos, clipStore } = createSimStore({ clock, config, bus, recordStore: disk.view });
  const ids = createIds({ clock });
  const states = [];
  bus.on("session/state", (s) => states.push(s));
  const warned = [];
  bus.on("session/warning", (w) => !w.cleared && warned.push(w.code));
  const world = createWorld({ clock, config, script, startAt, labels });
  const platform = createFakePlatform();
  const supervisor = createSupervisor({
    bus,
    clock,
    config,
    platform,
    store: repos,
    ids,
    makeClassifier: (cb) => createClassifierClient({ spawn: world.spawn, clock, config, ...cb }),
    makeCapture: world.makeCapture,
    makeClipRecorder: ({ sessionId, isDisabled }) =>
      createClipRecorder({ bus, config, ids, sessionId, clipStore, repos, isDisabled }),
  });
  const recovery = createLaunchRecovery({ repos, clock, config, ids });
  return {
    bus,
    repos,
    clipStore,
    recordStore,
    world,
    platform,
    supervisor,
    recovery,
    states,
    warned,
    /** The page dies: queued batches are lost, timers stop, storage sees nothing more. */
    async kill() {
      disk.kill();
      repos.batcher.drop();
      repos.dispose();
      await supervisor.dispose();
    },
  };
}
