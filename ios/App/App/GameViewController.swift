import Capacitor
import UIKit

class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LanPlugin())
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        // Nobody touches the screen often enough in a lobby or while watching a friend.
        UIApplication.shared.isIdleTimerDisabled = true
    }

    /// The thumbs rest near the edges, so the system waits for a second swipe.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
}
