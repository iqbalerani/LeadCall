import { useEffect, useRef } from "react";

export function useWebSocket(url, handlers = {}) {
  const socketRef = useRef(null);

  useEffect(() => {
    if (!url) {
      return undefined;
    }

    const socket = new WebSocket(url);
    socketRef.current = socket;

    socket.onopen = handlers.onOpen || null;
    socket.onmessage = handlers.onMessage || null;
    socket.onclose = handlers.onClose || null;
    socket.onerror = handlers.onError || null;

    return () => socket.close();
  }, [url]);

  return socketRef;
}

