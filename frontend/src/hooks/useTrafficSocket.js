import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

export function useTrafficSocket() {
  const [trafficData, setTrafficData] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io('http://localhost:5000', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: Infinity,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('congestion_update', (data) => {
      setTrafficData(data);
    });

    socket.on('traffic_alert', (incoming) => {
      setAlerts((prev) => [...incoming, ...prev].slice(0, 20));
    });

    return () => { socket.disconnect(); };
  }, []);

  return { trafficData, alerts, connected };
}
