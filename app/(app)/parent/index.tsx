import React, { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { format } from 'date-fns';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useQuery, useQueries, useQueryClient } from '@tanstack/react-query';
import { notificationsService } from '@/api/services/notifications.service';
import { parentService } from '@/api/services/parent.service';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { academicsService, AcademicResourceItem } from '@/api/services/academics.service';
import {
  eventsService,
  momentsService,
  SchoolEventApi,
  MomentApi,
} from '@/api/services/events.service';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import { PollsSection } from '@/components/parent/PollsSection';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';

const NODE_W = 158;
const TOPBAR_INNER_HEIGHT = 52;

function FloatingTopBarSurface({
  children,
  isDark,
  paddingTop,
}: {
  children: React.ReactNode;
  isDark: boolean;
  paddingTop: number;
}) {
  const base = [styles.topBar, { paddingTop}];

  // Android: expo-blur renders a glowy, uneven blur here, so use a near-solid bar.
  if (Platform.OS === 'android') {
    return (
      <View
        style={[
          base,
          { backgroundColor: isDark ? 'rgba(10,14,24,0.98)' : 'rgba(255,255,255,0.98)' },
        ]}>
        {children}
      </View>
    );
  }

  // iOS: the usual translucent frosted blur — no opaque fill so the blur shows through.
  return (
    <BlurView intensity={5} tint={isDark ? 'dark' : 'light'} style={base}>
      {children}
    </BlurView>
  );
}

const CHILD_ACCENTS = ['#005EC4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];
const TL_COLORS = { exam: '#F59E0B', assignment: '#3B82F6' } as const;
const TL_ICONS = { exam: 'document-text-outline', assignment: 'book-outline' } as const;

type AttKey = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' | 'NONE';
const ATT: Record<AttKey, { color: string; bg: string; darkBg: string; label: string }> = {
  PRESENT: { color: '#10B981', bg: '#ECFDF5', darkBg: '#052e16', label: 'Present' },
  LATE: { color: '#F59E0B', bg: '#FFFBEB', darkBg: '#422006', label: 'Late' },
  ABSENT: { color: '#EF4444', bg: '#FEF2F2', darkBg: '#450a0a', label: 'Absent' },
  EXCUSED: { color: '#3B82F6', bg: '#EFF6FF', darkBg: '#0c1a3d', label: 'Excused' },
  NONE: { color: '#94A3B8', bg: '#F8FAFC', darkBg: '#1e293b', label: '—' },
};

function rateColor(r: number | null) {
  if (r == null) return '#94A3B8';
  return r >= 90 ? '#10B981' : r >= 80 ? '#F59E0B' : '#EF4444';
}

function eventWhen(dateStr?: string | null): string {
  if (!dateStr) return '';
  try {
    const d = new Date(String(dateStr));
    d.setHours(0, 0, 0, 0);
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    const diff = Math.round((d.getTime() - t.getTime()) / 86_400_000);
    if (diff < 0) return format(d, 'MMM d');
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff <= 6) return `In ${diff} days`;
    return format(d, 'MMM d');
  } catch {
    return '';
  }
}

const DISMISSED_ATTENTION_KEY = 'dismissedAttentionItems';

/** Load the ids dismissed today; entries from previous days are discarded. */
async function loadDismissedToday(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(DISMISSED_ATTENTION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { date: string; ids: string[] };
    return parsed.date === format(new Date(), 'yyyy-MM-dd') ? (parsed.ids ?? []) : [];
  } catch {
    return [];
  }
}

async function persistDismissed(ids: string[]) {
  try {
    await SecureStore.setItemAsync(
      DISMISSED_ATTENTION_KEY,
      JSON.stringify({ date: format(new Date(), 'yyyy-MM-dd'), ids })
    );
  } catch {
    // best effort — worst case the item reappears
  }
}

export default function ParentHome() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDark, palette } = useTheme();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + TOPBAR_INNER_HEIGHT;
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const scrollY = useRef(0);
  const barVisible = useRef(true);
  const topBarTranslate = useRef(new Animated.Value(0)).current;

  const handleScroll = useCallback(
    (e: any) => {
      const y: number = e.nativeEvent.contentOffset.y;
      const delta = y - scrollY.current;
      scrollY.current = y;

      if (delta > 6 && y > headerHeight && barVisible.current) {
        barVisible.current = false;
        Animated.spring(topBarTranslate, {
          toValue: -headerHeight,
          useNativeDriver: true,
          bounciness: 0,
        }).start();
      } else if (delta < -4 && !barVisible.current) {
        barVisible.current = true;
        Animated.spring(topBarTranslate, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
        }).start();
      }
    },
    [headerHeight, topBarTranslate]
  );
  const { data: children = [] } = useParentChildren();

  const firstName = useMemo(() => (session?.user?.name ?? '').split(' ')[0] || 'there', [session]);
  const userAvatar = session?.user?.avatar ?? null;
  const [showOutstandingAlert, setShowOutstandingAlert] = useState(false);
  const [dismissedAttentionIds, setDismissedAttentionIds] = useState<string[]>([]);

  useEffect(() => {
    loadDismissedToday().then(setDismissedAttentionIds);
  }, []);

  const dismissAttentionItem = useCallback((id: string) => {
    setDismissedAttentionIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      void persistDismissed(next);
      return next;
    });
  }, []);

  const { data: notificationsData } = useQuery({
    queryKey: ['parent', 'notifications'],
    queryFn: () => notificationsService.getMyNotifications({ limit: 5 }).then((r) => r.data),
    refetchInterval: 15_000,
  });
  const { data: financialsData, refetch: refetchFinancials } = useQuery({
    queryKey: ['parent', 'financials-strip'],
    queryFn: () => parentService.getMyFinancials({ status: 'UNPAID' }),
    staleTime: 60_000,
  });

  // Keep the attention banner in sync with invoice changes made elsewhere
  useFocusEffect(
    useCallback(() => {
      void refetchFinancials();
    }, [refetchFinancials])
  );

  const { data: upcomingEventsData } = useQuery({
    queryKey: ['parent', 'upcoming-events'],
    queryFn: async () => {
      const r = await eventsService.getUpcomingEvents(6);
      return r.data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const { data: momentsData } = useQuery({
    queryKey: ['parent', 'moments-preview'],
    queryFn: async () => {
      const r = await momentsService.getMoments();
      return r.data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const { data: announcementsData } = useQuery({
    queryKey: ['parent', 'announcements-preview'],
    queryFn: async () => {
      const r = await announcementsService.getMyAnnouncements({ limit: 5 });
      return r.data ?? [];
    },
    refetchInterval: 30_000,
  });
  const activeAnns: Announcement[] = useMemo(
    () =>
      (Array.isArray(announcementsData) ? announcementsData : [])
        .filter((a: Announcement) => a.status === 'ACTIVE')
        .slice(0, 5),
    [announcementsData]
  );

  // REFRESH HANDLER: Forces a short minimum delay + clears cache for every 'parent'-scoped query
  const handleRefresh = async () => {
    setManualRefreshing(true);
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 4000));
    const resetPromise = queryClient.resetQueries({ queryKey: ['parent'], exact: false });
    await Promise.all([resetPromise, timeoutPromise]);
    setManualRefreshing(false);
  };

  const annIdx = useRef(0);
  const annFade = useRef(new Animated.Value(1)).current;
  const [annDisplay, setAnnDisplay] = useState<Announcement | null>(null);

  useEffect(() => {
    if (activeAnns.length === 0) {
      setAnnDisplay(null);
      return;
    }
    setAnnDisplay(activeAnns[0]);
    annIdx.current = 0;
    if (activeAnns.length === 1) return;
    const iv = setInterval(() => {
      Animated.timing(annFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        annIdx.current = (annIdx.current + 1) % activeAnns.length;
        setAnnDisplay(activeAnns[annIdx.current]);
        Animated.timing(annFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 4000);
    return () => clearInterval(iv);
  }, [activeAnns, annFade]);

  useEffect(() => {
    if (financialsData?.summary?.outstanding! > 0) {
      setShowOutstandingAlert(true);
    }
  }, [financialsData?.summary?.outstanding]);

  const childQueries = useQueries({
    queries: children.map((child) => ({
      queryKey: ['parent', 'home', child.id],
      queryFn: async () => {
        const today = format(new Date(), 'yyyy-MM-dd');
        const [ana, rec, pts, exams, asgns] = await Promise.allSettled([
          AttendanceService.getStudentAnalytics(child.id, { period: 'term' }),
          AttendanceService.getAttendanceRecords({ studentId: child.id, date: today, limit: 3 }),
          ConductService.getStudentPoints(child.id),
          academicsService.getExamSchedule({ studentId: child.id, limit: 5 }),
          academicsService.getAssignments({ studentId: child.id, limit: 5 }),
        ]);
        const record =
          rec.status === 'fulfilled'
            ? (rec.value.data.find((r) => r.studentId === child.id) ?? null)
            : null;
        return {
          attendanceRate: ana.status === 'fulfilled' ? (ana.value?.attendanceRate ?? null) : null,
          todayStatus: (record?.status ?? 'NONE') as AttKey,
          checkInTime: record?.checkInTime ?? null,
          behaviorPoints: pts.status === 'fulfilled' ? (pts.value?.currentPoints ?? null) : null,
          upcomingExams: (exams.status === 'fulfilled'
            ? exams.value
            : []) as AcademicResourceItem[],
          upcomingAssignments: (asgns.status === 'fulfilled'
            ? asgns.value
            : []) as AcademicResourceItem[],
        };
      },
      staleTime: 30_000,
      refetchInterval: 60_000,
      enabled: !!child.id,
    })),
  });

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return (upcomingEventsData ?? ([] as SchoolEventApi[]))
      .filter((e: SchoolEventApi) => new Date(e.eventDate) >= now)
      .slice(0, 5);
  }, [upcomingEventsData]);

  const recentMoments = useMemo(
    () =>
      (momentsData ?? ([] as MomentApi[]))
        .filter((m: MomentApi) => m.photoUrls?.length > 0)
        .slice(0, 6),
    [momentsData]
  );

  const unreadCount = useMemo(
    () =>
      notificationsData?.unreadCount ??
      (notificationsData?.notifications ?? []).filter((n) => !n.isRead).length,
    [notificationsData?.unreadCount, notificationsData?.notifications]
  );

  const outstanding = financialsData?.summary?.outstanding ?? 0;
  const summaryCurrency = financialsData?.summary?.currency || 'USD';

  const attentionItems = useMemo(() => {
    const items: { id: string; icon: string; color: string; msg: string; route: string }[] = [];
    children.forEach((child, idx) => {
      const status = childQueries[idx]?.data?.todayStatus;
      const name = child.firstName || child.fullName.split(' ')[0];
      if (status === 'ABSENT') {
        items.push({
          id: `absent-${child.id}`,
          icon: 'close-circle',
          color: '#EF4444',
          msg: `${name} is absent today`,
          route: `/(app)/parent/academics/student`,
        });
      } else if (status === 'LATE') {
        items.push({
          id: `late-${child.id}`,
          icon: 'time',
          color: '#F59E0B',
          msg: `${name} arrived late today`,
          route: `/(app)/parent/academics/student`,
        });
      }
    });

    if (outstanding > 0) {
      items.push({
        id: 'outstanding-invoices',
        icon: 'card-outline',
        color: '#EF4444',
        msg: `${Math.round(outstanding).toLocaleString()} ${summaryCurrency} in unpaid invoices`,
        route: '/(app)/parent/financials',
      });
    }

    return items.filter((i) => !dismissedAttentionIds.includes(i.id));
  }, [children, childQueries, outstanding, summaryCurrency, dismissedAttentionIds]);

  const timelineItems = useMemo(() => {
    const all: {
      id: string;
      kind: 'exam' | 'assignment';
      title: string;
      date: string | null;
      when: string;
      childName: string;
      accent: string;
    }[] = [];

    children.forEach((child, idx) => {
      const data = childQueries[idx]?.data;
      const name = child.firstName || child.fullName.split(' ')[0];
      const accent = CHILD_ACCENTS[idx % CHILD_ACCENTS.length];

      (data?.upcomingExams ?? []).forEach((e) => {
        const d = e.examDate ?? e.date;
        if (!d) return;
        all.push({
          id: `exam-${e.id}-${child.id}`,
          kind: 'exam',
          title: String(e.title ?? 'Exam'),
          date: String(d),
          when: eventWhen(String(d)),
          childName: name,
          accent,
        });
      });
      (data?.upcomingAssignments ?? []).forEach((a) => {
        const d = a.dueDate ?? a.date;
        if (!d) return;
        all.push({
          id: `asgn-${a.id}-${child.id}`,
          kind: 'assignment',
          title: String(a.title ?? 'Assignment'),
          date: String(d),
          when: eventWhen(String(d)),
          childName: name,
          accent,
        });
      });
    });

    const todayStart = new Date().setHours(0, 0, 0, 0);
    return all
      .sort((a, b) => new Date(a.date!).getTime() - new Date(b.date!).getTime())
      .filter((i) => new Date(i.date!).setHours(0, 0, 0, 0) >= todayStart)
      .slice(0, 5);
  }, [children, childQueries]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: 120 }}>
        {/* ── Announcement ribbon — full-bleed, right under top bar ── */}
        {annDisplay && (
          <TouchableOpacity
            style={[styles.annRibbon, { backgroundColor: isDark ? '#003d80' : '#005EC4' }]}
            onPress={() =>
              activeAnns.length > 1
                ? router.push('/(app)/parent/announcements-list' as any)
                : router.push({
                    pathname: '/(app)/parent/announcement-detail' as any,
                    params: {
                      id: annDisplay.id,
                      title: annDisplay.title,
                      content: annDisplay.content ?? '',
                      imageUrl: '',
                      ctaLabel: '',
                      ctaType: '',
                      ctaUrl: '',
                      publishedAt: annDisplay.publishedAt ?? '',
                    },
                  })
            }
            activeOpacity={0.85}>
            <View style={styles.annRibbonIcon}>
              <Ionicons name="megaphone-outline" size={14} color="rgba(255,255,255,0.7)" />
            </View>
            <Animated.View style={{ flex: 1, opacity: annFade }}>
              <Text style={styles.annRibbonTitle} numberOfLines={1}>
                {annDisplay.title}
              </Text>
              <Text style={styles.annRibbonSub} numberOfLines={1}>
                {htmlToPlainText(annDisplay.content)}
              </Text>
            </Animated.View>
            {activeAnns.length > 1 ? (
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                {activeAnns.map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: i === annIdx.current ? 16 : 5,
                      height: 5,
                      borderRadius: 2.5,
                      backgroundColor: i === annIdx.current ? '#fff' : 'rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </View>
            ) : (
              <Ionicons name="chevron-forward" size={13} color="rgba(255,255,255,0.5)" />
            )}
          </TouchableOpacity>
        )}

        {attentionItems.length > 0 && (
          <View style={styles.section}>
            <View
              style={[
                styles.alertCard,
                {
                  backgroundColor: isDark ? 'rgba(239,68,68,0.08)' : '#FFF5F5',
                  borderColor: isDark ? '#7f1d1d' : '#FED7D7',
                },
              ]}>
              {attentionItems.map((item, idx) => {
                const isLast = idx === attentionItems.length - 1;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.alertRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: isDark ? '#7f1d1d40' : '#FED7D7',
                      },
                    ]}
                    onPress={() => {
                      if (item.id.startsWith('absent-') || item.id.startsWith('late-')) {
                        const childId = item.id.replace(/^(absent|late)-/, '');
                        dismissAttentionItem(item.id);
                        router.push({
                          pathname: '/(app)/parent/academics/student',
                          params: { studentId: childId, tab: 'attendance' },
                        } as any);
                      } else {
                        router.push(item.route as any);
                      }
                    }}
                    activeOpacity={0.72}>
                    <Ionicons name={item.icon as any} size={15} color={item.color} />
                    <Text style={[styles.alertMsg, { color: isDark ? '#FCA5A5' : '#C53030' }]}>
                      {item.msg}
                    </Text>
                    <Ionicons name="chevron-forward" size={12} color={item.color} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>My Children</Text>
          </View>
          <View
            style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            {children.length === 0 && (
              <Text style={[styles.emptyInCard, { color: palette.textMuted }]}>
                No children linked yet.
              </Text>
            )}
            {children.map((child, idx) => {
              const q = childQueries[idx];
              const data = q?.data;
              const status = (data?.todayStatus ?? 'NONE') as AttKey;
              const meta = ATT[status];
              const rate = data?.attendanceRate ?? null;
              const rc = rateColor(rate);
              const accent = CHILD_ACCENTS[idx % CHILD_ACCENTS.length];
              const isLast = idx === children.length - 1;

              return (
                <TouchableOpacity
                  key={child.id}
                  style={[
                    styles.childRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/parent/academics/student',
                      params: { studentId: child.id },
                    } as any)
                  }
                  activeOpacity={0.62}>
                  <View style={[styles.childAccent, { backgroundColor: accent }]} />

                  <View style={[styles.childAvatar, { backgroundColor: palette.chip }]}>
                    {child.photoUrl ? (
                      <Image source={{ uri: child.photoUrl }} style={styles.childAvatarImg} />
                    ) : (
                      <Text style={[styles.childAvatarInitial, { color: accent }]}>
                        {(child.firstName || child.fullName)[0].toUpperCase()}
                      </Text>
                    )}
                  </View>

                  <View style={styles.childInfo}>
                    <Text style={[styles.childName, { color: palette.text }]} numberOfLines={1}>
                      {child.firstName || child.fullName}
                    </Text>
                    <Text
                      style={[styles.childSection, { color: palette.textMuted }]}
                      numberOfLines={1}>
                      {[child.grade?.code, child.section?.name].filter(Boolean).join('') || '—'}
                    </Text>
                  </View>

                  {q?.isLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={palette.textMuted}
                      style={{ marginRight: 8 }}
                    />
                  ) : (
                    <View style={styles.childRight}>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: isDark ? meta.darkBg : meta.bg },
                        ]}>
                        <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
                        <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
                      </View>
                    </View>
                  )}

                  <Ionicons name="chevron-forward" size={12} color={palette.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Quick Actions ── */}
        <View style={styles.section}>
          <View style={[styles.quickRow]}>
            {[
              {
                icon: 'chatbubble-outline',
                label: 'Message',
                color: '#005EC4',
                route: '/(app)/parent/communication',
              },
              {
                icon: 'wallet-outline',
                label: 'Finances',
                color: '#10B981',
                route: '/(app)/parent/financials',
              },
              {
                icon: 'school-outline',
                label: 'Grades',
                color: '#F59E0B',
                route: '/(app)/parent/academics',
              },
              {
                icon: 'calendar-outline',
                label: 'Events',
                color: '#8B5CF6',
                route: '/(app)/parent/events',
              },
            ].map((a) => (
              <TouchableOpacity
                key={a.label}
                style={[
                  styles.quickItem,
                  { backgroundColor: isDark ? a.color + '18' : a.color + '10' },
                ]}
                onPress={() => router.push(a.route as any)}
                activeOpacity={0.72}>
                <View style={[styles.quickIcon, { backgroundColor: a.color + '20' }]}>
                  <Ionicons name={a.icon as any} size={20} color={a.color} />
                </View>
                <Text style={[styles.quickLabel, { color: palette.text }]}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Polls ── */}
        <PollsSection />

        {/* ── Upcoming Academics ── */}
        <View style={{ marginTop: 24 }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
              Upcoming Academics
            </Text>
            <TouchableOpacity onPress={() => router.push('/(app)/parent/academics' as any)}>
              <Text style={styles.seeAll}>View all</Text>
            </TouchableOpacity>
          </View>
          {timelineItems.length === 0 ? (
            <View style={[styles.timelineEmpty, { marginHorizontal: 20 }]}>
              <Text style={[styles.emptyInCard, { color: palette.textMuted }]}>
                No upcoming events — enjoy the calm!
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingLeft: 20,
                paddingRight: 8,
                paddingTop: 4,
                paddingBottom: 8,
              }}>
              <View style={{ flexDirection: 'row' }}>
                {timelineItems.map((item, i) => {
                  const isFirst = i === 0;
                  const isLast = i === timelineItems.length - 1;
                  const color = TL_COLORS[item.kind];
                  const icon = TL_ICONS[item.kind] as any;
                  const dotSize = isFirst ? 16 : 10;
                  const dotColor = isFirst ? color : isDark ? '#374151' : '#D1D5DB';
                  const lineC = isDark ? '#1F2937' : '#E5E7EB';
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={{ width: NODE_W }}
                      activeOpacity={0.78}
                      onPress={() => router.push('/(app)/parent/academics' as any)}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          height: 22,
                          marginBottom: 10,
                        }}>
                        <View
                          style={[
                            styles.tlLine,
                            { flex: 1, backgroundColor: lineC, opacity: isFirst ? 0 : 1 },
                          ]}
                        />
                        <View
                          style={[
                            styles.tlDot,
                            {
                              width: dotSize,
                              height: dotSize,
                              borderRadius: dotSize / 2,
                              backgroundColor: dotColor,
                              ...(isFirst && {
                                shadowColor: color,
                                shadowOpacity: 0.45,
                                shadowRadius: 6,
                                shadowOffset: { width: 0, height: 0 },
                                elevation: 4,
                              }),
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.tlLine,
                            { flex: 1, backgroundColor: lineC, opacity: isLast ? 0 : 1 },
                          ]}
                        />
                      </View>
                      <View
                        style={[
                          styles.tlCard,
                          {
                            backgroundColor: isFirst
                              ? isDark
                                ? color + '18'
                                : color + '0C'
                              : palette.card,
                            borderColor: isFirst ? color + '40' : palette.border,
                            marginRight: isLast ? 0 : 4,
                          },
                        ]}>
                        <View style={styles.tlCardTop}>
                          <View style={[styles.tlIconWrap, { backgroundColor: color + '18' }]}>
                            <Ionicons name={icon} size={12} color={color} />
                          </View>
                          <Text
                            style={[styles.tlWhen, { color: isFirst ? color : palette.textMuted }]}>
                            {item.when}
                          </Text>
                        </View>
                        <Text style={[styles.tlTitle, { color: palette.text }]} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <View style={styles.tlChildRow}>
                          <View style={[styles.tlChildDot, { backgroundColor: item.accent }]} />
                          <Text
                            style={[styles.tlChildName, { color: palette.textMuted }]}
                            numberOfLines={1}>
                            {item.childName}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </View>

        {/* ── Upcoming School Events ── */}
        <View style={{ marginTop: 24 }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Upcoming Events</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/parent/events' as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {upcomingEvents.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {upcomingEvents.map((ev: any) => {
                const CAT_COLORS: Record<string, string> = {
                  Academic: '#3B82F6',
                  Sports: '#10B981',
                  Cultural: '#8B5CF6',
                  Admin: '#F59E0B',
                };
                const color = CAT_COLORS[ev.category] ?? '#64748B';
                return (
                  <TouchableOpacity
                    key={ev.id}
                    style={[
                      styles.evCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                    onPress={() => router.push('/(app)/parent/events' as any)}
                    activeOpacity={0.75}>
                    <View style={[styles.evDateBox, { backgroundColor: color + '18' }]}>
                      <Text style={[styles.evMonth, { color }]}>
                        {format(new Date(ev.eventDate), 'MMM').toUpperCase()}
                      </Text>
                      <Text style={[styles.evDay, { color }]}>
                        {format(new Date(ev.eventDate), 'd')}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.evTitle, { color: palette.text }]} numberOfLines={2}>
                        {ev.title}
                      </Text>
                      {ev.location && (
                        <View style={styles.evLocRow}>
                          <Ionicons name="location-outline" size={11} color={palette.textMuted} />
                          <Text
                            style={[styles.evLoc, { color: palette.textMuted }]}
                            numberOfLines={1}>
                            {ev.location}
                          </Text>
                        </View>
                      )}
                      <View style={[styles.evCatBadge, { backgroundColor: color + '18' }]}>
                        <Text style={[styles.evCatText, { color }]}>{ev.category}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <TouchableOpacity
              style={[
                styles.emptyBanner,
                {
                  backgroundColor: isDark ? '#1a1f2e' : '#F8FAFF',
                  borderColor: isDark ? '#1e2a40' : '#E0EAFF',
                },
              ]}
              onPress={() => router.push('/(app)/parent/events' as any)}
              activeOpacity={0.75}>
              <View style={[styles.emptyBannerIcon, { backgroundColor: '#8B5CF620' }]}>
                <Ionicons name="calendar-outline" size={22} color="#8B5CF6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                  No upcoming events
                </Text>
                <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                  School events will appear here when scheduled.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Recent Moments ── */}
        <View style={{ marginTop: 24 }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>School Moments</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/parent/moments' as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentMoments.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {recentMoments.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.momentThumb}
                  activeOpacity={0.8}
                  onPress={() => router.push('/(app)/parent/moments' as any)}>
                  <Image source={{ uri: m.photoUrls[0] }} style={styles.momentImg} />
                  <View style={styles.momentOverlay}>
                    <Text style={styles.momentLabel} numberOfLines={1}>
                      {m.classLabel || m.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <TouchableOpacity
              style={[
                styles.emptyBanner,
                {
                  backgroundColor: isDark ? '#1a1f2e' : '#F8FAFF',
                  borderColor: isDark ? '#1e2a40' : '#E0EAFF',
                },
              ]}
              onPress={() => router.push('/(app)/parent/moments' as any)}
              activeOpacity={0.75}>
              <View style={[styles.emptyBannerIcon, { backgroundColor: '#10B98120' }]}>
                <Ionicons name="images-outline" size={22} color="#10B981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                  No moments yet
                </Text>
                <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                  Teachers will share class photos and highlights here.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      <Animated.View
        style={[styles.topBarWrapper, { transform: [{ translateY: topBarTranslate }] }]}>
        <FloatingTopBarSurface
          isDark={isDark}
          paddingTop={insets.top}
          >
          <TouchableOpacity
            onPress={() => router.push('/(app)/parent/profile' as any)}
            activeOpacity={0.8}>
            <View style={[styles.userAvatar, { backgroundColor: palette.chip }]}>
              {userAvatar ? (
                <Image source={{ uri: userAvatar }} style={styles.userAvatarImg} />
              ) : (
                <Text style={[styles.userAvatarInitial, { color: palette.primary }]}>
                  {firstName[0]?.toUpperCase() ?? 'P'}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={[styles.topBarTitleWrap, { paddingTop: insets.top }]} pointerEvents="none">
            <Text
              className="font-cabinet-bold text-4xl"
              style={{ color: palette.text, letterSpacing: -0.8 }}>
              Atlas
            </Text>
          </View>

          <View className="flex-row items-center" style={{ gap: 2 }}>
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={handleRefresh}
              disabled={manualRefreshing}>
              {manualRefreshing ? (
                <ActivityIndicator size="small" color={palette.primary} />
              ) : (
                <Ionicons name="refresh" size={20} color={palette.text} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => router.push('/(app)/parent/notifications' as any)}>
              <Ionicons name="notifications-outline" size={21} color={palette.text} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </FloatingTopBarSurface>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBarWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  topBarTitleWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatar: {
    width: 35,
    height: 35,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarImg: { width: '100%', height: '100%' },
  userAvatarInitial: { fontSize: 16, fontWeight: '900' },
  bellBtn: {
    width: 35,
    height: 35,
    borderRadius: 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: '900' },
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  seeAll: { fontSize: 12, color: '#005EC4', fontFamily: 'NunitoSemiBold' },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  emptyInCard: { fontSize: 13, padding: 16, fontFamily: 'NunitoMedium' },
  alertCard: { borderRadius: 10, borderWidth: 1, overflow: 'hidden' },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  alertMsg: { flex: 1, fontSize: 13, fontWeight: '600' },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 8,
    borderRadius: 16,
  },
  childAccent: { width: 3, height: '100%', alignSelf: 'stretch' },
  childAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    flexShrink: 0,
  },
  childAvatarImg: { width: '100%', height: '100%' },
  childAvatarInitial: { fontSize: 14, fontWeight: '900' },
  childInfo: { flex: 1, marginLeft: 10 },
  childName: { fontSize: 14, fontWeight: '700' },
  childSection: { fontSize: 11, fontWeight: '400', marginTop: 1 },
  childRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 8 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 4,
  },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  statusText: { fontSize: 11, fontFamily: 'NunitoBold' },
  annRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  annDot: { width: 7, height: 7, borderRadius: 4, flexShrink: 0 },
  annTitle: { fontSize: 13, fontFamily: 'NunitoBold' },
  annPreview: { fontSize: 12, marginTop: 1, fontFamily: 'Nunito' },
  annTime: { fontSize: 11, flexShrink: 0, fontFamily: 'MontserratBlack' },
  tlLine: { height: 1.5 },
  tlDot: { alignItems: 'center', justifyContent: 'center' },
  tlCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginRight: 8,
    minHeight: 90,
  },
  tlCardTop: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  tlIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlWhen: {
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    fontFamily: 'NunitoBold',
  },
  tlTitle: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 6,
    fontFamily: 'NunitoBold',
  },
  tlChildRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tlChildDot: { width: 5, height: 5, borderRadius: 3 },
  tlChildName: { fontSize: 11, fontFamily: 'NunitoMedium' },
  timelineEmpty: { paddingVertical: 14 },

  // ── Quick Actions ──
  quickRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10 },
  quickItem: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, gap: 8 },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, fontFamily: 'NunitoSemiBold', textAlign: 'center' },

  // ── All-quiet card ──
  quietCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  quietTitle: { fontSize: 14, fontFamily: 'NunitoBold' },
  quietSub: { fontSize: 12, fontFamily: 'Nunito', marginTop: 2 },

  // ── Events strip ──
  evCard: {
    width: 200,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  evDateBox: {
    width: 44,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evMonth: { fontSize: 9, fontFamily: 'NunitoBold', letterSpacing: 0.5 },
  evDay: { fontSize: 22, fontFamily: 'NunitoExtraBold', lineHeight: 26 },
  evTitle: { fontSize: 13, fontFamily: 'NunitoBold', flex: 1 },
  evLocRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  evLoc: { fontSize: 11, fontFamily: 'Nunito', flex: 1 },
  evCatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
    marginTop: 6,
  },
  evCatText: { fontSize: 10, fontFamily: 'NunitoBold' },

  // ── Moments strip ──
  momentThumb: { width: 110, height: 110, borderRadius: 14, overflow: 'hidden' },
  momentImg: { width: '100%', height: '100%' },
  momentOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  momentLabel: { color: '#fff', fontSize: 10, fontFamily: 'NunitoSemiBold' },

  // ── Empty banners ──
  emptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBannerTitle: { fontSize: 13, fontFamily: 'NunitoBold' },
  emptyBannerSub: { fontSize: 11, fontFamily: 'Nunito', marginTop: 2 },

  // ── Announcement ribbon ──
  annRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  annRibbonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  annRibbonTitle: { fontSize: 13, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.1 },
  annRibbonSub: {
    fontSize: 11,
    fontFamily: 'Nunito',
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },
});
