import type { MatchCounts, MatchEntry } from '../matchLog';
import type { MatchMode } from '../../core/match/matchModes';
import { html, Html } from './html';
import { CODE_MINUTES } from './loginCodes';
import { STYLES } from './styles';

export const PATHS = {
  matches: '/admin',
  login: '/admin/login',
  code: '/admin/code',
  logout: '/admin/logout',
  admins: '/admin/admins',
  removeAdmin: '/admin/admins/remove',
} as const;

const REFRESH_SECONDS = 10;
const TIME_ZONE = 'Europe/Warsaw';
const MODE_NAMES: Record<MatchMode, string> = { coop: 'Wspólna zmiana', race: 'Wyścig kurierów' };

export interface MatchesView {
  counts: MatchCounts;
  live: readonly MatchEntry[];
  past: readonly MatchEntry[];
  /** Where the older matches begin, if there are any. */
  olderThan: number | undefined;
  isFirstPage: boolean;
  nameOfMap: (id: string) => string;
}

export function loginPage(problem = ''): string {
  return page(
    'Panel administratora',
    html`<main class="narrow">
      <h1>Panel administratora</h1>
      ${problemNote(problem)}
      <form class="stack" method="post" action="${PATHS.login}">
        <label>
          E-mail
          <input type="email" name="email" autocomplete="email" required autofocus />
        </label>
        <button>Wyślij kod</button>
      </form>
    </main>`,
  );
}

export function codePage(problem = ''): string {
  return page(
    'Kod logowania',
    html`<main class="narrow">
      <h1>Wpisz kod z e-maila</h1>
      ${problemNote(problem)}
      <p>
        Jeśli podany adres należy do administratora, wysłaliśmy na niego kod ważny ${CODE_MINUTES}
        minut.
      </p>
      <form class="stack" method="post" action="${PATHS.code}">
        <label>
          Kod
          <input name="code" inputmode="numeric" autocomplete="one-time-code" required autofocus />
        </label>
        <button>Zaloguj się</button>
      </form>
      <p><a href="${PATHS.login}">Wyślij nowy kod</a></p>
    </main>`,
  );
}

export function matchesPage(view: MatchesView): string {
  const { counts, live, past, olderThan, isFirstPage, nameOfMap } = view;
  const overview = html`<h1>Mecze online</h1>
    <dl>
      ${tile('Trwają teraz', live.length)} ${tile('Ostatnie 24 godziny', counts.lastDay)}
      ${tile('Ostatnie 7 dni', counts.lastWeek)} ${tile('Łącznie', counts.total)}
    </dl>
    <h2>Trwające</h2>
    ${live.length > 0 ? matchTable(live, nameOfMap) : html`<p>Nikt teraz nie gra.</p>`}`;
  const older =
    olderThan === undefined
      ? html``
      : html`<p><a href="${PATHS.matches}?before=${olderThan}">Starsze mecze</a></p>`;
  return page(
    'Mecze online',
    html`${menu(PATHS.matches)}
      <main>
        ${isFirstPage ? overview : html`<p><a href="${PATHS.matches}">Najnowsze mecze</a></p>`}
        <h2>Zakończone</h2>
        ${past.length > 0 ? matchTable(past, nameOfMap) : html`<p>Nie ma jeszcze żadnych.</p>`}
        ${older}
      </main>`,
    isFirstPage ? html`<meta http-equiv="refresh" content="${REFRESH_SECONDS}" />` : html``,
  );
}

export function adminsPage(emails: readonly string[], ownEmail: string, problem = ''): string {
  const canRemove = emails.length > 1;
  return page(
    'Administratorzy',
    html`${menu(PATHS.admins)}
      <main>
        <h1>Administratorzy</h1>
        ${problemNote(problem)}
        <ul>
          ${emails.map(
            (email) =>
              html`<li>
                <span>${email}${email === ownEmail ? ' (Ty)' : ''}</span>
                ${canRemove ? removeForm(email) : html``}
              </li>`,
          )}
        </ul>
        <h2>Dodaj administratora</h2>
        <form class="row" method="post" action="${PATHS.admins}">
          <label>
            E-mail
            <input type="email" name="email" autocomplete="off" required />
          </label>
          <button>Dodaj</button>
        </form>
      </main>`,
  );
}

function removeForm(email: string): Html {
  return html`<form method="post" action="${PATHS.removeAdmin}">
    <input type="hidden" name="email" value="${email}" />
    <button class="plain" aria-label="Usuń ${email}">Usuń</button>
  </form>`;
}

function page(title: string, body: Html, head = html``): string {
  return html`<!doctype html>
    <html lang="pl">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        ${head}
        <title>${title} – Delivery Guy</title>
        ${new Html(`<style>${STYLES}</style>`)}
      </head>
      <body>
        ${body}
      </body>
    </html>`.text;
}

function menu(current: string): Html {
  const link = (path: string, label: string) =>
    path === current
      ? html`<a href="${path}" aria-current="page">${label}</a>`
      : html`<a href="${path}">${label}</a>`;
  return html`<header>
    <strong>Delivery Guy</strong>
    ${link(PATHS.matches, 'Mecze')} ${link(PATHS.admins, 'Administratorzy')}
    <form method="post" action="${PATHS.logout}">
      <button class="plain">Wyloguj</button>
    </form>
  </header>`;
}

function problemNote(problem: string): Html {
  return problem ? html`<p class="problem" role="alert">${problem}</p>` : html``;
}

function tile(label: string, value: number): Html {
  return html`<div>
    <dt>${label}</dt>
    <dd>${value}</dd>
  </div>`;
}

function matchTable(matches: readonly MatchEntry[], nameOfMap: (id: string) => string): Html {
  const rows = matches.map(
    (match) =>
      html`<tr>
        <td>${formatTime(match.startedAt)}</td>
        <td>${nameOfMap(match.mapId)}</td>
        <td>${MODE_NAMES[match.mode]}</td>
        <td>${match.players}</td>
        <td>${describeCourse(match)}</td>
      </tr>`,
  );
  return html`<div class="table">
    <table>
      <thead>
        <tr>
          <th>Początek</th>
          <th>Mapa</th>
          <th>Tryb</th>
          <th>Gracze</th>
          <th>Przebieg</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>`;
}

function describeCourse({ startedAt, endedAt, outcome, endsBy }: MatchEntry): string {
  if (endedAt === null) return endsBy.getTime() > Date.now() ? 'Trwa' : 'Przerwany (serwer stanął)';
  const time = formatDuration(endedAt.getTime() - startedAt.getTime());
  return outcome === 'finished' ? `Do końca, ${time}` : `Gracze wyszli po ${time}`;
}

function formatTime(time: Date): string {
  return time.toLocaleString('pl-PL', {
    timeZone: TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function formatDuration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min`;
}
