import { MATCH_MODES, type MatchMode } from '../../core/match/matchModes';

export const MODE_LABELS: Record<MatchMode, { name: string; rules: string }> = {
  coop: {
    name: 'Wspólna zmiana',
    rules:
      'Zlecenia spływają na bieżąco, a wy zbieracie punkty razem. Wybierz zlecenie u góry ekranu, a inni zobaczą, że tam jedziesz.',
  },
  race: {
    name: 'Wyścig kurierów',
    rules: 'Te same zlecenia dla wszystkich. Punkty dostaje ten, kto dowiezie paczkę pierwszy.',
  },
};

export const MODE_OPTIONS = MATCH_MODES.map((value) => ({ value, label: MODE_LABELS[value].name }));
