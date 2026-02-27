import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { AppState, AppStateStatus } from 'react-native';
import { API_CONFIG } from '@/api/config';
import { useAuth } from './AuthContext';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  isUserOnline: (userId?: string | null) => boolean;
  joinConversation: (conversationId: string) => void;
  leaveConversation: (conversationId: string) => void;
  sendMessage: (conversationId: string, content: string, type?: string) => void;
  sendTyping: (conversationId: string) => void;
  markRead: (conversationId: string) => void;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  isConnected: false,
  isUserOnline: () => false,
  joinConversation: () => {},
  leaveConversation: () => {},
  sendMessage: () => {},
  sendTyping: () => {},
  markRead: () => {},
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!session) {
      // Disconnect if user logs out
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
        setOnlineUserIds(new Set());
      }
      return;
    }

    const connectSocket = async () => {
      const token = await SecureStore.getItemAsync('userToken');
      if (!token) return;

      const socket = io(`${API_CONFIG.API_URL}/chat`, {
        auth: { token },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
      });

      socket.on('connect', () => {
        setIsConnected(true);
      });

      socket.on('disconnect', () => {
        setIsConnected(false);
        setOnlineUserIds(new Set());
      });

      // Global listeners to keep inbox and unread badges in sync in real time
      const syncInbox = () => {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      };

      socket.on('conversation_updated', syncInbox);
      socket.on('new_message', syncInbox);
      socket.on('messages_read', syncInbox);
      socket.on('presence_snapshot', (data: { onlineUserIds?: string[] }) => {
        const ids = Array.isArray(data?.onlineUserIds) ? data.onlineUserIds : [];
        setOnlineUserIds(new Set(ids));
      });
      socket.on('user_presence', (data: { userId?: string; isOnline?: boolean }) => {
        if (!data?.userId) return;
        setOnlineUserIds((prev) => {
          const next = new Set(prev);
          if (data.isOnline) {
            next.add(data.userId as string);
          } else {
            next.delete(data.userId as string);
          }
          return next;
        });
      });

      socketRef.current = socket;
    };

    connectSocket();

    // Handle app state changes (reconnect when coming back to foreground)
    const appStateListener = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        if (socketRef.current && !socketRef.current.connected) {
          socketRef.current.connect();
        }
      } else if (nextAppState.match(/inactive|background/)) {
        // Disconnect socket when app goes to background to ensure push notifications are sent
        // and to save battery/data.
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.disconnect();
        }
      }
    });
    return () => {
      appStateListener.remove();
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
        setOnlineUserIds(new Set());
      }
    };
  }, [session, queryClient]);

  const isUserOnline = useCallback(
    (userId?: string | null) => {
      if (!userId) return false;
      return onlineUserIds.has(userId);
    },
    [onlineUserIds]
  );

  const joinConversation = useCallback((conversationId: string) => {
    socketRef.current?.emit('join_conversation', { conversationId });
  }, []);

  const leaveConversation = useCallback((conversationId: string) => {
    socketRef.current?.emit('leave_conversation', { conversationId });
  }, []);

  const sendMessage = useCallback((conversationId: string, content: string, type = 'TEXT') => {
    socketRef.current?.emit('send_message', { conversationId, content, type });
  }, []);

  const sendTyping = useCallback((conversationId: string) => {
    socketRef.current?.emit('typing', { conversationId });
  }, []);

  const markRead = useCallback((conversationId: string) => {
    socketRef.current?.emit('mark_read', { conversationId });
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        isConnected,
        isUserOnline,
        joinConversation,
        leaveConversation,
        sendMessage,
        sendTyping,
        markRead,
      }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
