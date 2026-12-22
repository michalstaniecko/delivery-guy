/** How one kind of car drives. Units: world pixels, radians, seconds; the car's mass is 1. */
export interface CarSpec {
  length: number;
  width: number;
  /** Height of the body on screen, in pixels. */
  bodyHeight: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  acceleration: number;
  reverseAcceleration: number;
  brakeDeceleration: number;
  rollingDrag: number;
  /** Multiplies the speed limit of slow ground, such as grass; above 1 the car copes with it better. */
  slowGroundSpeedFactor: number;
  /** How quickly slow ground brings a faster car down to its speed limit. */
  slowGroundDeceleration: number;
  /** Heading change per second that full lock asks for; at high speed the tyres cannot deliver it. */
  steeringRate: number;
  /** Up to this speed the front wheels turn as far as they go; above it, less and less. */
  fullLockSpeed: number;
  /** Resistance to turning compared to a uniform box; less makes the nose answer the wheel sooner. */
  rotationalInertia: number;
  /** Distance of each axle from the car's centre. */
  axleOffset: number;
  /** Most sideways force the tyres of an axle can take before they slide. */
  frontGrip: number;
  /** Less than `frontGrip` lets the tail slide out in a fast bend. */
  rearGrip: number;
  /** Share of the rear grip left for cornering while braking. */
  rearGripWhileBraking: number;
  /** How strongly the front wheels follow a sliding tail, as a driver would to catch it. */
  countersteer: number;
  /** Fraction of the impact speed that throws the car back off a wall. */
  collisionBounce: number;
  wallFriction: number;
}

/** The off-roader: grass does not slow it, but it is not fast on the road. */
export const PICKUP: CarSpec = {
  length: 72,
  width: 32,
  bodyHeight: 28,
  maxForwardSpeed: 350,
  maxReverseSpeed: 130,
  acceleration: 205,
  reverseAcceleration: 160,
  brakeDeceleration: 600,
  rollingDrag: 120,
  slowGroundSpeedFactor: 2,
  slowGroundDeceleration: 600,
  steeringRate: 2,
  fullLockSpeed: 90,
  rotationalInertia: 0.5,
  axleOffset: 24,
  frontGrip: 330,
  rearGrip: 285,
  rearGripWhileBraking: 0.6,
  countersteer: 0.9,
  collisionBounce: 0.25,
  wallFriction: 0.25,
};

/** Fast, and quick to lose its tail in a bend or its speed on grass. */
export const SPORT: CarSpec = {
  ...PICKUP,
  length: 66,
  width: 30,
  bodyHeight: 20,
  maxForwardSpeed: 480,
  acceleration: 310,
  brakeDeceleration: 680,
  slowGroundSpeedFactor: 0.75,
  steeringRate: 2.2,
  rotationalInertia: 0.45,
  axleOffset: 22,
  frontGrip: 370,
  rearGrip: 330,
  countersteer: 1,
};

/** Slow and heavy, but steady: its tail stays put even in a bend at top speed. */
export const VAN: CarSpec = {
  ...PICKUP,
  length: 80,
  width: 34,
  bodyHeight: 36,
  maxForwardSpeed: 285,
  acceleration: 142,
  brakeDeceleration: 520,
  slowGroundSpeedFactor: 0.9,
  steeringRate: 1.8,
  rotationalInertia: 0.6,
  axleOffset: 27,
  frontGrip: 290,
  rearGrip: 275,
};
