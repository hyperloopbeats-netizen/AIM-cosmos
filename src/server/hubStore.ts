// Keeps the shared galaxy in memory and writes it to a JSON file a moment after each change.
// One server process owns the file. Hosting that runs several copies, or wipes the disk on
// restart, needs a database store instead (roadmap item 23).
import fs from 'node:fs';
import path from 'node:path';
import { createHubState, loadHubState, type HubState } from './galaxyHub.ts';

export class HubStore {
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
