// Where the shared galaxy lives: a JSON file on one server, or Firestore for hosting that runs
// several copies or wipes the disk on restart (roadmap item 23).
import type { HubState } from './galaxyHub.ts';

export type HubChange<R extends { state: HubState }> = (state: HubState) => R | { error: string };

export interface HubBackend {
  /** The latest state this server knows. Read-only: change it through `update`. */
  readonly state: HubState;
  /** Resolves once the stored galaxy has been read. */
  readonly ready: Promise<void>;
  /** Runs a change against the latest state and stores it. */
  update<R extends { state: HubState }>(change: HubChange<R>): Promise<R | { error: string }>;
}
