export const DRIVING_SCENE = 'Driving';
export const ONLINE_SCENE = 'Online';

/** Tells the online scene how the players are connected. */
export interface OnlineSceneData {
  venue?: 'internet' | 'nearby';
}
export const INTERNET: OnlineSceneData = { venue: 'internet' };
export const NEARBY: OnlineSceneData = { venue: 'nearby' };
