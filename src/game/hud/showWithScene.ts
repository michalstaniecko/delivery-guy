import Phaser from 'phaser';

/** Puts an element over the game that hides and goes together with the HUD, which lives in `scene`. */
export function showWithScene(
  scene: Phaser.Scene,
  element: HTMLElement,
  isShown: () => boolean,
): void {
  element.hidden = true;
  document.body.append(element);
  const followScene = () => (element.hidden = !isShown() || !scene.sys.isVisible());
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, followScene);
  scene.add.zone(0, 0, 1, 1).once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, followScene);
    element.remove();
  });
}
