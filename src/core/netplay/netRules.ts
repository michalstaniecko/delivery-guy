/** Rates that the server and the players' browsers must agree on. */
export const NET_RULES = {
  /** Steps of the simulation per second, on the server and in the prediction of one's own car. */
  tickRate: 30,
  /** The server sends the city after every so many steps. */
  ticksPerUpdate: 2,
  /** Cars of others are drawn this many steps in the past, where their way is already known. */
  renderDelayTicks: 4,
  /** How long the car of a player who lost the connection waits for them. */
  reconnectSeconds: 30,
} as const;

export const TICK_SECONDS = 1 / NET_RULES.tickRate;
