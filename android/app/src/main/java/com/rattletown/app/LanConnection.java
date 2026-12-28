package com.rattletown.app;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/** Messages on the wire: their length in four bytes, most significant first, then UTF-8 text. */
class LanConnection {

    interface Sent {
        /** The error is null when the message went out. */
        void done(IOException error);
    }

    private static final int MAX_LENGTH = 1 << 20;

    private final Socket socket;
    private final DataInputStream input;
    private final DataOutputStream output;
    /** Keeps the order of messages, and a slow guest away from the others. */
    private final ExecutorService sender = Executors.newSingleThreadExecutor();

    LanConnection(Socket socket) throws IOException {
        this.socket = socket;
        socket.setTcpNoDelay(true);
        input = new DataInputStream(new BufferedInputStream(socket.getInputStream()));
        output = new DataOutputStream(new BufferedOutputStream(socket.getOutputStream()));
    }

    void send(String text, Sent sent) {
        try {
            sender.execute(() -> sent.done(write(text)));
        } catch (RejectedExecutionException error) {
            sent.done(new IOException("Closed", error));
        }
    }

    private IOException write(String text) {
        try {
            byte[] body = text.getBytes(StandardCharsets.UTF_8);
            output.writeInt(body.length);
            output.write(body);
            output.flush();
            return null;
        } catch (IOException error) {
            return error;
        }
    }

    /** Waits for the next message. */
    String receive() throws IOException {
        int length = input.readInt();
        if (length < 1 || length > MAX_LENGTH) throw new IOException("Not a message of the game");
        byte[] body = new byte[length];
        input.readFully(body);
        return new String(body, StandardCharsets.UTF_8);
    }

    void close() {
        sender.shutdown();
        try {
            socket.close();
        } catch (IOException error) {
            // It is closed one way or another.
        }
    }
}
