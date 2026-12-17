import { io } from 'socket.io-client';

const SOCKET_URL = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
    this.connected = false;
  }

  connect(userId = 'default-researcher') {
    if (this.socket) return this.socket;

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      this.connected = true;
      console.log('⚡ Connected to Realtime WebSocket server');
      this.socket.emit('register', userId);
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      console.log('⚡ Disconnected from WebSocket server');
    });

    this.socket.on('connect_error', (err) => {
      console.warn('⚡ WebSocket connection error:', err.message);
    });

    // Re-attach registered listeners
    this.listeners.forEach((callbacks, event) => {
      callbacks.forEach((cb) => this.socket.on(event, cb));
    });

    return this.socket;
  }

  joinProject(projectId) {
    if (this.socket && projectId) {
      this.socket.emit('join_project', projectId);
    }
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    if (this.socket) {
      this.socket.on(event, callback);
    }

    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }
}

const socketService = new SocketService();
export default socketService;
