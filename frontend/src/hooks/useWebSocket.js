
import {
    useEffect,
    useRef,
    useState,
    useCallback
} from "react";

export default function useWebSocket() {
    const socketRef = useRef(null);
    const [connected, setConnected] = useState(false);

    const send = useCallback((type, key) => {
        const socket = socketRef.current;

        if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type, key }));
        }
    }, []);

    const connect = useCallback((pin) => {
        socketRef.current?.close();

        const socket = new WebSocket(
            `wss://${window.location.host}/ws`
        );

        socketRef.current = socket;

        socket.onopen = () => {
            socket.send(JSON.stringify({
                type: "AUTH",
                pin
            }));
        };

        socket.onmessage = (event) => {
            if (socketRef.current !== socket) return;

            const data = JSON.parse(event.data);

            if (data.type === "CONNECTED") {
                setConnected(true);
            }
        };

        socket.onclose = () => {
            if (socketRef.current === socket) {
                setConnected(false);
            }
        };

        socket.onerror = () => {
            if (socketRef.current === socket) {
                setConnected(false);
            }
        };
    }, []);

    useEffect(() => {
        const heartbeat = setInterval(() => {
            send("HEARTBEAT");
        }, 500);

        const releaseAll = () => send("RELEASE_ALL");

        const handleVisibility = () => {
            if (document.hidden) releaseAll();
        };

        window.addEventListener("blur", releaseAll);

        document.addEventListener(
            "visibilitychange",
            handleVisibility
        );

        return () => {
            clearInterval(heartbeat);
            releaseAll();

            window.removeEventListener(
                "blur", releaseAll
            );

            document.removeEventListener(
                "visibilitychange",
                handleVisibility
            );

            socketRef.current?.close();
        };
    }, [send]);

    return { connected, send, connect };
}
