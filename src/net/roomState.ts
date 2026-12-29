import { schema, t, type SchemaType } from '@colyseus/schema';

/** How far each part of a car is crushed, in steps from 0 to 255, see `toSteps`. */
export const DamageState = schema(
  {
    frontLeft: t.uint8().default(0),
    frontRight: t.uint8().default(0),
    left: t.uint8().default(0),
    right: t.uint8().default(0),
    rearLeft: t.uint8().default(0),
    rearRight: t.uint8().default(0),
  },
  'DamageState',
);
export type DamageState = SchemaType<typeof DamageState>;

/**
 * What the server shares with every player in a room. Positions are world pixels, angles
 * radians. Colyseus sends only the fields that changed.
 */
export const PlayerState = schema(
  {
    name: t.string().default(''),
    vehicle: t.string().default(''),
    /** Stays the same for as long as the player is in the room, see `crewColour`. */
    colourNumber: t.uint8().default(0),
    /** False while the player may still come back. */
    isConnected: t.boolean().default(true),
    /** Last input that the server has used for the car. */
    ackSeq: t.uint32().default(0),
    /** Controls that the player holds, see `encodeInput`; tells the others where the car will go. */
    heldInput: t.uint8().default(0),
    x: t.float32().default(0),
    y: t.float32().default(0),
    heading: t.float32().default(0),
    speed: t.float32().default(0),
    sideSpeed: t.float32().default(0),
    spin: t.float32().default(0),
    damage: t.ref(DamageState),
    parcelsOnBoard: t.uint8().default(0),
    /** Place where the car loads or unloads, or empty. */
    servicePlace: t.string().default(''),
    servicePercent: t.uint8().default(0),
    points: t.int32().default(0),
    deliveredCount: t.uint16().default(0),
    latestReward: t.uint16().default(0),
    isLatestRewardClean: t.boolean().default(false),
    /** An offence that goes on and will soon cost points, or empty. */
    warning: t.string().default(''),
    offenceCount: t.uint16().default(0),
    latestOffence: t.string().default(''),
  },
  'PlayerState',
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const VehicleState = schema(
  {
    /** Position in the list of traffic kinds. */
    kind: t.uint8().default(0),
    x: t.float32().default(0),
    y: t.float32().default(0),
    heading: t.float32().default(0),
    speed: t.float32().default(0),
    sideSpeed: t.float32().default(0),
    spin: t.float32().default(0),
    damage: t.ref(DamageState),
    /** Whether a crash has thrown it off its way, so that it slides until it rests. */
    isKnocked: t.boolean().default(false),
  },
  'VehicleState',
);
export type VehicleState = SchemaType<typeof VehicleState>;

/** A street prop that is no longer where the map puts it. */
export const PropState = schema(
  {
    isMoving: t.boolean().default(false),
    x: t.float32().default(0),
    y: t.float32().default(0),
    heading: t.float32().default(0),
    velocityX: t.float32().default(0),
    velocityY: t.float32().default(0),
    spin: t.float32().default(0),
    yaw: t.float32().default(0),
    tilt: t.float32().default(0),
    tiltRate: t.float32().default(0),
    altitude: t.float32().default(0),
    climb: t.float32().default(0),
  },
  'PropState',
);
export type PropState = SchemaType<typeof PropState>;

export const OrderState = schema(
  {
    placeId: t.string().default(''),
    secondsLeft: t.uint16().default(0),
    /** Id of the player who is on the way there, or empty. */
    claimedBy: t.string().default(''),
  },
  'OrderState',
);
export type OrderState = SchemaType<typeof OrderState>;

export const RoomState = schema(
  {
    /** `lobby`, or the phase of the match. */
    phase: t.string().default('lobby'),
    mode: t.string().default('coop'),
    mapId: t.string().default(''),
    /** The player who may start the match. */
    hostId: t.string().default(''),
    maxPlayers: t.uint8().default(0),
    /** Counts the steps of the simulation. */
    tick: t.uint32().default(0),
    /** Counts the matches in this room; vehicles and props of different ones have nothing in common. */
    round: t.uint16().default(0),
    secondsUntilStart: t.uint8().default(0),
    secondsLeft: t.uint16().default(0),
    patienceSeconds: t.uint16().default(0),
    missedCount: t.uint16().default(0),
    /** Earned by players who left before the end of the match. */
    departedPoints: t.int32().default(0),
    departedDeliveredCount: t.uint16().default(0),
    players: t.map(PlayerState),
    traffic: t.map(VehicleState),
    props: t.map(PropState),
    orders: t.map(OrderState),
  },
  'RoomState',
);
export type RoomState = SchemaType<typeof RoomState>;
