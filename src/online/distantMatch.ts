import { HANDS_OFF } from '../core/car/input';
import type { CarInput, CarState } from '../core/car/types';
import type { Level } from '../core/map/level';
import { createMatch, stepMatch, type Match, type NewPlayer } from '../core/match/match';
import { encodeInput } from '../core/netplay/inputCodec';
import { InputQueue, type InputFrame } from '../core/netplay/inputQueue';
import { NET_RULES, TICK_SECONDS } from '../core/netplay/netRules';
import { seededRandom } from '../core/traffic/random';
import { PlayerState, RoomState } from '../net/roomState';
import { publishMatch } from '../server/publishMatch';
import { OnlineCity, type CityFrame } from './OnlineCity';

const FRAMES_PER_TICK = 2;
const FRAME_SECONDS = TICK_SECONDS / FRAMES_PER_TICK;

export interface Line {
  /** On the way in one direction. */
  delaySeconds: number;
  /** At most this much more, at random. */
  jitterSeconds: number;
}

/** Delivers in order, as a WebSocket does. */
class Mail<Message> {
  private readonly sent: { message: Message; arrivesAt: number }[] = [];

  constructor(
    private readonly line: Line,
    private readonly random: () => number,
  ) {}

  send(message: Message, now: number): void {
    const { delaySeconds, jitterSeconds } = this.line;
    const earliest = this.sent.at(-1)?.arrivesAt ?? 0;
    const arrivesAt = Math.max(earliest, now + delaySeconds + jitterSeconds * this.random());
    this.sent.push({ message, arrivesAt });
  }

  receive(now: number): Message[] {
    const waiting = this.sent.findIndex(({ arrivesAt }) => arrivesAt > now);
    return this.sent.splice(0, waiting < 0 ? this.sent.length : waiting).map((m) => m.message);
  }
}

/** For tests: a match on the server and the browser of one player at the other end of a line. */
export class DistantMatch {
  match: Match;
  readonly city: OnlineCity;
  readonly queue = new InputQueue();
  now = 100;
  private tick = 0;
  private readonly random = seededRandom(3);
  private readonly toServer: Mail<InputFrame>;
  private readonly toBrowser: Mail<RoomState>;

  constructor(
    level: Level,
    private readonly players: readonly NewPlayer[],
    line: Line,
  ) {
    this.match = createMatch(level, players, { mode: 'coop' }, this.random);
    this.match = { ...this.match, phase: 'driving', secondsUntilStart: 0 };
    this.city = new OnlineCity(level, this.myId);
    const jitter = seededRandom(4);
    this.toServer = new Mail(line, jitter);
    this.toBrowser = new Mail(line, jitter);
  }

  get myId(): string {
    return this.players[0]!.id;
  }

  putMyCar(car: CarState): void {
    const players = this.match.players.map((p) => (p.id === this.myId ? { ...p, car } : p));
    this.match = { ...this.match, players };
  }

  /** Runs both ends until the next step of the server; returns what the browser drew meanwhile. */
  step(input: CarInput, friendInput = HANDS_OFF): CityFrame[] {
    this.stepServer(friendInput);
    const drawn: CityFrame[] = [];
    for (let i = 0; i < FRAMES_PER_TICK; i++) {
      this.now += FRAME_SECONDS;
      for (const state of this.toBrowser.receive(this.now)) this.city.receive(state, this.now);
      for (const frame of this.city.drive(input, FRAME_SECONDS))
        this.toServer.send(frame, this.now);
      const frame = this.city.frame(this.now, FRAME_SECONDS);
      if (frame) drawn.push(frame);
    }
    return drawn;
  }

  private stepServer(friendInput: CarInput): void {
    for (const frame of this.toServer.receive(this.now)) this.queue.add(frame);
    const myInput = this.queue.next();
    this.match = stepMatch(
      this.match,
      (id) => (id === this.myId ? myInput : friendInput),
      TICK_SECONDS,
      this.random,
    );
    if (++this.tick % NET_RULES.ticksPerUpdate === 0)
      this.toBrowser.send(this.publish(friendInput), this.now);
  }

  private publish(friendInput: CarInput): RoomState {
    const state = new RoomState();
    state.tick = this.tick;
    for (const { id, vehicle } of this.players) {
      const shared = new PlayerState();
      shared.vehicle = vehicle;
      shared.heldInput = encodeInput(id === this.myId ? this.queue.held : friendInput);
      state.players.set(id, shared);
    }
    publishMatch(this.match, state);
    state.players.get(this.myId)!.ackSeq = this.queue.ackSeq;
    return state;
  }
}
