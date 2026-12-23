package app.blackwatch.game;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * Friend rooms on one Wi-Fi or hotspot. The host answers a small broadcast question, so friends can
 * find it, and then exchanges lines of text with up to three of them over TCP. Nothing leaves the
 * local network. The host sees each friend as a number from 1 to 3.
 */
public class Link {
    public interface Listener { void on(String kind, String data); }

    static final int TCP_PORT = 47933, UDP_PORT = 47934, MAX_LINE = 65536, FRIENDS = 3;
    private static final String ASK = "BLACKWATCH?1", ANSWER = "BLACKWATCH!1 ";

    private final Listener out;
    private Session now; // everything that belongs to the current room; replaced on stop()

    public Link(Listener out) { this.out = out; }

    private static class Peer {
        final Socket socket;
        final BlockingQueue<String> queue = new LinkedBlockingQueue<>(400);
        volatile boolean over;
        Peer(Socket s) { socket = s; }
        void end() { over = true; quietly(socket); queue.clear(); queue.offer(""); }
    }

    private class Session {
        final List<AutoCloseable> open = new ArrayList<>();
        final Peer[] peers = new Peer[FRIENDS + 1]; // the host uses 1 to 3, a guest uses 0
        final boolean host;
        boolean over;
        Session(boolean host) { this.host = host; }

        synchronized <T extends AutoCloseable> T keep(T c) throws IOException {
            if (over) { quietly(c); throw new IOException("stopped"); }
            open.add(c);
            return c;
        }
        synchronized boolean over() { return over; }
        /** A free seat for this friend, or -1. */
        synchronized int seat(Peer p) {
            if (over) return -1;
            for (int i = host ? 1 : 0; i < (host ? peers.length : 1); i++) if (peers[i] == null) { peers[i] = p; return i; }
            return -1;
        }
        synchronized void free(int i) { peers[i] = null; }
        synchronized boolean full() { if (!host) return peers[0] != null; for (int i = 1; i < peers.length; i++) if (peers[i] == null) return false; return true; }
        synchronized void send(int to, String line) {
            for (int i = 0; i < peers.length; i++) if (peers[i] != null && (to < 0 || to == i || !host)) peers[i].queue.offer(line);
        }
        void end() {
            List<AutoCloseable> all;
            synchronized (this) {
                over = true;
                all = new ArrayList<>(open);
                open.clear();
                for (Peer p : peers) if (p != null) p.end();
            }
            for (AutoCloseable c : all) quietly(c);
        }
        void tell(String kind, String data) { if (!over()) out.on(kind, data); }
    }

    private static void quietly(AutoCloseable c) { try { c.close(); } catch (Exception ignored) { } }

    private static void run(String name, Runnable r) {
        Thread t = new Thread(r, "link-" + name);
        t.setDaemon(true);
        t.start();
    }

    private synchronized Session fresh(boolean host) {
        if (now != null) now.end();
        return now = new Session(host);
    }

    public synchronized void stop() { if (now != null) now.end(); now = null; }

    /** to: one friend's number, or -1 for everyone. */
    public synchronized void send(int to, String line) {
        if (now != null && line.length() < MAX_LINE && line.indexOf('\n') < 0) now.send(to, line);
    }

    public void host(String name) {
        Session s = fresh(true);
        run("host", () -> {
            try {
                ServerSocket server = s.keep(new ServerSocket());
                server.setReuseAddress(true);
                server.bind(new InetSocketAddress(TCP_PORT), 4);
                run("answer", () -> answer(s, name));
                s.tell("hosting", String.join(" ", addresses()));
                while (!s.over()) {
                    Socket friend = server.accept();
                    Peer p = new Peer(friend);
                    int seat = s.seat(p);
                    if (seat < 0) quietly(friend); // the room is full
                    else run("friend", () -> talk(s, p, seat));
                }
            } catch (IOException e) { s.tell("failed", ""); }
        });
    }

    private void answer(Session s, String name) {
        try {
            DatagramSocket udp = s.keep(new DatagramSocket(null));
            udp.setReuseAddress(true);
            udp.bind(new InetSocketAddress(UDP_PORT));
            byte[] buf = new byte[64], reply = (ANSWER + name).getBytes(StandardCharsets.UTF_8);
            while (!s.over()) {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                udp.receive(p);
                if (!s.full() && text(p).equals(ASK)) {
                    try { udp.send(new DatagramPacket(reply, reply.length, p.getSocketAddress())); } catch (IOException ignored) { }
                }
            }
        } catch (IOException ignored) { } // typing the address still works
    }

    public void search() {
        Session s = fresh(false);
        run("search", () -> {
            try {
                DatagramSocket udp = s.keep(new DatagramSocket());
                udp.setBroadcast(true);
                udp.setSoTimeout(300);
                byte[] buf = new byte[128], ask = ASK.getBytes(StandardCharsets.UTF_8);
                while (!s.over() && !s.full()) {
                    for (InetAddress a : askList()) {
                        try { udp.send(new DatagramPacket(ask, ask.length, a, UDP_PORT)); } catch (IOException ignored) { }
                    }
                    long until = System.nanoTime() + 1_000_000_000L;
                    while (System.nanoTime() < until && !s.over()) {
                        try {
                            DatagramPacket p = new DatagramPacket(buf, buf.length);
                            udp.receive(p);
                            String t = text(p);
                            if (t.startsWith(ANSWER)) s.tell("found", p.getAddress().getHostAddress() + " " + t.substring(ANSWER.length()));
                        } catch (SocketTimeoutException ignored) { }
                    }
                }
            } catch (IOException ignored) { }
        });
    }

    /** Call after search(). */
    public void join(String ip) {
        Session s;
        synchronized (this) { if (now == null) now = new Session(false); s = now; }
        run("join", () -> {
            Socket socket = new Socket();
            try {
                s.keep(socket);
                socket.connect(new InetSocketAddress(ip, TCP_PORT), 4000);
            } catch (IOException | IllegalArgumentException e) { quietly(socket); s.tell("failed", ""); return; }
            Peer p = new Peer(socket);
            if (s.seat(p) == 0) talk(s, p, 0); else quietly(socket);
        });
    }

    private void talk(Session s, Peer p, int seat) {
        try {
            p.socket.setTcpNoDelay(true); // send every message at once
            InputStream in = new BufferedInputStream(p.socket.getInputStream());
            OutputStream to = p.socket.getOutputStream();
            run("write", () -> {
                try {
                    while (!p.over) {
                        String m = p.queue.take();
                        if (!m.isEmpty()) to.write((m + "\n").getBytes(StandardCharsets.UTF_8));
                    }
                } catch (IOException | InterruptedException e) { quietly(p.socket); }
            });
            if (!s.host) s.tell("open", "");
            ByteArrayOutputStream line = new ByteArrayOutputStream();
            for (int b; (b = in.read()) >= 0; ) {
                if (b == '\n') {
                    String m = new String(line.toByteArray(), StandardCharsets.UTF_8);
                    s.tell("msg", s.host ? seat + "|" + m : m);
                    line.reset();
                } else if (line.size() >= MAX_LINE) break; // not our game
                else line.write(b);
            }
        } catch (IOException ignored) { }
        p.end();
        s.free(seat);
        if (s.host) s.tell("left", String.valueOf(seat));
        else { s.tell("closed", ""); s.end(); }
    }

    private static String text(DatagramPacket p) { return new String(p.getData(), p.getOffset(), p.getLength(), StandardCharsets.UTF_8); }

    /** Wi-Fi and hotspot addresses, without mobile data and VPNs. */
    private static List<InterfaceAddress> locals() {
        List<InterfaceAddress> list = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback() || n.isPointToPoint() || n.getName().matches("(rmnet|ccmni|tun|dummy|v4-).*")) continue;
                for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address) list.add(a);
            }
        } catch (IOException ignored) { }
        return list;
    }

    static List<String> addresses() {
        List<String> l = new ArrayList<>();
        for (InterfaceAddress a : locals()) l.add(a.getAddress().getHostAddress());
        return l;
    }

    private static List<InetAddress> askList() {
        List<InetAddress> l = new ArrayList<>();
        for (InterfaceAddress a : locals()) {
            if (a.getBroadcast() != null) l.add(a.getBroadcast());
            byte[] b = a.getAddress().getAddress();
            b[3] = 1; // a phone that shares its hotspot is often .1
            try { l.add(InetAddress.getByAddress(b)); } catch (IOException ignored) { }
        }
        try { l.add(InetAddress.getByName("255.255.255.255")); } catch (IOException ignored) { }
        return l;
    }
}
