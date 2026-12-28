import Capacitor
import Network
import UIKit

/// Connects phones in one Wi-Fi network without the internet. See `src/lan/lanPlugin.ts`.
@objc(LanPlugin)
public class LanPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LanPlugin"
    public let jsName = "Lan"
    public let pluginMethods: [CAPPluginMethod] = [
        "host", "stopHosting", "getAddresses", "startSearch", "stopSearch", "connect", "send", "close",
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private static let service = "_rattletown._tcp"
    private static let port: NWEndpoint.Port = 25670
    private static let connectSeconds = 8.0
    private static let retrySeconds = 1.0

    /// Everything below is touched only on this queue.
    private let queue = DispatchQueue(label: "lan")
    private var listener: NWListener?
    private var hostedName: String?
    private var browser: NWBrowser?
    private var games: [String: NWEndpoint] = [:]
    private var connections: [String: NWConnection] = [:]

    override public func load() {
        // The system closes the listener of an app that waits in the background.
        NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil
        ) { [weak self] _ in
            self?.queue.async { self?.listenAnew() }
        }
    }

    // MARK: Hosting

    @objc func host(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        queue.async {
            self.hostedName = name
            self.listen(as: name) { error in
                if let error {
                    self.stopListening()
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve()
                }
            }
        }
    }

    @objc func stopHosting(_ call: CAPPluginCall) {
        queue.async {
            self.stopListening()
            call.resolve()
        }
    }

    private func stopListening() {
        hostedName = nil
        listener?.cancel()
        listener = nil
    }

    private func listenAnew() {
        guard let name = hostedName else { return }
        let start = { [weak self] in
            guard let self, self.hostedName == name else { return }
            self.listen(as: name) { error in
                guard error != nil else { return }
                self.queue.asyncAfter(deadline: .now() + Self.retrySeconds) { self.listenAnew() }
            }
        }
        guard let old = listener else { return start() }
        listener = nil
        // The port is free only after the old listener has gone.
        old.stateUpdateHandler = { state in
            if case .cancelled = state { start() }
        }
        old.cancel()
    }

    private func listen(as name: String, then done: @escaping (Error?) -> Void) {
        listener?.cancel()
        var isDone = false
        let finish = { (error: Error?) in
            guard !isDone else { return }
            isDone = true
            done(error)
        }
        do {
            let listener = try NWListener(using: .prompt, on: Self.port)
            listener.service = NWListener.Service(name: name, type: Self.service)
            listener.newConnectionHandler = { [weak self] connection in
                self?.accept(connection)
            }
            listener.stateUpdateHandler = { state in
                switch state {
                case .ready: finish(nil)
                case .failed(let error), .waiting(let error): finish(error)
                default: break
                }
            }
            listener.start(queue: queue)
            self.listener = listener
        } catch {
            finish(error)
        }
    }

    private func accept(_ connection: NWConnection) {
        let id = UUID().uuidString
        connections[id] = connection
        connection.stateUpdateHandler = { [weak self] state in
            switch state {
            case .ready:
                self?.notifyListeners("opened", data: ["connection": id])
                self?.receive(from: connection, id: id)
            case .failed: self?.drop(id)
            default: break
            }
        }
        connection.start(queue: queue)
    }

    // MARK: Finding games

    @objc func startSearch(_ call: CAPPluginCall) {
        queue.async {
            self.browser?.cancel()
            let browser = NWBrowser(for: .bonjour(type: Self.service, domain: nil), using: .prompt)
            browser.browseResultsChangedHandler = { [weak self] results, _ in
                self?.show(results)
            }
            browser.start(queue: self.queue)
            self.browser = browser
            call.resolve()
        }
    }

    @objc func stopSearch(_ call: CAPPluginCall) {
        queue.async {
            self.browser?.cancel()
            self.browser = nil
            call.resolve()
        }
    }

    private func show(_ results: Set<NWBrowser.Result>) {
        games = [:]
        for result in results {
            if case .service(let name, _, _, _) = result.endpoint { games[name] = result.endpoint }
        }
        let found = games.keys.sorted().map { ["id": $0, "name": $0] }
        notifyListeners("games", data: ["games": found])
    }

    // MARK: Connections

    @objc func connect(_ call: CAPPluginCall) {
        let game = call.getString("game")
        let address = call.getString("address")
        queue.async {
            let endpoint = game.flatMap { self.games[$0] }
                ?? address.map { .hostPort(host: NWEndpoint.Host($0), port: Self.port) }
            guard let endpoint else { return call.reject("Unknown game") }
            self.open(NWConnection(to: endpoint, using: .prompt), for: call)
        }
    }

    private func open(_ connection: NWConnection, for call: CAPPluginCall) {
        let id = UUID().uuidString
        var isAnswered = false
        let fail = { [weak self] (reason: String) in
            guard !isAnswered else { return }
            isAnswered = true
            self?.connections[id] = nil
            connection.cancel()
            call.reject(reason)
        }
        connections[id] = connection
        connection.stateUpdateHandler = { [weak self] state in
            switch state {
            case .ready:
                guard !isAnswered else { return }
                isAnswered = true
                call.resolve(["connection": id])
                self?.receive(from: connection, id: id)
            case .failed(let error):
                if isAnswered { self?.drop(id) } else { fail(error.localizedDescription) }
            default: break
            }
        }
        connection.start(queue: queue)
        queue.asyncAfter(deadline: .now() + Self.connectSeconds) { fail("Nobody answers") }
    }

    @objc func send(_ call: CAPPluginCall) {
        let id = call.getString("connection") ?? ""
        let text = Data((call.getString("text") ?? "").utf8)
        queue.async {
            guard let connection = self.connections[id] else { return call.reject("Closed") }
            connection.send(content: LanFrame.encode(text), completion: .contentProcessed { error in
                if let error { call.reject(error.localizedDescription) } else { call.resolve() }
            })
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        let id = call.getString("connection") ?? ""
        queue.async {
            self.connections.removeValue(forKey: id)?.cancel()
            call.resolve()
        }
    }

    private func receive(from connection: NWConnection, id: String) {
        read(LanFrame.headerLength, from: connection, id: id) { [weak self] header in
            guard let length = LanFrame.decodeLength(header) else { return self?.drop(id) ?? () }
            self?.read(length, from: connection, id: id) { body in
                self?.notifyListeners(
                    "message", data: ["connection": id, "text": String(decoding: body, as: UTF8.self)])
                self?.receive(from: connection, id: id)
            }
        }
    }

    private func read(
        _ length: Int, from connection: NWConnection, id: String, then use: @escaping (Data) -> Void
    ) {
        connection.receive(minimumIncompleteLength: length, maximumLength: length) { [weak self] data, _, _, _ in
            guard let data, data.count == length else { return self?.drop(id) ?? () }
            use(data)
        }
    }

    /// Tells the game about a connection that it has not closed itself.
    private func drop(_ id: String) {
        guard let connection = connections.removeValue(forKey: id) else { return }
        connection.cancel()
        notifyListeners("closed", data: ["connection": id])
    }

    // MARK: Addresses

    @objc func getAddresses(_ call: CAPPluginCall) {
        call.resolve(["addresses": Self.localAddresses()])
    }

    /// IPv4 addresses in Wi-Fi (`en…`) and in this phone's own hotspot (`bridge…`).
    private static func localAddresses() -> [String] {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0 else { return [] }
        defer { freeifaddrs(first) }
        return sequence(first: first, next: { $0?.pointee.ifa_next }).compactMap { item in
            guard let interface = item?.pointee, let address = interface.ifa_addr,
                address.pointee.sa_family == UInt8(AF_INET)
            else { return nil }
            let name = String(cString: interface.ifa_name)
            guard name.hasPrefix("en") || name.hasPrefix("bridge") else { return nil }
            var text = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            let length = socklen_t(address.pointee.sa_len)
            guard getnameinfo(address, length, &text, socklen_t(text.count), nil, 0, NI_NUMERICHOST) == 0
            else { return nil }
            let found = String(cString: text)
            // Given by the phone itself where there is no network.
            return found.hasPrefix("169.254.") ? nil : found
        }
    }
}

/// Messages on the wire: their length in four bytes, most significant first, then UTF-8 text.
private enum LanFrame {
    static let headerLength = 4
    private static let maxLength = 1 << 20

    static func encode(_ body: Data) -> Data {
        withUnsafeBytes(of: UInt32(body.count).bigEndian) { Data($0) } + body
    }

    static func decodeLength(_ header: Data) -> Int? {
        let length = header.reduce(0) { $0 << 8 | Int($1) }
        return (1...maxLength).contains(length) ? length : nil
    }
}

extension NWParameters {
    /// TCP that sends each message at once instead of collecting them.
    fileprivate static var prompt: NWParameters {
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        let parameters = NWParameters(tls: nil, tcp: tcp)
        parameters.allowLocalEndpointReuse = true
        return parameters
    }
}
