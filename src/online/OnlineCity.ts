import type { CarInput, CarState } from '../core/car/types';
import { parseVehicleId, VEHICLES } from '../core/car/vehicles';
import type { Level } from '../core/map/level';
import { decodeInput } from '../core/netplay/inputCodec';
import type { InputFrame } from '../core/netplay/inputQueue';
import { interpolatePose } from '../core/netplay/interpolation';
import { courseOnLane, KNOCKED, type Course, type OtherCar } from '../core/netplay/motion';
import { TICK_SECONDS } from '../core/netplay/netRules';
import { Prediction, type ServerView } from '../core/netplay/prediction';
import { Timeline, type Timed } from '../core/netplay/timeline';
import { createProps, type StreetProp } from '../core/props/streetProps';
import { TRAFFIC_KINDS, type TrafficKind } from '../core/traffic/trafficKinds';
import type { RoomState } from '../net/roomState';
import { readCar, readProp } from '../net/stateCodec';

/** More than ever appear in one match. */
const VEHICLES_PER_ROUND = 1_000_000;
/** After a longer pause, e.g. in another tab, the car does not make up for lost time. */
const MAX_STEPS_AT_ONCE = 5;

interface RoadVehicle {
  /** Differs from the ids of all other rounds, whose vehicles have nothing in common. */
  id: number;
  kind: TrafficKind;
  car: CarState;
  course: Course;
}

interface Snapshot extends Timed {
  players: ReadonlyMap<string, CarState>;
  vehicles: ReadonlyMap<string, RoadVehicle>;
}

/** The city as it should be drawn now. */
export interface CityFrame {
  players: ReadonlyMap<string, CarState>;
  vehicles: readonly RoadVehicle[];
  props: readonly StreetProp[];
}

/**
 * The city that the server simulates, as one player sees it. While they drive, their own car
 * answers at once and all others are foreseen at the same moment; otherwise everyone is drawn a
 * moment in the past, moving smoothly although the server tells about them only now and then.
 */
export class OnlineCity {
  private readonly placedProps: readonly StreetProp[];
  private props: readonly StreetProp[];
  private timeline = new Timeline<Snapshot>();
  private prediction: Prediction | undefined;
  private round: number | undefined;
  private sinceStep = 0;

  constructor(
    private readonly level: Level,
    private readonly myId: string,
  ) {
    this.placedProps = createProps(level.props);
    this.props = this.placedProps;
  }

  /** Call with every update from the server. */
  receive(state: RoomState, nowSeconds: number): void {
    if (state.round !== this.round) {
      this.round = state.round;
      this.timeline = new Timeline();
      this.prediction = undefined;
    }
    const snapshot = readSnapshot(state, this.timeline.latest);
    this.timeline.add(snapshot, nowSeconds);
    this.props = this.placedProps.map((placed) => {
      const moved = state.props.get(String(placed.id));
      return moved ? readProp(moved, placed) : placed;
    });
    this.correctMyCar(state, snapshot);
  }

  /** Moves the player's car on; returns the input to send to the server. */
  drive(input: CarInput, dt: number): InputFrame[] {
    if (!this.prediction) return [];
    this.sinceStep = Math.min(this.sinceStep + dt, MAX_STEPS_AT_ONCE * TICK_SECONDS);
    const frames: InputFrame[] = [];
    while (this.sinceStep >= TICK_SECONDS) {
      this.sinceStep -= TICK_SECONDS;
      frames.push(this.prediction.step(input));
    }
    return frames;
  }

  /** Lets go of the car while there is no connection; the next update takes it up again. */
  interrupt(): void {
    this.prediction = undefined;
  }

  frame(nowSeconds: number, dt: number): CityFrame | undefined {
    const { latest } = this.timeline;
    return this.prediction && latest
      ? this.foreseenFrame(this.prediction, latest, dt)
      : this.pastFrame(nowSeconds);
  }

  private foreseenFrame(prediction: Prediction, latest: Snapshot, dt: number): CityFrame {
    const { car, others } = prediction.draw(this.sinceStep, dt);
    return {
      players: new Map(
        [...latest.players].map(([id, known]) => [
          id,
          id === this.myId ? car : (others.get(id) ?? known),
        ]),
      ),
      vehicles: [...latest.vehicles.values()].map((vehicle) => ({
        ...vehicle,
        car: others.get(vehicle.id) ?? vehicle.car,
      })),
      props: prediction.props,
    };
  }

  private pastFrame(nowSeconds: number): CityFrame | undefined {
    const sample = this.timeline.sample(nowSeconds);
    if (!sample) return undefined;
    const { from, to, progress } = sample;
    const between = (before: CarState | undefined, after: CarState): CarState =>
      before ? { ...after, ...interpolatePose(before, after, progress) } : after;
    return {
      players: new Map(
        [...to.players].map(([id, car]) => [id, between(from.players.get(id), car)]),
      ),
      vehicles: [...to.vehicles].map(([id, vehicle]) => ({
        ...vehicle,
        car: between(from.vehicles.get(id)?.car, vehicle.car),
      })),
      props: this.props,
    };
  }

  private correctMyCar(state: RoomState, { players, vehicles }: Snapshot): void {
    const me = state.players.get(this.myId);
    // Cars still roll to a stop after the end.
    const isMoving = state.phase === 'driving' || state.phase === 'finished';
    if (!isMoving || !me) {
      this.prediction = undefined;
      return;
    }
    const otherPlayers = [...state.players]
      .filter(([id]) => id !== this.myId)
      .map(([id, { vehicle, heldInput }]): OtherCar => ({
        id,
        car: players.get(id)!,
        spec: specOf(vehicle),
        course: { type: 'held', input: decodeInput(heldInput) },
      }));
    const traffic = [...vehicles.values()].map(({ id, car, kind, course }): OtherCar => ({
      id,
      car,
      spec: kind.spec,
      course,
    }));
    const view: ServerView = {
      car: players.get(this.myId)!,
      ackSeq: me.ackSeq,
      others: [...otherPlayers, ...traffic],
      props: this.props,
    };
    if (this.prediction) {
      this.prediction.correct(view, this.sinceStep);
    } else {
      this.sinceStep = 0;
      this.prediction = new Prediction(this.level.map, specOf(me.vehicle), view);
    }
  }
}

const specOf = (vehicle: string) => VEHICLES[parseVehicleId(vehicle)].spec;

function readSnapshot({ tick, round, players, traffic }: RoomState, before?: Snapshot): Snapshot {
  const seconds = before ? (tick - before.tick) * TICK_SECONDS : 0;
  return {
    tick,
    players: new Map([...players].map(([id, player]) => [id, readCar(player)])),
    vehicles: new Map(
      [...traffic].map(([id, vehicle]) => {
        const car = readCar(vehicle);
        return [
          id,
          {
            id: round * VEHICLES_PER_ROUND + Number(id),
            kind: TRAFFIC_KINDS[vehicle.kind]!,
            car,
            course: vehicle.isKnocked
              ? KNOCKED
              : courseOnLane(before?.vehicles.get(id)?.car, car, seconds),
          },
        ];
      }),
    ),
  };
}
