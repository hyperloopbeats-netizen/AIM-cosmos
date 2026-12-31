// Keeps the shared galaxy in memory and writes it to a JSON file a moment after each change.
// One server process owns the file. Hosting that runs several copies, or wipes the disk on
// restart, uses the Firestore store in hubFirestore.ts instead (roadmap item 23).
import fs from 'node:fs';
import path from 'node:path';
import { createHubState, loadHubState, type HubState } from './galaxyHub.ts';
import type { HubBackend, HubChange } from './hubBackend.ts';

export class HubStore implements HubBackend {
  readonly ready = Promise.resolve();
  state: HubState;
  private file: string;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(file: string) {
    this.file = file;
    let state = createHubState();
    try {
      if (fs.existsSync(file)) state = loadHubState(JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch (err) {
      console.error('Shared galaxy file could not be read, starting empty:', err);
    }
    this.state = state;
  }

  async update<R extends { state: HubState }>(change: HubChange<R>): Promise<R | { error: string }> {
    const r = change(this.state);
    if (!('error' in r)) this.set(r.state);
    return r;
  }

  /** Applies a change and schedules a save. */
  set(next: HubState) {
    if (next === this.state) return;
    this.state = next;
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 2000);
  }

  flush() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('Shared galaxy file could not be saved:', err);
    }
  }
}
