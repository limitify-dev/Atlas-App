import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { notificationsService } from '@/api/services/notifications.service';

/**
 * Keeps the app icon's badge count in sync with the number of unread
 * notifications, the way most apps show a red counter on the launcher icon.
 */
export function useNotificationBadge() {
  const { session } = useAuth();

  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => (await notificationsService.getUnreadCount()).data,
    enabled: !!session,
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!session) {
      Notifications.setBadgeCountAsync(0).catch(() => {});
      return;
    }
    Notifications.setBadgeCountAsync(data?.unreadCount ?? 0).catch(() => {});
  }, [session, data?.unreadCount]);
}
