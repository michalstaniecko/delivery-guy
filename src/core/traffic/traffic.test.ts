import { describe, expect, it } from 'vitest';
import { createCar, groundSpeed } from '../car/carPhysics';
import { VAN } from '../car/carSpec';
import { crash, type CrashCar } from '../car/crash';
import { mapParts, NO_DAMAGE, type Damage } from '../car/damage';
import type { CarState } from '../car/types';
import { headingToVector } from '../iso';
import { parseLevel } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { createProps, isWrecked, stepProps, type StreetProp } from '../props/streetProps';
import { parseWorldElements } from '../world/elements';
import { mapFiles, readElementsFile, readPropsFile, readMapFile } from '../world/worldFiles';
import { poseOnRoute, startDriving } from './laneDriving';
import { seededRandom } from './random';
import { isPlainRoad } from './recovery';
import { createTraffic, stepTraffic, withDensity, withPushedCars, type Traffic } from './traffic';
import { TRAFFIC_KIND_IDS, TRAFFIC_KINDS, type TrafficKindId } from './trafficKinds';
import type { TrafficVehicle } from './trafficVehicle';

const FRAME = 1 / 60;
const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());
const findKind = (id: string) => catalogue.kinds.find((kind) => kind.id === id)!;
const readMap = (file: string) => parseLevel(readMapFile(file), legend, catalogue).map;
const town = readMap('zielona-dolina.json');
const FAR_AWAY: CrashCar = { car: createCar({ x: -1e5, y: 0 }, 0), spec: VAN };
const anywhere = () => true;
const nowhere = () => false;

const crashCar = ({ car, kind }: TrafficVehicle): CrashCar => ({ car, spec: kind.spec });

function drive(
  traffic: Traffic,
  seconds: number,
  { player = FAR_AWAY, isInSight = anywhere, onFrame = (_: Traffic) => {} } = {},
): Traffic {
  const random = seededRandom(1);
  let state = traffic;
  for (let t = 0; t < seconds; t += FRAME) {
    state = stepTraffic(state, [player], FRAME, random, isInSight).traffic;
    onFrame(state);
  }
  return state;
}

/** One vehicle at full speed on a long straight. */
function withSingle(id: TrafficKindId): Traffic {
  const empty = createTraffic(town);
  const kind = TRAFFIC_KINDS.find((each) => each.id === id)!;
  const node = empty.network.nodeAt({ col: 22, row: 17 }, 0)!;
  const mode = startDriving(node, 45);
  const vehicle = { id: 0, kind, car: poseOnRoute(mode, kind, kind.cruiseSpeed, NO_DAMAGE), mode };
  return { ...empty, vehicles: [vehicle], nextId: 1 };
}

/** The player's van right beside the vehicle, about to run into its flank. */
function intoFlankOf({ car, kind }: TrafficVehicle, speed: number): CrashCar {
  const heading = car.heading + Math.PI / 2;
  const toVehicle = headingToVector(heading);
  const gap = (kind.spec.width + VAN.length) / 2 - 3;
  const position = {
    x: car.position.x - toVehicle.x * gap,
    y: car.position.y - toVehicle.y * gap,
  };
  return { car: { ...createCar(position, heading), speed }, spec: VAN };
}

const distance = (a: CarState, b: CarState) =>
  Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);

describe('withDensity', () => {
  it('fills the roads in proportion and empties them again', () => {
    const random = seededRandom(1);
    const half = withDensity(createTraffic(town), 0.5, random, anywhere);
    const full = withDensity(half, 1, random, anywhere);
    expect(half.vehicles.length).toBeGreaterThan(20);
    expect(full.vehicles.length / half.vehicles.length).toBeCloseTo(2, 1);
    expect(withDensity(full, 0, seededRandom(1), anywhere).vehicles).toEqual([]);
  });

  it('shows all ten kinds, the everyday ones more often', () => {
    const { vehicles } = withDensity(createTraffic(town), 0.5, seededRandom(1), anywhere);
    const count = (id: TrafficKindId) => vehicles.filter(({ kind }) => kind.id === id).length;
    for (const id of TRAFFIC_KIND_IDS) expect(count(id), id).toBeGreaterThan(0);
    expect(count('sedan')).toBeGreaterThan(count('excavator'));
  });

  it('adds nothing where vehicles may not appear', () => {
    expect(withDensity(createTraffic(town), 1, seededRandom(1), nowhere).vehicles).toEqual([]);
  });
});

describe.each(mapFiles())('traffic on %s', (file) => {
  it.each([0.5, 1])('flows without a crash at density %s', { timeout: 30_000 }, (density) => {
    const map = readMap(file);
    const start = withDensity(createTraffic(map), density, seededRandom(1), anywhere);
    const lastMoved = new Map<number, number>();
    let frame = 0;
    drive(start, 60, {
      onFrame: ({ vehicles }) => {
        if (frame++ % 20 !== 0) return;
        for (const [i, a] of vehicles.entries()) {
          if (a.car.speed > 5) lastMoved.set(a.id, frame);
          const isHit = vehicles.slice(i + 1).some((b) => crash(crashCar(a), crashCar(b), map));
          expect(isHit, `${a.kind.id} overlaps another vehicle`).toBe(false);
        }
      },
    });
    const longestStop = (frame - Math.min(...lastMoved.values())) * FRAME;
    expect(lastMoved.size).toBe(start.vehicles.length);
    expect(longestStop).toBeLessThan(45);
  });
});

describe('a driver in traffic', () => {
  it('stops behind a car that is in the way', () => {
    const start = withSingle('truck');
    const { car } = start.vehicles[0]!;
    const ahead = headingToVector(car.heading);
    const position = { x: car.position.x + ahead.x * 400, y: car.position.y + ahead.y * 400 };
    const player = { car: createCar(position, car.heading), spec: VAN };
    const [truck] = drive(start, 6, { player }).vehicles;
    expect(truck!.mode.type).toBe('driving');
    expect(truck!.car.speed).toBe(0);
    expect(distance(truck!.car, player.car)).toBeLessThan(200);
  });

  it.each(TRAFFIC_KIND_IDS)('gets back on its lane after a hit: %s', (id) => {
    const start = withSingle(id);
    const vehicle = start.vehicles[0]!;
    const player = intoFlankOf(vehicle, 450);
    const hit = stepTraffic(start, [player], FRAME, seededRandom(1), anywhere);
    expect(hit.traffic.vehicles[0]!.mode.type).toBe('knocked');
    expect(hit.playerCars[0]!.speed).toBeLessThan(player.car.speed);

    let returnedAfter: number | undefined;
    let seconds = 0;
    drive(hit.traffic, 20, {
      onFrame: ({ vehicles }) => {
        seconds += FRAME;
        if (vehicles[0]!.mode.type === 'driving') returnedAfter ??= seconds;
      },
    });
    expect(returnedAfter).toBeGreaterThan(0.8);
    expect(returnedAfter).toBeLessThan(15);
  });

  it('is thrown the farther, the lighter the vehicle', () => {
    const pushedSideways = (id: TrafficKindId) => {
      const start = withSingle(id);
      const player = intoFlankOf(start.vehicles[0]!, 450);
      const hit = stepTraffic(start, [player], FRAME, seededRandom(1), anywhere);
      return Math.abs(hit.traffic.vehicles[0]!.car.sideSpeed);
    };
    const speeds = (['hatchback', 'suv', 'courier', 'loader', 'tipper'] as const).map(
      pushedSideways,
    );
    expect(speeds).toEqual([...speeds].sort((a, b) => b - a));
    expect(speeds[0]).toBeGreaterThan(5 * speeds.at(-1)!);
  });

  it('starts elsewhere when it has been lost for long and nobody is looking', () => {
    const start = withSingle('sedan');
    const { car, ...vehicle } = start.vehicles[0]!;
    const target = start.network.nodes.find(isPlainRoad)!;
    const mode = {
      type: 'returning' as const,
      target,
      isReversing: false,
      gearSeconds: 0,
      reverseSeconds: 1,
      elapsedSeconds: 60,
    };
    const lost = { ...start, vehicles: [{ ...vehicle, car, mode }] };
    const step = (isInSight: () => boolean) =>
      stepTraffic(lost, [FAR_AWAY], FRAME, seededRandom(1), isInSight).traffic.vehicles[0]!;
    expect(step(anywhere).mode.type).toBe('returning');
    expect(step(nowhere).mode.type).toBe('driving');
  });

  it.each(TRAFFIC_KIND_IDS)('gets back on its lane as a wreck that pulls to one side: %s', (id) => {
    const damage = { ...mapParts(() => 1), frontRight: 0.2 };
    const start = withSingle(id);
    const vehicles = start.vehicles.map((v) => ({ ...v, car: { ...v.car, damage } }));
    const player = intoFlankOf(vehicles[0]!, 450);
    const hit = stepTraffic({ ...start, vehicles }, [player], FRAME, seededRandom(1), anywhere);
    expect(drive(hit.traffic, 30).vehicles[0]!.mode.type).toBe('driving');
  });

  it('keeps the dents from a crash, also once it is back on its lane', () => {
    const start = withSingle('sedan');
    const player = intoFlankOf(start.vehicles[0]!, 450);
    const hit = stepTraffic(start, [player], FRAME, seededRandom(1), anywhere);
    const { damage } = hit.traffic.vehicles[0]!.car;
    expect(damage.left + damage.right).toBeGreaterThan(0.1);
    expect(hit.playerCars[0]!.damage.frontLeft).toBeGreaterThan(0);
    const later = drive(hit.traffic, 20).vehicles[0]!;
    expect(later.mode.type).toBe('driving');
    expect(later.car.damage).toEqual(damage);
  });

  it('drives more slowly along its lane in a wreck', () => {
    const speedAfterSecond = (damage: Damage) => {
      const start = withSingle('sedan');
      const vehicles = start.vehicles.map((v) => ({ ...v, car: { ...v.car, damage } }));
      return drive({ ...start, vehicles }, 1).vehicles[0]!.car.speed;
    };
    expect(speedAfterSecond(mapParts(() => 1))).toBeLessThan(speedAfterSecond(NO_DAMAGE) * 0.8);
  });

  it('comes to rest first when it was hit', () => {
    const start = withSingle('sedan');
    const player = intoFlankOf(start.vehicles[0]!, 450);
    let state = stepTraffic(start, [player], FRAME, seededRandom(1), anywhere).traffic;
    while (state.vehicles[0]!.mode.type === 'knocked') state = drive(state, FRAME / 2);
    expect(groundSpeed(state.vehicles[0]!.car)).toBeLessThan(8);
  });
});

describe('blame for a crash', () => {
  const blamesPlayer = (traffic: Traffic, player: CrashCar) =>
    stepTraffic(traffic, [player], FRAME, seededRandom(1), anywhere).haveCausedCrash[0];

  it('falls on a player who drives into someone', () => {
    const start = withSingle('sedan');
    expect(blamesPlayer(start, intoFlankOf(start.vehicles[0]!, 450))).toBe(true);
  });

  it('is not given for a soft touch', () => {
    const start = withSingle('sedan');
    expect(blamesPlayer(start, intoFlankOf(start.vehicles[0]!, 20))).toBe(false);
  });

  it.each([0, 200])('spares a player at speed %i whose flank is hit by another', (speed) => {
    const start = withSingle('sedan');
    const vehicle = start.vehicles[0]!;
    const { position, heading } = vehicle.car;
    const ahead = headingToVector(heading);
    const gap = (vehicle.kind.spec.length + VAN.width) / 2 - 3;
    const inTheWay = { x: position.x + ahead.x * gap, y: position.y + ahead.y * gap };
    const player = { car: { ...createCar(inTheWay, heading + Math.PI / 2), speed }, spec: VAN };
    const sliding = { ...vehicle, mode: { type: 'knocked' as const, restedSeconds: 0 } };
    const hit = stepTraffic(
      { ...start, vehicles: [sliding] },
      [player],
      FRAME,
      seededRandom(1),
      anywhere,
    );
    expect(groundSpeed(hit.playerCars[0]!)).toBeGreaterThan(speed);
    expect(hit.haveCausedCrash[0]).toBe(false);
  });
});

describe('several players', () => {
  it('are each told of their own crash only', () => {
    const start = withSingle('sedan');
    const reckless = intoFlankOf(start.vehicles[0]!, 450);
    const hit = stepTraffic(start, [FAR_AWAY, reckless], FRAME, seededRandom(1), anywhere);
    expect(hit.haveCausedCrash).toEqual([false, true]);
    expect(hit.playerCars[0]).toBe(FAR_AWAY.car);
    expect(hit.playerCars[1]!.speed).toBeLessThan(reckless.car.speed);
  });
});

describe('traffic among street props', () => {
  it.each(mapFiles())(
    'never touches them while it keeps to its lanes: %s',
    { timeout: 30_000 },
    (file) => {
      const { map, props: placements } = parseLevel(readMapFile(file), legend, catalogue);
      let props: readonly StreetProp[] = createProps(placements);
      drive(withDensity(createTraffic(map), 1, seededRandom(1), anywhere), 40, {
        onFrame: ({ vehicles }) => {
          ({ props } = stepProps(props, vehicles.map(crashCar), FRAME, map));
        },
      });
      expect(props.filter(({ phase }) => phase !== 'placed').map(({ id }) => id)).toEqual([]);
    },
  );

  it('knocks them over when it is thrown off the road', () => {
    const start = withSingle('sedan');
    const { car } = start.vehicles[0]!;
    const post = { kind: findKind('street-lamp'), position: car.position, facing: 0 };
    const beside = { ...car, position: { x: car.position.x - 60, y: car.position.y } };
    const sliding = { ...beside, heading: 0, speed: 0, sideSpeed: 0 };
    const mode = { type: 'knocked' as const, restedSeconds: 0 };
    const vehicle = { ...start.vehicles[0]!, car: { ...sliding, speed: 350 }, mode };
    let traffic: Traffic = { ...start, vehicles: [vehicle] };
    let props: readonly StreetProp[] = createProps([post]);
    for (let t = 0; t < 1; t += FRAME) {
      traffic = drive(traffic, FRAME / 2);
      const step = stepProps(props, traffic.vehicles.map(crashCar), FRAME, town);
      ({ props } = step);
      traffic = withPushedCars(traffic, step.cars);
    }
    expect(isWrecked(props[0]!)).toBe(true);
  });
});

describe('withPushedCars', () => {
  const start = withSingle('sedan');
  const { car } = start.vehicles[0]!;

  it('changes nothing when no car was pushed', () => {
    expect(withPushedCars(start, [car])).toBe(start);
  });

  it('keeps a driver on the lane after a light push', () => {
    const pushed = { ...car, speed: car.speed - 10, sideSpeed: 5, spin: 0.1 };
    const [vehicle] = withPushedCars(start, [pushed]).vehicles;
    expect(vehicle!.mode.type).toBe('driving');
    expect(vehicle!.car).toEqual({ ...car, speed: car.speed - 10 });
  });

  it('throws a driver off the lane after a hard push', () => {
    const [vehicle] = withPushedCars(start, [{ ...car, speed: car.speed - 100 }]).vehicles;
    expect(vehicle!.mode.type).toBe('knocked');
  });
});
