import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
// Dynamic require for Device to prevent crash when native module is missing
const Device = (() => {
  try {
    return require('expo-device');
  } catch (e) {
    return null;
  }
})();

import Constants from 'expo-constants';
import { router, usePathname, useGlobalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { chatService } from '@/api/services/chat.service';
import { useAuth } from '@/context/AuthContext';
import { announcementsService } from '@/api/services/announcements.service';

// Configure how notifications are displayed when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device || !Device.isDevice) {
    if (!Device) {
      console.warn('ExpoDevice module not found');
    } else {
      console.log('Push notifications require a physical device');
    }
    return null;
  }

  // Check existing permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  // Request permissions if not granted
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Push notification permission not granted');
    return null;
  }

  // Set up Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#133186',
    });

    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Messages',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#133186',
    });

    await Notifications.setNotificationChannelAsync('announcements', {
      name: 'Announcements',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#133186',
    });

    await Notifications.setNotificationChannelAsync('financials', {
      name: 'Financials',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 120, 250],
      lightColor: '#133186',
    });

    await Notifications.setNotificationChannelAsync('permissions', {
      name: 'Permissions',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 120, 250],
      lightColor: '#133186',
    });
  }

  // Get the Expo push token
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    return tokenData.data;
  } catch (error) {
    console.error('Failed to get push token:', error);
    return null;
  }
}

export function usePushNotifications() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const pathname = usePathname();
  const params = useGlobalSearchParams();

  // Refs so the stable effect closure always reads the latest navigation state
  // without needing to re-register listeners on every navigation.
  const pathnameRef = useRef(pathname);
  const paramsRef = useRef(params);
  useEffect(() => { pathnameRef.current = pathname; }, [pathname]);
  useEffect(() => { paramsRef.current = params; }, [params]);

  useEffect(() => {
    if (!session) return;

    const openChatFromNotification = async (data: any) => {
      const incomingConversationId = String(data.conversationId || '');
      const incomingConversationType = String(data.conversationType || '').toUpperCase();
      if (!incomingConversationId) return;

      const isAlreadyOnChat = pathnameRef.current?.includes('chat');
      const currentConversationId = String(paramsRef.current.conversationId || '');
      if (isAlreadyOnChat && currentConversationId === incomingConversationId) {
        // Already on the same chat, do not stack or reroute.
        return;
      }

      let chatParams: Record<string, string> = {
        conversationId: incomingConversationId,
      };
      if (
        incomingConversationType === 'DIRECT' ||
        incomingConversationType === 'GROUP' ||
        incomingConversationType === 'CHANNEL'
      ) {
        chatParams.conversationType = incomingConversationType;
      }

      try {
        const conversationRes = await chatService.getConversationById(incomingConversationId);
        const conversation = conversationRes?.data;
        if (conversation) {
          const myRole =
            conversation.members?.find((m: any) => m.id === session?.user?.id)?.role || '';
          const participantName =
            conversation.type === 'DIRECT'
              ? conversation.participant?.name || 'Chat'
              : conversation.name || 'Chat';
          const participantAvatar =
            conversation.type === 'DIRECT'
              ? conversation.participant?.avatar || ''
              : conversation.avatar ||
                (conversation.type === 'GROUP' ? String((session?.user as any)?.schoolLogo || '') : '');
          const displayRole =
            conversation.type === 'DIRECT'
              ? conversation.participant?.role || ''
              : conversation.type === 'CHANNEL'
                ? 'Announcement Channel'
                : 'Group';

          chatParams = {
            conversationId: conversation.id,
            participantName,
            participantAvatar,
            displayRole,
            conversationType: conversation.type,
            isReadOnly: conversation.isReadOnly ? '1' : '0',
            myRole,
          };
        }
      } catch (_error) {
        // Fallback to conversationId-only navigation.
      }

      router.replace({
        pathname: '/(staff-modal)/chat',
        params: chatParams,
      } as any);
    };

    // Register push token
    registerForPushNotificationsAsync().then(async (token) => {
      if (token) {
        try {
          await chatService.registerPushToken(token, 'EXPO');
        } catch (error: any) {
          // A 401 here means the cached session was stale (access token
          // expired with no usable refresh token) — apiClient's interceptor
          // has already cleared storage and is redirecting to /login, so
          // this isn't a real failure worth alarming about. Anything else
          // (network blip, server error) is worth surfacing.
          if (error?.status !== 401) {
            console.error('Failed to register push token:', error);
          }
        }
      }
    });

    // Listen for notifications received while app is in foreground
    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      console.log('Notification received:', notification.request.content.title);
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });

      const data = notification.request.content.data;
      if (data?.type === 'attendance') {
        // A gate check-in (or a staff attendance alert) — refresh every
        // screen that shows this child's attendance immediately, instead
        // of waiting for the next poll or a manual pull-to-refresh.
        void queryClient.invalidateQueries({ queryKey: ['parent', 'home'] });
        void queryClient.invalidateQueries({ queryKey: ['parent', 'academics'] });
      }
    });

    // Listen for user tapping on a notification
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;

      if (data?.type === 'chat_message' && data?.conversationId) {
        void openChatFromNotification(data);
        return;
      }

      if (data?.type === 'announcement' && data?.announcementId) {
        const announcementId = String(data.announcementId);
        const title = String(data.title || response.notification.request.content.title || 'Announcement');
        const content = String(data.content || response.notification.request.content.body || '');
        const imageUrl = String(data.imageUrl || '');
        const ctaLabel = String(data.ctaLabel || '');
        const ctaType = String(data.ctaType || '');
        const ctaUrl = String(data.ctaUrl || '');
        const publishedAt = String(data.publishedAt || '');

        void announcementsService.markAsRead(announcementId).catch(() => {});

        router.push({
          pathname: '/(app)/parent/announcement-detail',
          params: {
            id: announcementId,
            title,
            content,
            imageUrl,
            ctaLabel,
            ctaType,
            ctaUrl,
            publishedAt,
          },
        } as any);
        return;
      }

      if (data?.type === 'library_missing_invoice') {
        router.push('/(app)/parent/financials' as any);
      }

      if (
        (data?.type === 'permission_approved' || data?.type === 'permission_rejected') &&
        data?.studentId
      ) {
        router.push({
          pathname: '/(app)/parent/academics/student',
          params: { studentId: String(data.studentId), tab: 'discipline' },
        } as any);
        return;
      }

      if (data?.type === 'attendance' && data?.studentId) {
        void queryClient.invalidateQueries({ queryKey: ['parent', 'home'] });
        void queryClient.invalidateQueries({ queryKey: ['parent', 'academics'] });
        router.push({
          pathname: '/(app)/parent/academics/student',
          params: { studentId: String(data.studentId), tab: 'attendance' },
        } as any);
      }
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
        notificationListener.current = null;
      }
      if (responseListener.current) {
        responseListener.current.remove();
        responseListener.current = null;
      }
    };
  }, [session]); // Listeners are registered once per session; refs keep closure values fresh
}
