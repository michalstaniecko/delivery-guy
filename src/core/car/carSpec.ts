/** How one kind of car drives. Units: world pixels, radians, seconds. Forces are given per unit of mass. */
export interface CarSpec {
  /** In kilograms; decides who gives way in a crash between two cars. */
  mass: number;
  length: number;
  width: number;
  /** Height of the body on screen, in pixels. */
  bodyHeight: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  acceleration: number;
  reverseAcceleration: number;
  brakeDeceleration: number;
  /** Weaker than the brakes, as it holds only the rear wheels. */
  handbrakeDeceleration: number;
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
  /** Share of the rear grip left while the handbrake locks the rear wheels. */
  rearGripWithHandbrake: number;
  /** How strongly the front wheels follow a sliding tail, as a driver would to catch it. */
  countersteer: number;
  /** Fraction of the impact speed that throws the car back off a wall. */
  collisionBounce: number;
  wallFriction: number;
}

/** What decides how anything solid, a car or not, is thrown about in a collision. */
export type BodySpec = Pick<
  CarSpec,
  'mass' | 'length' | 'width' | 'rotationalInertia' | 'collisionBounce' | 'wallFriction'
>;

/** The off-roader: grass does not slow it, but it is not fast on the road. */
export const PICKUP: CarSpec = {
  mass: 2000,
  length: 72,
  width: 32,
  bodyHeight: 28,
  maxForwardSpeed: 430,
  maxReverseSpeed: 170,
  acceleration: 360,
  reverseAcceleration: 280,
  brakeDeceleration: 850,
  handbrakeDeceleration: 220,
  rollingDrag: 150,
  slowGroundSpeedFactor: 2.4,
  slowGroundDeceleration: 800,
  steeringRate: 2.6,
  fullLockSpeed: 110,
  rotationalInertia: 0.5,
  axleOffset: 24,
  frontGrip: 520,
  rearGrip: 450,
  rearGripWhileBraking: 0.6,
  rearGripWithHandbrake: 0.3,
  countersteer: 0.9,
  collisionBounce: 0.25,
  wallFriction: 0.25,
};

/** Fast, and quick to lose its tail in a bend or its speed on grass. */
export const SPORT: CarSpec = {
  ...PICKUP,
  mass: 1250,
  length: 66,
  width: 30,
  bodyHeight: 20,
  maxForwardSpeed: 590,
  acceleration: 520,
  brakeDeceleration: 980,
  slowGroundSpeedFactor: 0.9,
  steeringRate: 2.8,
  rotationalInertia: 0.45,
  axleOffset: 22,
  frontGrip: 580,
  rearGrip: 515,
  rearGripWithHandbrake: 0.4,
  countersteer: 1,
};

/** Slow and heavy, but steady: its tail stays put even in a bend at top speed. */
export const VAN: CarSpec = {
  ...PICKUP,
  mass: 2900,
  length: 80,
  width: 34,
  bodyHeight: 36,
  maxForwardSpeed: 350,
  acceleration: 250,
  brakeDeceleration: 750,
  slowGroundSpeedFactor: 1.1,
  steeringRate: 2.3,
  rotationalInertia: 0.6,
  axleOffset: 27,
  frontGrip: 450,
  rearGrip: 425,
  rearGripWithHandbrake: 0.2,
};
