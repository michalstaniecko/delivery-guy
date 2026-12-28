package com.rattletown.app;

import android.Manifest;
import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Connects phones in one Wi-Fi network without the internet. See `src/lan/lanPlugin.ts`. */
@CapacitorPlugin(
    name = "Lan",
    permissions = @Permission(alias = LanPlugin.LOCAL_NETWORK, strings = { LanPlugin.LOCAL_NETWORK_PERMISSION })
)
public class LanPlugin extends Plugin {

    static final String LOCAL_NETWORK = "localNetwork";
    static final String LOCAL_NETWORK_PERMISSION = "android.permission.ACCESS_LOCAL_NETWORK";
    /** Android 17, the first one that asks the player before the app may reach other phones. */
    private static final int FIRST_SDK_WITH_PERMISSION = 37;

    private static final String SERVICE = "_rattletown._tcp";
    private static final int PORT = 25670;
    private static final int CONNECT_MILLISECONDS = 8000;
    /** Wi-Fi and this phone's own hotspot, under the names that makers of phones give them. */
    private static final Pattern WIFI = Pattern.compile("(wlan|swlan|ap|softap|wifi|eth|p2p).*");

    private final ExecutorService workers = Executors.newCachedThreadPool();
    private final Map<String, LanConnection> connections = new ConcurrentHashMap<>();
    private final Map<String, NsdServiceInfo> games = new ConcurrentSkipListMap<>();
    private NsdManager nsd;
    private ServerSocket server;
    private NsdManager.RegistrationListener registration;
    private NsdManager.DiscoveryListener discovery;

    @Override
    public void load() {
        nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
    }

    @Override
    protected void handleOnDestroy() {
        stopHosting();
        stopSearch();
        for (String id : connections.keySet()) hangUp(id);
        workers.shutdownNow();
    }

    // Hosting

    @PluginMethod
    public void host(PluginCall call) {
        if (needsPermission()) {
            requestPermissionForAlias(LOCAL_NETWORK, call, "hostWhenAllowed");
            return;
        }
        workers.execute(() -> {
            try {
                startHosting(call.getString("name", ""));
                call.resolve();
            } catch (IOException error) {
                call.reject(error.getMessage(), error);
            }
        });
    }

    @PermissionCallback
    private void hostWhenAllowed(PluginCall call) {
        if (needsPermission()) call.reject("Not allowed to reach the local network");
        else host(call);
    }

    @PluginMethod
    public void stopHosting(PluginCall call) {
        stopHosting();
        call.resolve();
    }

    private synchronized void startHosting(String name) throws IOException {
        stopHosting();
        ServerSocket opened = new ServerSocket();
        opened.setReuseAddress(true);
        opened.bind(new InetSocketAddress(PORT));
        server = opened;
        workers.execute(() -> acceptGuests(opened));
        announce(name);
    }

    private synchronized void stopHosting() {
        if (registration != null) nsd.unregisterService(registration);
        registration = null;
        closeQuietly(server);
        server = null;
    }

    private void acceptGuests(ServerSocket from) {
        while (!from.isClosed()) {
            try {
                String id = keep(new LanConnection(from.accept()));
                notifyListeners("opened", new JSObject().put("connection", id));
                listenTo(id);
            } catch (IOException error) {
                // Closed by the host, or a guest gave up while connecting.
            }
        }
    }

    private void announce(String name) {
        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceName(name);
        info.setServiceType(SERVICE);
        info.setPort(PORT);
        registration = new Registration();
        nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, registration);
    }

    // Finding games

    @PluginMethod
    public void startSearch(PluginCall call) {
        if (needsPermission()) {
            requestPermissionForAlias(LOCAL_NETWORK, call, "searchWhenAllowed");
            return;
        }
        startSearch();
        call.resolve();
    }

    @PermissionCallback
    private void searchWhenAllowed(PluginCall call) {
        if (needsPermission()) call.reject("Not allowed to reach the local network");
        else startSearch(call);
    }

    @PluginMethod
    public void stopSearch(PluginCall call) {
        stopSearch();
        call.resolve();
    }

    private synchronized void startSearch() {
        stopSearch();
        discovery = new Discovery();
        nsd.discoverServices(SERVICE, NsdManager.PROTOCOL_DNS_SD, discovery);
    }

    private synchronized void stopSearch() {
        if (discovery != null) nsd.stopServiceDiscovery(discovery);
        discovery = null;
        games.clear();
    }

    private void showGames() {
        JSArray found = new JSArray();
        for (String name : games.keySet()) found.put(new JSObject().put("id", name).put("name", name));
        notifyListeners("games", new JSObject().put("games", found));
    }

    // Connections

    @PluginMethod
    public void connect(PluginCall call) {
        if (needsPermission()) {
            requestPermissionForAlias(LOCAL_NETWORK, call, "connectWhenAllowed");
            return;
        }
        String address = call.getString("address");
        if (address != null) {
            workers.execute(() -> connectTo(address, PORT, call));
            return;
        }
        NsdServiceInfo game = games.get(call.getString("game", ""));
        if (game == null) call.reject("Unknown game");
        else nsd.resolveService(game, new Resolution(call));
    }

    @PermissionCallback
    private void connectWhenAllowed(PluginCall call) {
        if (needsPermission()) call.reject("Not allowed to reach the local network");
        else connect(call);
    }

    private void connectTo(String address, int port, PluginCall call) {
        Socket socket = new Socket();
        try {
            socket.connect(new InetSocketAddress(address, port), CONNECT_MILLISECONDS);
            String id = keep(new LanConnection(socket));
            call.resolve(new JSObject().put("connection", id));
            listenTo(id);
        } catch (IOException error) {
            closeQuietly(socket);
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void send(PluginCall call) {
        LanConnection connection = connections.get(call.getString("connection", ""));
        if (connection == null) {
            call.reject("Closed");
            return;
        }
        String text = call.getString("text", "");
        connection.send(
            text,
            (error) -> {
                if (error == null) call.resolve();
                else call.reject(error.getMessage(), error);
            }
        );
    }

    @PluginMethod
    public void close(PluginCall call) {
        hangUp(call.getString("connection", ""));
        call.resolve();
    }

    private String keep(LanConnection connection) {
        String id = UUID.randomUUID().toString();
        connections.put(id, connection);
        return id;
    }

    private void listenTo(String id) {
        LanConnection connection = connections.get(id);
        if (connection == null) return;
        workers.execute(() -> {
            try {
                while (true) {
                    String text = connection.receive();
                    notifyListeners("message", new JSObject().put("connection", id).put("text", text));
                }
            } catch (IOException error) {
                // Told only when the game has not closed the connection itself.
                if (hangUp(id)) notifyListeners("closed", new JSObject().put("connection", id));
            }
        });
    }

    private boolean hangUp(String id) {
        LanConnection connection = connections.remove(id);
        if (connection != null) connection.close();
        return connection != null;
    }

    // Addresses

    @PluginMethod
    public void getAddresses(PluginCall call) {
        try {
            call.resolve(new JSObject().put("addresses", new JSArray(localAddresses())));
        } catch (SocketException error) {
            call.reject(error.getMessage(), error);
        }
    }

    private static List<String> localAddresses() throws SocketException {
        List<String> found = new ArrayList<>();
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || !WIFI.matcher(network.getName()).matches()) continue;
            for (InetAddress address : Collections.list(network.getInetAddresses())) {
                if (address instanceof Inet4Address && !address.isLinkLocalAddress()) found.add(address.getHostAddress());
            }
        }
        return found;
    }

    private boolean needsPermission() {
        return Build.VERSION.SDK_INT >= FIRST_SDK_WITH_PERMISSION && getPermissionState(LOCAL_NETWORK) != PermissionState.GRANTED;
    }

    private static void closeQuietly(java.io.Closeable resource) {
        try {
            if (resource != null) resource.close();
        } catch (IOException error) {
            // There is nothing left to do with it.
        }
    }

    /** Guests can still type the address when the game could not be announced. */
    private static class Registration implements NsdManager.RegistrationListener {

        @Override
        public void onRegistrationFailed(NsdServiceInfo info, int error) {}

        @Override
        public void onUnregistrationFailed(NsdServiceInfo info, int error) {}

        @Override
        public void onServiceRegistered(NsdServiceInfo info) {}

        @Override
        public void onServiceUnregistered(NsdServiceInfo info) {}
    }

    private class Discovery implements NsdManager.DiscoveryListener {

        @Override
        public void onServiceFound(NsdServiceInfo info) {
            games.put(info.getServiceName(), info);
            showGames();
        }

        @Override
        public void onServiceLost(NsdServiceInfo info) {
            games.remove(info.getServiceName());
            showGames();
        }

        @Override
        public void onDiscoveryStarted(String type) {}

        @Override
        public void onDiscoveryStopped(String type) {}

        @Override
        public void onStartDiscoveryFailed(String type, int error) {}

        @Override
        public void onStopDiscoveryFailed(String type, int error) {}
    }

    private class Resolution implements NsdManager.ResolveListener {

        private final PluginCall call;

        Resolution(PluginCall call) {
            this.call = call;
        }

        @Override
        public void onServiceResolved(NsdServiceInfo info) {
            workers.execute(() -> connectTo(info.getHost().getHostAddress(), info.getPort(), call));
        }

        @Override
        public void onResolveFailed(NsdServiceInfo info, int error) {
            call.reject("The game did not answer (" + error + ")");
        }
    }
}
