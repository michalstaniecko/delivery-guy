import { expect, it } from 'vitest';
import { parseTuning } from '../core/tuning/tuning';
import { tuningReport } from './tuningLabels';

it('reports each changed value with its default and its name in the code', () => {
  const tuning = parseTuning({ game: { pace: 1.2 }, van: { parcelCapacity: 8 } });
  expect(tuningReport(tuning)).toBe(
    [
      'Cała gra: Tempo jazdy 1.2 × (było 1 ×) [game.pace]',
      'Dostawcze: Ładowność (od nowej zmiany) 8 szt. (było 6 szt.) [van.parcelCapacity]',
    ].join('\n'),
  );
});
