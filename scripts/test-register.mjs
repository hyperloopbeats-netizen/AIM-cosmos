// Lets `node --test` load the game's .ts modules, which import each other without file extensions.
import { register } from 'node:module';
register('./test-resolve.mjs', import.meta.url);
