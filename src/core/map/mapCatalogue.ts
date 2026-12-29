/** One entry of `public/assets/world/maps.json`: a map offered in the menu. */
export interface MapEntry {
  /** File name in `maps/`, without `.json`. */
  id: string;
  name: string;
  size: 'small' | 'large';
  /** Most players that the map has room and addresses for in an online match. */
  maxPlayers: number;
}
