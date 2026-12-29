import Phaser from 'phaser';
import {
  DRIVING_ZOOM,
  STILL_CAMERA,
  stepCameraMotion,
  zoomToFit,
} from '../../core/camera/cameraMotion';
import { createCar } from '../../core/car/carPhysics';
import { combineInputs, HANDS_OFF } from '../../core/car/input';
import type { CarInput, CarState } from '../../core/car/types';
import { parseVehicleId, VEHICLE_IDS, VEHICLES, type VehicleId } from '../../core/car/vehicles';
import { BriefHint } from '../../core/hud/briefHint';
import { layoutMatchHud } from '../../core/hud/hudLayout';
import { tileCenterToWorld, worldToScreen, type Vec2 } from '../../core/iso';
import type { Level } from '../../core/map/level';
import type { MatchMode } from '../../core/match/matchModes';
import { encodeInput } from '../../core/netplay/inputCodec';
import { TICK_SECONDS } from '../../core/netplay/netRules';
import { parseRoomCode } from '../../core/netplay/roomCode';
import { carSilhouette } from '../../core/occlusion';
import { DEFAULT_GAME_TUNING } from '../../core/tuning/tuning';
import { playerName, texts } from '../../i18n/current';
import type { PlayerState, RoomState } from '../../net/roomState';
import { Notices } from '../../online/notices';
import { OnlineCity, type CityFrame } from '../../online/OnlineCity';
import { OnlineError } from '../../online/onlineError';
import { drawQrCode } from '../../online/qrCode';
import { createRoom, joinRoom, returnToRoom, tell } from '../../online/rooms';
import { claimAfterChoosing, claimsIn, crewIn } from '../../online/crew';
import type { GameRoom } from '../../online/gameRoom';
import { pageForFriends } from '../../online/gameServer';
import { hostNearby, joinNearby, myAddresses, watchNearbyGames } from '../../online/nearbyRooms';
import type { LanTarget, NearbyGame } from '../../lan/lanPlugin';
import {
  friendsIn,
  lobbyPlayers,
  matchResult,
  modeOf,
  objectiveOf,
  ordersIn,
  progressIn,
  scoresIn,
  serviceOf,
  targetsOf,
} from '../../online/roomViews';
import {
  codeInAddress,
  forgetSeat,
  linkToRoom,
  rememberedSeat,
  rememberSeat,
  showCodeInAddress,
  type Seat,
} from '../../online/seat';
import type { Invitation } from '../../ui/online/lobbyScreen';
import { MatchHud } from '../../ui/online/MatchHud';
import { OnlineMenu, type OnlineMenuActions, type OnlineScreen } from '../../ui/online/OnlineMenu';
import { safeArea } from '../../ui/safeArea';
import { TouchControls } from '../../ui/TouchControls';
import type { CrewGuidance } from '../delivery/crewGuidance';
import { readKeys } from '../car/keyboard';
import { isModelLoaded, preloadModel, preloadTraffic } from '../car/vehicleModels';
import { PlaceMarker } from '../delivery/PlaceMarker';
import { ServiceBar } from '../delivery/ServiceBar';
import { TargetGuide } from '../delivery/TargetGuide';
import { showLoadError } from '../hud/loadError';
import { SpeedHud } from '../hud/SpeedHud';
import { CrewView } from '../online/CrewView';
import { exposeOnlineTestHook } from '../online/onlineTestHook';
import {
  loadPlayerName,
  loadSettings,
  loadVehicleId,
  savePlayerName,
  saveVehicleId,
} from '../playerData';
import { PropsView } from '../props/PropsView';
import { GameSounds, preloadSounds } from '../sound/GameSounds';
import { TrafficView } from '../traffic/TrafficView';
import { trackLoading } from '../trackLoading';
import { CityMapView } from '../world/CityMapView';
import {
  createLevel,
  DEFAULT_MAP,
  mapNameInAddress,
  listMaps,
  preloadWorld,
  type DrawnLevel,
} from '../world/worldAssets';
import { HudScene } from './HudScene';
import { DRIVING_SCENE, ONLINE_SCENE, type OnlineSceneData } from './sceneKeys';

const CAMERA_LERP = 0.12;
/** The car did not drive that far within a frame, but was put somewhere else. */
const JUMP_DISTANCE = 300;
const ADDRESS_CHECK_MS = 2000;

/** A game with friends in one city, from the room's code to the result. */
export class OnlineScene extends Phaser.Scene {
  private mapName = mapNameInAddress() ?? DEFAULT_MAP;
  /** Where to go back to when another map fails to load. */
  private workingMapName: string | undefined;
  private room: GameRoom | undefined;
  private city: OnlineCity | undefined;
  private level!: DrawnLevel;

  private name = '';
  private code = '';
  private mode: MatchMode = 'coop';
  private problem: string | undefined;
  private isConnecting = false;
  /** The player wants to go, so they need not be told that the connection is lost. */
  private isLeaving = false;
  /** From a broken connection until the server tells about the city again. */
  private isCutOff = false;
  /** Counts attempts to enter a room, to drop one that the player no longer waits for. */
  private attempt = 0;
  private qrImage: string | undefined;

  private venue: OnlineSceneData['venue'] = 'internet';
  private address = '';
  private nearbyGames: readonly NearbyGame[] = [];
  private hostAddresses: readonly string[] = [];
  private stopWatching = () => {};

  private settings = loadSettings();
  private menu!: OnlineMenu;
  private isMenuOpen = true;
  private matchHud!: MatchHud;
  private notices = new Notices();
  private briefObjective = new BriefHint();
  private sounds!: GameSounds;
  private touchControls!: TouchControls;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  private view!: CityMapView;
  private crewView!: CrewView;
  private trafficView!: TrafficView;
  private propsView!: PropsView;
  private speedHud!: SpeedHud;
  private markers: readonly PlaceMarker[] = [];
  private guide: TargetGuide | undefined;
  private serviceBar!: ServiceBar;
  private cameraTarget!: Phaser.GameObjects.Zone;
  private cameraMotion = STILL_CAMERA;
  /** Measured here, as Phaser evens out or cuts the time between frames. */
  private lastFrameAt = 0;

  constructor() {
    super(ONLINE_SCENE);
  }

  /** Restarts for another map carry no data, and nothing else changes with them. */
  init({ venue }: OnlineSceneData): void {
    this.venue = venue ?? this.venue;
  }

  preload(): void {
    trackLoading(this);
    // First, as only the catalogue in it tells how many images are still to come.
    preloadWorld(this, this.mapName);
    preloadTraffic(this);
    preloadSounds(this);
  }

  create(): void {
    try {
      this.level = createLevel(this, this.mapName);
      this.workingMapName = this.mapName;
    } catch (error) {
      console.error(error);
      this.recoverFromBrokenMap(error);
      return;
    }
    this.settings = loadSettings();
    this.buildCity(this.level);
    this.touchControls = new TouchControls(this.settings.touchSteering);
    this.matchHud = new MatchHud((orderId) => this.chooseOrder(orderId));
    this.sounds = new GameSounds(this, this.settings.sound);
    this.menu = new OnlineMenu(this.menuActions(), (isOpen) => this.handControlsTo(isOpen));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopWatching();
      this.menu.destroy();
      this.matchHud.destroy();
      this.sounds.destroy();
      this.touchControls.destroy();
    });
    this.lastFrameAt = secondsNow();
    if (this.room) this.enterCity(this.room);
    else this.openEntry();
    exposeOnlineTestHook({
      getCars: () => this.crewView.cars,
      getRoom: () => this.room?.state,
      getMyId: () => this.room?.sessionId,
      getGuidance: () => this.guide?.guidance,
      getProps: () => this.city?.frame(secondsNow(), 0)?.props ?? [],
    });
  }

  private recoverFromBrokenMap(error: unknown): void {
    if (this.workingMapName === undefined || this.workingMapName === this.mapName) {
      showLoadError(this, this.mapName, error);
      this.scene.pause();
      return;
    }
    this.mapName = this.workingMapName;
    this.problem = texts().entry.mapFailed;
    const { room } = this;
    this.room = undefined;
    void room?.leave();
    this.scene.restart();
  }

  private buildCity({ map, props, delivery, spawn }: Level): void {
    const hudScene = this.scene.get<HudScene>(HudScene.KEY);
    hudScene.clear();
    this.view = new CityMapView(this, map, this.level.groundSheet);
    this.crewView = new CrewView(this);
    this.trafficView = new TrafficView(this);
    this.propsView = new PropsView(this, props);
    this.serviceBar = new ServiceBar(this);
    this.speedHud = new SpeedHud(hudScene);
    this.speedHud.setControlsVisible(false);
    this.guide =
      delivery &&
      new TargetGuide(hudScene, this.cameras.main, map, delivery.places, {
        // The tickets with the orders call the addresses by name.
        hasNames: true,
      });
    this.markers = delivery
      ? [delivery.places.depot, ...delivery.places.deliveries].map(
          (place) => new PlaceMarker(this, place),
        )
      : [];
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.chooseOrderWithKey(event));
    const { x, y } = worldToScreen(tileCenterToWorld(spawn.tile));
    this.cameraTarget = this.add.zone(x, y, 1, 1);
    const bounds = this.view.cameraBounds;
    this.cameraMotion = STILL_CAMERA;
    this.cameras.main
      .setBounds(bounds.x, bounds.y, bounds.width, bounds.height)
      .startFollow(this.cameraTarget, true, CAMERA_LERP, CAMERA_LERP);
    this.applyZoom();
    this.cameras.main.centerOn(x, y).preRender();
  }

  private menuActions(): OnlineMenuActions {
    return {
      changeName: (name) => (this.name = name),
      changeCode: (code) => (this.code = code),
      chooseMode: (mode) => {
        if (this.room) tell(this.room, 'mode', mode);
        else {
          this.mode = mode;
          this.showEntry();
        }
      },
      chooseMap: (id) => {
        this.stopConnecting();
        this.mapName = id;
        this.scene.restart();
      },
      join: () => this.join(),
      create: () => void this.connect(this.openRoom()),
      changeAddress: (address) => (this.address = address),
      joinGame: (game) => this.joinNearby({ game }),
      joinAddress: () => this.joinNearby({ address: this.address.trim() }),
      goBack: () => {
        this.stopConnecting();
        showCodeInAddress(undefined);
        this.code = '';
        this.scene.start(DRIVING_SCENE);
      },
      chooseVehicle: (id) => {
        saveVehicleId(id);
        if (this.room) tell(this.room, 'vehicle', id);
      },
      start: () => this.room && tell(this.room, 'start', null),
      playAgain: () => this.room && tell(this.room, 'start', null),
      backToLobby: () => this.room && tell(this.room, 'lobby', null),
      leaveRoom: () => {
        this.code = '';
        this.isLeaving = true;
        void this.room?.leave();
      },
    };
  }

  /** Goes straight to the room when the player reloaded the page or followed a link. */
  private openEntry(): void {
    this.name ||= loadPlayerName();
    if (this.venue === 'nearby') {
      this.nearbyGames = [];
      this.showEntry();
      this.stopWatching = watchNearbyGames((games) => {
        this.nearbyGames = games.map((game) => ({ ...game, name: playerName(game.name) }));
        if (!this.room) this.showEntry();
      });
      return;
    }
    const seat = rememberedSeat();
    const invitation = codeInAddress();
    this.code ||= invitation ?? '';
    this.showEntry();
    if (seat && (!invitation || seat.code === invitation)) void this.connect(this.takeSeat(seat));
  }

  private showEntry(): void {
    const { name, code, address, mode, mapName: mapId, problem, isConnecting } = this;
    const view = { name, mode, maps: listMaps(this), mapId, problem, isConnecting };
    this.menu.show(
      this.venue === 'nearby'
        ? { name: 'nearby', view: { ...view, address, games: this.nearbyGames } }
        : { name: 'entry', view: { ...view, code } },
    );
  }

  private openRoom(): Promise<GameRoom> {
    const { mode, mapName: mapId, level } = this;
    const player = this.newPlayer();
    if (this.venue === 'internet') return createRoom({ ...player, mode, mapId });
    const { maxPlayers } = listMaps(this).find(({ id }) => id === mapId)!;
    return hostNearby({ mode, mapId, level, maxPlayers }, player);
  }

  private joinNearby(target: LanTarget): void {
    if ('address' in target && !isAddress(target.address)) {
      this.problem = texts().entry.wrongAddress;
      this.showEntry();
      return;
    }
    void this.connect(joinNearby(target, this.newPlayer()));
  }

  private newPlayer(): { name: string; vehicle: VehicleId } {
    savePlayerName(this.name.trim());
    return { name: this.name, vehicle: loadVehicleId() };
  }

  private async takeSeat({ token }: Seat): Promise<GameRoom> {
    try {
      return await returnToRoom(token);
    } catch (error) {
      // While only the connection is down, the server still keeps the seat.
      const { problem } = OnlineError.from(error);
      if (problem === 'seatGone' || problem === 'noSuchRoom') forgetSeat();
      throw error;
    }
  }

  private join(): void {
    const code = parseRoomCode(this.code);
    const seat = rememberedSeat();
    if (code) {
      const player = this.newPlayer();
      void this.connect(seat?.code === code ? this.takeSeat(seat) : joinRoom(code, player));
      return;
    }
    this.problem = texts().entry.wrongCode;
    this.showEntry();
  }

  private async connect(entering: Promise<GameRoom>): Promise<void> {
    const attempt = ++this.attempt;
    this.isConnecting = true;
    this.problem = undefined;
    this.showEntry();
    try {
      const room = await entering;
      if (attempt !== this.attempt) {
        void room.leave();
        return;
      }
      this.isConnecting = false;
      this.follow(room);
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.isConnecting = false;
      this.problem = OnlineError.from(error).message;
      this.showEntry();
    }
  }

  private stopConnecting(): void {
    this.attempt++;
    this.isConnecting = false;
  }

  private follow(room: GameRoom): void {
    this.room = room;
    this.code = room.roomId;
    this.stopWatching();
    this.keepSeat(room);
    this.isCutOff = false;
    room.onStateChange((state) => {
      this.isCutOff = false;
      this.city?.receive(state, secondsNow());
    });
    room.onDrop(() => {
      this.isCutOff = true;
      this.city?.interrupt();
      this.menu.setConnected(false);
    });
    room.onReconnect(() => {
      this.menu.setConnected(true);
      // The library stores the new token only after it has told about the connection.
      queueMicrotask(() => this.keepSeat(room));
    });
    room.onLeave(() => {
      if (room === this.room) this.leave();
    });
    this.prepareInvitation(room);
    if (room.state.mapId === this.mapName) {
      this.enterCity(room);
    } else {
      this.mapName = room.state.mapId;
      this.scene.restart();
    }
  }

  /** Leads back to the room after the page is reloaded, which a room on a phone does not outlive. */
  private keepSeat({ roomId, reconnectionToken }: GameRoom): void {
    if (!reconnectionToken) return;
    showCodeInAddress(roomId);
    rememberSeat(reconnectionToken);
  }

  private prepareInvitation(room: GameRoom): void {
    this.qrImage = undefined;
    this.hostAddresses = [];
    if (this.venue === 'nearby') void this.watchAddresses(room);
    else
      void drawQrCode(linkToRoom(room.roomId, pageForFriends())).then(
        (image) => (this.qrImage = image),
      );
  }

  /** They change when the host turns the hotspot on only now. */
  private async watchAddresses(room: GameRoom): Promise<void> {
    while (this.room === room && room.state.hostId === room.sessionId) {
      this.hostAddresses = await myAddresses();
      await new Promise((resolve) => setTimeout(resolve, ADDRESS_CHECK_MS));
    }
  }

  private enterCity(room: GameRoom): void {
    this.city = new OnlineCity(this.level, room.sessionId);
    this.city.receive(room.state, secondsNow());
    this.notices = new Notices();
  }

  private leave(): void {
    const hasLostConnection = !this.isLeaving;
    this.isLeaving = false;
    forgetSeat();
    this.room = undefined;
    this.city = undefined;
    this.problem = hasLostConnection ? new OnlineError('lost').message : undefined;
    showCodeInAddress(undefined);
    this.menu.setConnected(true);
    this.scene.restart();
  }

  /** Phaser swallows the arrows and space wherever they are pressed, so the menus need them back. */
  private handControlsTo(isMenuOpen: boolean): void {
    this.isMenuOpen = isMenuOpen;
    const keyboard = this.input.keyboard!;
    keyboard.resetKeys();
    keyboard.enabled = !isMenuOpen;
    if (isMenuOpen) keyboard.disableGlobalCapture();
    else keyboard.enableGlobalCapture();
    this.touchControls.setVisible(!isMenuOpen);
    this.speedHud.setSpeedVisible(!this.touchControls.pads);
    this.scene.setVisible(!isMenuOpen, HudScene.KEY);
  }

  update(): void {
    const now = secondsNow();
    const dt = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (this.room) this.menu.show(this.screenOf(this.room));
    const isInMatch = this.room !== undefined && this.room.state.phase !== 'lobby';
    const frame = isInMatch ? this.playFrame(this.room!, now, dt) : undefined;
    const me = this.room?.state.players.get(this.room.sessionId);
    const myCar = this.room && frame?.players.get(this.room.sessionId);
    this.drawCity(frame, myCar ?? this.parkedCar(), parseVehicleId(me?.vehicle), dt);
    if (frame && me && myCar) {
      this.drawMatch(this.room!, me, myCar, now, dt);
      this.playSounds(this.room!.state, me, myCar, frame, dt);
    } else {
      this.hideMatch();
      this.sounds.silence();
    }
  }

  private playSounds(
    state: RoomState,
    me: PlayerState,
    car: CarState,
    { props }: CityFrame,
    dt: number,
  ): void {
    this.sounds.update(
      {
        round: state.round,
        isRunning: !this.isCutOff,
        car,
        vehicle: VEHICLES[parseVehicleId(me.vehicle)],
        input: this.readInput(car),
        isOnRoad: this.level.map.speedLimitAt(car.position) === undefined,
        // The car moves on in whole steps, so it may be one step further than the time between frames.
        carSeconds: dt + TICK_SECONDS,
        props,
        // The server does not tell how long the traffic has been waiting.
        drivers: [],
        progress: progressIn(state, me),
      },
      dt,
    );
  }

  private screenOf(room: GameRoom): OnlineScreen {
    const { state, sessionId } = room;
    switch (state.phase) {
      case 'lobby':
        return {
          name: 'lobby',
          view: {
            invitation: this.invitationTo(room),
            players: lobbyPlayers(state, sessionId),
            maxPlayers: state.maxPlayers,
            mode: modeOf(state),
            mapName: listMaps(this).find(({ id }) => id === state.mapId)?.name ?? state.mapId,
          },
        };
      case 'finished':
        return { name: 'result', view: matchResult(state, sessionId) };
      default:
        return { name: 'match' };
    }
  }

  private invitationTo({ state, roomId }: GameRoom): Invitation {
    if (this.venue === 'nearby') {
      const hostName = playerName(state.players.get(state.hostId)?.name ?? '');
      return { type: 'nearby', hostName, addresses: this.hostAddresses };
    }
    const link = linkToRoom(roomId, pageForFriends());
    return { type: 'code', code: roomId, link, qrImage: this.qrImage };
  }

  private playFrame(room: GameRoom, now: number, dt: number): CityFrame | undefined {
    const myCar = this.crewView.cars.get(room.sessionId);
    for (const { seq, input } of this.city!.drive(this.readInput(myCar), dt)) {
      tell(room, 'input', { seq, bits: encodeInput(input) });
    }
    return this.city!.frame(now, dt);
  }

  private readInput(car: CarState | undefined): CarInput {
    if (this.isMenuOpen || !car) return HANDS_OFF;
    return combineInputs(readKeys(this.cursors), this.touchControls.readInput(car));
  }

  private chooseOrderWithKey({ code, repeat }: KeyboardEvent): void {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (!digit || repeat || !this.room) return;
    const { state, sessionId } = this.room;
    const order = ordersIn(state, this.level.delivery!.places, sessionId)[Number(digit) - 1];
    if (order) this.chooseOrder(order.orderId);
  }

  private chooseOrder(orderId: string): void {
    if (!this.room || this.isMenuOpen) return;
    const claim = claimAfterChoosing(this.room.state, orderId, this.room.sessionId);
    if (claim !== undefined) tell(this.room, 'claim', claim);
  }

  private crewGuidance({ state, sessionId }: GameRoom): CrewGuidance {
    const crew = crewIn(state, sessionId);
    return {
      myColour: crew.find(({ isMe }) => isMe)?.colour,
      claims: claimsIn(state, crew),
      friends: crew.flatMap(({ id, colour, initial, isMe }) => {
        const car = this.crewView.cars.get(id);
        return car && !isMe ? [{ id, colour, initial, car }] : [];
      }),
    };
  }

  private drawCity(
    frame: CityFrame | undefined,
    myCar: CarState,
    vehicle: VehicleId,
    dt: number,
  ): void {
    this.loadVehiclesInUse();
    this.followCar(myCar.position, frame ? myCar : undefined, dt);
    const { worldView } = this.cameras.main;
    const silhouette = carSilhouette(myCar, VEHICLES[vehicle].spec);
    this.view.update(worldView, silhouette, dt);
    this.crewView.update(this.room, frame?.players ?? new Map());
    this.trafficView.update(frame?.vehicles ?? [], worldView, silhouette);
    if (frame) this.propsView.update(frame.props, worldView, silhouette, dt);
  }

  private drawMatch(
    room: GameRoom,
    me: PlayerState,
    myCar: CarState,
    now: number,
    dt: number,
  ): void {
    const { state, sessionId } = room;
    const { places } = this.level.delivery!;
    const { pads } = this.touchControls;
    const layout = layoutMatchHud(this.scale, pads, safeArea(), this.matchHud.cornerSize);
    const targets = targetsOf(state, me, places);
    for (const marker of this.markers) {
      const isTarget = targets.includes(marker.place);
      const status = marker.place === places.depot ? 'depot' : 'address';
      marker.show(isTarget ? status : 'idle');
    }
    this.guide?.show(targets, myCar, this.settings, layout, dt, this.crewGuidance(room));
    this.serviceBar.show(serviceOf(me), myCar);
    this.speedHud.showSpeed(myCar.speed);
    if (state.phase === 'finished') {
      this.matchHud.hide();
      return;
    }
    const objective = objectiveOf(state, me, places, myCar.position);
    this.matchHud.show(
      {
        countdown: state.phase === 'countdown' ? state.secondsUntilStart : undefined,
        secondsLeft: state.secondsLeft,
        orders: ordersIn(state, places, sessionId),
        canClaim: modeOf(state) === 'coop',
        scores: scoresIn(state, sessionId),
        friends: friendsIn(state, sessionId),
        parcelsOnBoard: me.parcelsOnBoard,
        parcelCapacity: VEHICLES[parseVehicleId(me.vehicle)].parcelCapacity,
        objective: pads ? (this.briefObjective.show(objective, dt) ?? '') : objective,
        notice: this.notices.current(state, me, now),
      },
      layout,
    );
  }

  private hideMatch(): void {
    this.matchHud.hide();
    this.guide?.hide();
    this.serviceBar.show(undefined, this.parkedCar());
    for (const marker of this.markers) marker.show('idle');
  }

  private parkedCar(): CarState {
    const { tile, heading } = this.level.spawn;
    return createCar(tileCenterToWorld(tile), heading);
  }

  private followCar(position: Vec2, moving: CarState | undefined, dt: number): void {
    const camera = this.cameras.main;
    if (moving) {
      const { worldView } = camera;
      this.cameraMotion = stepCameraMotion(
        this.cameraMotion,
        moving,
        DEFAULT_GAME_TUNING,
        worldView,
        dt,
      );
    } else {
      this.cameraMotion = STILL_CAMERA;
    }
    this.applyZoom();
    const { lead } = this.cameraMotion;
    camera.setFollowOffset(-lead.x, -lead.y);
    const { x, y } = worldToScreen(position);
    const hasJumped =
      Phaser.Math.Distance.Between(this.cameraTarget.x, this.cameraTarget.y, x, y) > JUMP_DISTANCE;
    this.cameraTarget.setPosition(x, y);
    if (hasJumped) camera.centerOn(x + lead.x, y + lead.y);
  }

  private applyZoom(): void {
    const fittingZoom = zoomToFit(this.scale);
    const standingZoom = DRIVING_ZOOM / DEFAULT_GAME_TUNING.cameraHeight;
    this.cameras.main.setZoom(standingZoom * fittingZoom * this.cameraMotion.zoomFactor);
  }

  /** Only cars that someone has chosen, as there may be many more to choose from than there are players. */
  private loadVehiclesInUse(): void {
    if (!this.room || this.load.isLoading()) return;
    const used = new Set([...this.room.state.players.values()].map(({ vehicle }) => vehicle));
    const missing = VEHICLE_IDS.filter((id) => used.has(id) && !isModelLoaded(this, id));
    for (const id of missing) preloadModel(this, id);
    if (missing.length > 0) this.load.start();
  }
}

const secondsNow = () => performance.now() / 1000;

const isAddress = (typed: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(typed);
