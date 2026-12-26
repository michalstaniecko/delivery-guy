/**
 * Writes all sounds of the game from their recipes.
 *
 *   npx tsx tools/sounds/generate.ts [folder]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeSound, SOUND_IDS } from './recipes';
import { toWav } from './synth';

const [folder = 'public/assets/sounds'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
for (const id of SOUND_IDS) writeFileSync(join(folder, `${id}.wav`), toWav(makeSound(id)));
console.log(`${SOUND_IDS.length} sounds in ${folder}`);
