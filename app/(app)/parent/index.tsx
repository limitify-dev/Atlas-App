import React, { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useQuery, useQueries } from '@tanstack/react-query';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService } from '@/api/services/notifications.service';
import { parentService } from '@/api/services/parent.service';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { academicsService, AcademicResourceItem } from '@/api/services/academics.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';

const NODE_W = 158;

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

const UPCOMING_EVENTS = [
  {
    image: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80',
    title: 'Sports Day',
    time: '8:00 AM',
    location: 'School Grounds',
    date: 'JUN 8',
    year: '2026',
    isPast: false,
    description: 'Annual inter-house athletics. Parents welcome — bring sun hats!',
  },
  {
    image: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=800&q=80',
    title: 'Parent-Teacher Day',
    time: '2:00 PM',
    location: 'Block A — Classrooms',
    date: 'JUN 10',
    year: '2026',
    isPast: false,
    description: "Book your 20-min slot to meet your child's class teacher.",
  },
  {
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&q=80',
    title: 'Art & Culture Night',
    time: '4:00 PM',
    location: 'Main Hall',
    date: 'JUN 11',
    year: '2026',
    isPast: false,
    description: 'Students showcase paintings, sculptures and live performances.',
  },
];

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

function timeAgo(d?: string | null) {
  if (!d) return '';
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3_600_000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h ago`;
  return '' + format(new Date(d), 'MMM d, yyyy');
}

const TOPBAR_INNER_HEIGHT = 52;

export default function ParentHome() {
  const router = useRouter();
  const { isDark, palette } = useTheme();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + TOPBAR_INNER_HEIGHT;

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

  const { data: announcementsData } = useQuery({
    queryKey: ['parent', 'announcements'],
    queryFn: () => announcementsService.getMyAnnouncements({ limit: 10 }).then((r) => r.data),
    refetchInterval: 30_000,
  });
  const { data: notificationsData } = useQuery({
    queryKey: ['parent', 'notifications'],
    queryFn: () => notificationsService.getMyNotifications({ limit: 5 }).then((r) => r.data),
    refetchInterval: 15_000,
  });
  const { data: financialsData } = useQuery({
    queryKey: ['parent', 'financials-strip'],
    queryFn: () => parentService.getMyFinancials({ status: 'UNPAID' }),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (financialsData?.summary?.outstanding > 0) {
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
            ? (rec.value.data.find((r) => r.studentId === child.id) ?? rec.value.data[0] ?? null)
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

  const announcements: Announcement[] = useMemo(
    () => (Array.isArray(announcementsData) ? announcementsData : []),
    [announcementsData]
  );
  const activeAnn = useMemo(
    () => announcements.filter((a) => a.status === 'ACTIVE'),
    [announcements]
  );

  const unreadCount = useMemo(
    () =>
      (notificationsData?.notifications ?? []).filter((n) => {
        const t = String(n.type ?? '').toUpperCase();
        const dt = String((n.data as Record<string, unknown> | null)?.type ?? '').toLowerCase();
        return (
          (t === 'ANNOUNCEMENT' ||
            dt === 'announcement' ||
            t === 'LIBRARY_MISSING_INVOICE' ||
            dt === 'library_missing_invoice') &&
          !n.isRead
        );
      }).length,
    [notificationsData?.notifications]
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

    return items;
  }, [children, childQueries, outstanding, summaryCurrency]);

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

  const navigateToAnn = useCallback(
    (ann: Announcement) => {
      void announcementsService.markAsRead(ann.id).catch(() => {});
      router.push({
        pathname: '/(app)/parent/announcement-detail' as any,
        params: {
          id: ann.id,
          title: ann.title,
          content: ann.content,
          imageUrl: ann.imageUrl ?? '',
          imageKey: '',
          ctaLabel: ann.ctaLabel ?? '',
          ctaType: ann.ctaType ?? '',
          ctaUrl: ann.ctaUrl ?? '',
          publishedAt: ann.publishedAt ?? '',
        },
      });
    },
    [router]
  );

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
                        router.push({
                          pathname: '/(app)/parent/academics/student',
                          params: { studentId: childId },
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

        {activeAnn.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
                School updates
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(app)/parent/announcements-list' as any)}>
                <Text style={styles.seeAll}>See all</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              {activeAnn.slice(0, 2).map((ann, idx, arr) => (
                <TouchableOpacity
                  key={ann.id}
                  style={[
                    styles.annRow,
                    idx < arr.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => navigateToAnn(ann)}>
                  <View
                    style={[
                      styles.annDot,
                      { backgroundColor: ann.isPinned ? '#F59E0B' : '#3B82F6' },
                    ]}
                  />
                  <View style={{ flex: 1, marginHorizontal: 12 }}>
                    <Text style={[styles.annTitle, { color: palette.text }]} numberOfLines={1}>
                      {ann.title}
                    </Text>
                    <Text
                      style={[styles.annPreview, { color: palette.textMuted }]}
                      numberOfLines={1}>
                      {ann.content}
                    </Text>
                  </View>
                  <Text style={[styles.annTime, { color: palette.textMuted }]}>
                    {timeAgo(ann.publishedAt)}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={12}
                    color={palette.textMuted}
                    style={{ marginLeft: 4 }}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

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
            <View
              style={[
                styles.timelineEmpty,
                {
                  marginHorizontal: 20,
                },
              ]}>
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
      </ScrollView>

      <Animated.View
        style={[styles.topBarWrapper, { transform: [{ translateY: topBarTranslate }] }]}>
        <BlurView
          intensity={5}
          tint={isDark ? 'dark' : 'light'}
          style={[styles.topBar, { paddingTop: insets.top }]}>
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

          <Text
            className="font-cabinet-bold text-4xl"
            style={{ color: palette.text, flex: 1, textAlign: 'center', letterSpacing: -1 }}>
            Atlas
          </Text>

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
        </BlurView>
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
    paddingHorizontal: 20,
    paddingBottom: 10,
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
    fontWeight: '700',
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  seeAll: { fontSize: 12, fontWeight: '600', color: '#005EC4', fontFamily: 'Nunito' },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  emptyInCard: { fontSize: 13, fontWeight: '500', padding: 16, fontFamily: 'Nunito' },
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
  statusText: { fontSize: 11, fontWeight: '700', fontFamily: 'Nunito' },
  annRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  annDot: { width: 7, height: 7, borderRadius: 4, flexShrink: 0 },
  annTitle: { fontSize: 13, fontWeight: '700', fontFamily: 'NunitoBold' },
  annPreview: { fontSize: 12, fontWeight: '400', marginTop: 1, fontFamily: 'Nunito' },
  annTime: { fontSize: 11, fontWeight: '500', flexShrink: 0, fontFamily: 'MontserratBlack' },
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
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    fontFamily: 'NunitoBold',
  },
  tlTitle: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    marginBottom: 6,
    fontFamily: 'Nunito',
  },
  tlChildRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tlChildDot: { width: 5, height: 5, borderRadius: 3 },
  tlChildName: { fontSize: 11, fontWeight: '500', fontFamily: 'Nunito' },
  timelineEmpty: { paddingVertical: 14 },
});
