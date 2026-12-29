import { useWebSocket } from '../contexts/WebSocketContext';

/**
 * Returns a slower safety-net polling interval while WebSocket is connected,
 * and falls back to faster polling only when disconnected.
 */
export function useSmartPollInterval(connectedMs: number | false, disconnectedMs: number): number | false {
  const { isConnected } = useWebSocket();
  return isConnected ? connectedMs : disconnectedMs;
}
