import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, RefreshControl, StatusBar, ScrollView, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isWeekend } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { parentService } from '@/api/services/parent.service';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { academicsService, AcademicResourceItem } from '@/api/services/academics.service';
import { eventsService, momentsService, SchoolEventApi, MomentApi } from '@/api/services/events.service';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService } from '@/api/services/notifications.service';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import { Avatar, T, shadow, space, titleCase } from '@/components/fluent';
import { ChildAvatar, Skeleton, type CampusState } from '@/components/fluent/ChildAvatar';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';
import { ComingUpCarousel } from '@/components/parent/ComingUpCarousel';

type Entry = { status: string; checkInTime?: string | null; checkOutTime?: string | null };

const COVERS = {
  morning: { image: require('../../../../assets/cover/atlas-morning.jpg'), bg: '#F3B25E' },
  afternoon: { image: require('../../../../assets/cover/atlas-afternoon.jpg'), bg: '#5B8FD0' },
  evening: { image: require('../../../../assets/cover/atlas-evening.jpg'), bg: '#5A4A8A' },
  // No dedicated night artwork yet: the evening scene is used after dark.
  night: { image: require('../../../../assets/cover/atlas-evening.jpg'), bg: '#2A2F5E' },
} as const;
const timeOfDay = (h: number) => (h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night');
const COVER_HEIGHT = 250;
// Soft gradient tiles behind each child's avatar
const TILE: [string, string][] = [['#A5C8FF', '#C9B8FF'], ['#FFB8A0', '#FFD6B0'], ['#9EE0C4', '#B9D8FF']];

function campusStatus(entry: Entry | null, palette: ReturnType<typeof useTheme>['palette']) {
  if (entry?.checkOutTime) return { label: 'Left school', color: palette.textMuted };
  switch (entry?.status) {
    case 'PRESENT':
      return { label: 'At school now', color: palette.success };
    case 'LATE':
      return { label: 'Arrived late', color: palette.warning };
    case 'ABSENT':
      return { label: 'Marked absent today', color: palette.danger };
    case 'EXCUSED':
      return { label: 'Excused today', color: palette.primary };
  }
  return isWeekend(new Date())
    ? { label: 'No school today', color: palette.textMuted }
    : { label: 'Not at school yet', color: palette.textMuted };
}

const when = (d?: string | null) => (d ? format(new Date(d), 'EEE d MMM') : '');

export default function ParentHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const firstName = (session?.user?.name ?? '').split(' ')[0] || 'there';
  const { data: children = [] } = useParentChildren();

  const childQueries = useQueries({
    queries: children.map((c) => ({
      queryKey: ['parent', 'home', c.id],
      enabled: !!c.id,
      staleTime: 30_000,
      refetchInterval: 60_000,
      queryFn: async () => {
        const today = format(new Date(), 'yyyy-MM-dd');
        const [todayRes, recentRes, perfRes, ptsRes, examRes] = await Promise.allSettled([
          AttendanceService.getAttendanceRecords({ studentId: c.id, date: today, limit: 3 }),
          AttendanceService.getAttendanceRecords({ studentId: c.id, limit: 60 }),
          parentService.getMyPerformance({ studentId: c.id }),
          ConductService.getStudentPoints(c.id),
          academicsService.getExamSchedule({ studentId: c.id, limit: 5 }),
        ]);
        const todayEntry =
          todayRes.status === 'fulfilled'
            ? ((todayRes.value.data.find((r) => r.studentId === c.id) as unknown as Entry) ?? null)
            : null;
        let rate: number | null = null;
        if (recentRes.status === 'fulfilled') {
          const counted = recentRes.value.data.filter((r) => r.status !== 'EXCUSED' && r.status !== 'NONE');
          const attended = counted.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
          rate = counted.length ? Math.round((attended / counted.length) * 100) : null;
        }
        const perf = perfRes.status === 'fulfilled' ? perfRes.value.find((p) => p.studentId === c.id) : undefined;
        return {
          todayEntry,
          rate,
          average: perf?.overallAverage != null ? Math.round(perf.overallAverage) : null,
          points: ptsRes.status === 'fulfilled' ? (ptsRes.value?.currentPoints ?? null) : null,
          exams: (examRes.status === 'fulfilled' ? examRes.value : []) as AcademicResourceItem[],
        };
      },
    })),
  });

  const { data: fin } = useQuery({
    queryKey: ['parent', 'financials-strip'],
    queryFn: () => parentService.getMyFinancials({ status: 'UNPAID' }),
    staleTime: 60_000,
  });
  const { data: notif } = useQuery({
    queryKey: ['parent', 'notifications'],
    queryFn: () => notificationsService.getMyNotifications({ limit: 5 }).then((r) => r.data),
    refetchInterval: 15_000,
  });
  const { data: events = [] } = useQuery({
    queryKey: ['parent', 'upcoming-events'],
    queryFn: async () => (await eventsService.getUpcomingEvents(6)).data ?? [],
    staleTime: 5 * 60_000,
  });
  const { data: moments = [] } = useQuery({
    queryKey: ['parent', 'moments-preview'],
    queryFn: async () => (await momentsService.getMoments()).data ?? [],
    staleTime: 5 * 60_000,
  });
  const { data: anns = [] } = useQuery({
    queryKey: ['parent', 'announcements-preview'],
    queryFn: async () => (await announcementsService.getMyAnnouncements({ limit: 5 })).data ?? [],
    refetchInterval: 30_000,
  });

  const unread = notif?.unreadCount ?? 0;
  const upcoming = useMemo(
    () => (events as SchoolEventApi[]).filter((e) => new Date(e.eventDate) >= new Date()).slice(0, 3),
    [events],
  );
  const announcements = useMemo(
    () => (Array.isArray(anns) ? (anns as Announcement[]) : []).filter((a) => a.status === 'ACTIVE').slice(0, 3),
    [anns],
  );
  // Recent updates: announcements, events and moments as one image-led feed, pinned first.
  const feed = useMemo(() => {
    const items: { key: string; kind: string; title: string; text: string; image?: string | null; date: string; sort: number; route: string; ann?: Announcement }[] = [];
    (Array.isArray(anns) ? (anns as Announcement[]) : [])
      .filter((a) => a.status === 'ACTIVE')
      .forEach((a) =>
        items.push({ key: `an-${a.id}`, kind: 'Announcement', title: a.title, text: htmlToPlainText(a.content ?? ''), image: a.imageUrl, date: a.publishedAt ?? '', sort: (a.isPinned ? 1e15 : 0) + +new Date(a.publishedAt ?? 0), route: 'ann', ann: a }),
      );
    (events as SchoolEventApi[])
      .filter((e) => new Date(e.eventDate) >= new Date(Date.now() - 864e5))
      .forEach((e) =>
        items.push({ key: `ev-${e.id}`, kind: 'Event', title: e.title, text: [e.time, e.location].filter(Boolean).join(' · '), image: e.thumbnailUrl, date: e.eventDate, sort: +new Date(e.eventDate) > 0 ? 5e14 - +new Date(e.eventDate) / 1e3 : 0, route: '/(app)/parent/events' }),
      );
    (moments as MomentApi[]).forEach((m) =>
      items.push({ key: `mo-${m.id}`, kind: 'Moment', title: m.title, text: '', image: m.photoUrls?.[0], date: (m as any).createdAt ?? '', sort: +new Date((m as any).createdAt ?? 0), route: '/(app)/parent/moments' }),
    );
    return items.sort((x, y) => y.sort - x.sort).slice(0, 8);
  }, [anns, events, moments]);

  // Coming up: exams, payments and events in date order.
  const comingUp = useMemo(() => {
    type Item = { key: string; kind: 'Exam' | 'Payment' | 'Event'; icon: any; title: string; subtitle: string; date: Date | null; urgent: boolean; route: string };
    const items: Item[] = [];
    const now = new Date();
    const horizon = new Date(Date.now() + 45 * 864e5);
    (fin?.invoices ?? [])
      .filter((inv) => inv.status !== 'PAID' && (inv.amountOutstanding ?? inv.amount) > 0)
      .forEach((inv) => {
        const d = inv.dueDate ? new Date(inv.dueDate) : null;
        items.push({
          key: `inv-${inv.id}`,
          kind: 'Payment',
          icon: 'card-outline',
          title: inv.feeDescription || inv.description || 'School fees',
          subtitle: `${inv.currency} ${(inv.amountOutstanding ?? inv.amount).toLocaleString()}${inv.student ? ` · ${titleCase(inv.student.fullName).split(' ')[0]}` : ''}`,
          date: d && !isNaN(+d) ? d : null,
          urgent: inv.status === 'OVERDUE' || (!!d && d < now),
          route: '/(app)/parent/financials',
        });
      });
    children.forEach((c, i) =>
      (childQueries[i]?.data?.exams ?? []).forEach((e) => {
        const d = new Date((e.examDate ?? e.date ?? '') as string);
        if (isNaN(+d) || d < new Date(now.getTime() - 864e5) || d > horizon) return;
        items.push({
          key: `exam-${c.id}-${e.id ?? +d}`,
          kind: 'Exam',
          icon: 'document-text-outline',
          title: `${e.title ?? e.name ?? e.subject ?? 'Exam'}`,
          subtitle: `${titleCase(c.firstName)}${e.startTime ? ` · ${e.startTime}` : ''}`,
          date: d,
          urgent: false,
          route: '/(app)/parent/academics/exam-schedule',
        });
      }),
    );
    (events as SchoolEventApi[]).forEach((ev) => {
      const d = new Date(ev.eventDate);
      if (isNaN(+d) || d < new Date(now.getTime() - 864e5) || d > horizon) return;
      items.push({ key: `ev-${ev.id}`, kind: 'Event', icon: 'ribbon-outline', title: ev.title, subtitle: [ev.time, ev.location].filter(Boolean).join(' · ') || 'School event', date: d, urgent: false, route: '/(app)/parent/events' });
    });
    // Overdue first, then by date; undated payments sit after dated items.
    return items
      .sort((x, y) => Number(y.urgent) - Number(x.urgent) || (x.date ? +x.date : 9e15) - (y.date ? +y.date : 9e15))
      .slice(0, 5);
  }, [fin, children, childQueries, events]);

  // Notices: things a parent should know right now, most urgent first.
  const [dismissed, setDismissed] = useState<string[]>([]);
  const notices = useMemo(() => {
    type N = { key: string; tone: 'danger' | 'warning' | 'info'; icon: any; title: string; text: string; run: () => void; sticky?: boolean };
    const list: N[] = [];
    const today = format(new Date(), 'yyyy-MM-dd');
    const overdue = (fin?.invoices ?? []).filter(
      (i) => i.status !== 'PAID' && (i.status === 'OVERDUE' || (i.dueDate && new Date(i.dueDate) < new Date())) && (i.amountOutstanding ?? i.amount) > 0,
    );
    if (overdue.length) {
      const total = overdue.reduce((a, i) => a + (i.amountOutstanding ?? i.amount), 0);
      list.push({
        key: 'fees-overdue',
        tone: 'danger',
        icon: 'alert-circle',
        title: overdue.length === 1 ? 'Payment overdue' : `${overdue.length} payments overdue`,
        text: `${overdue[0].currency} ${total.toLocaleString()} to pay`,
        run: () => go('/(app)/parent/financials'),
        sticky: true,
      });
    }
    children.forEach((c, i) => {
      const e = childQueries[i]?.data?.todayEntry;
      const first = titleCase(c.firstName);
      if (e?.status === 'ABSENT')
        list.push({ key: `abs-${c.id}-${today}`, tone: 'danger', icon: 'person-remove', title: `${first} was marked absent`, text: 'Not at school today', run: () => go('/(app)/parent/academics/student', { studentId: c.id }) });
      else if (e?.status === 'LATE')
        list.push({ key: `late-${c.id}-${today}`, tone: 'warning', icon: 'time', title: `${first} arrived late`, text: e.checkInTime ? `Checked in at ${e.checkInTime}` : 'Checked in after the start of day', run: () => go('/(app)/parent/academics/student', { studentId: c.id }) });
    });
    (Array.isArray(anns) ? (anns as Announcement[]) : [])
      .filter((a) => a.status === 'ACTIVE' && a.isPinned && a.isRead === false)
      .slice(0, 1)
      .forEach((a) =>
        list.push({
          key: `ann-${a.id}`,
          tone: 'info',
          icon: 'megaphone',
          title: a.title,
          text: 'Important notice from the school',
          run: () => go('/(app)/parent/announcement-detail', { id: a.id, title: a.title, content: a.content ?? '', imageUrl: a.imageUrl ?? '', ctaLabel: '', ctaType: '', ctaUrl: '', publishedAt: a.publishedAt ?? '' }),
        }),
      );
    return list.filter((n) => n.sticky || !dismissed.includes(n.key)).slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fin, children, childQueries, anns, dismissed]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.resetQueries({ queryKey: ['parent'], exact: false });
    setRefreshing(false);
  }, [queryClient]);

  const go = (route: string, params?: Record<string, string>) =>
    router.push({ pathname: route as any, params });

  // iOS may inset this scroll view by the status bar; measure where the content really starts so the cover can sit flush under it.
  const [topGap, setTopGap] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const markerRef = useRef<View>(null);
  const measureGap = useCallback(() => {
    (scrollRef.current as any)?.measureInWindow((_sx: number, sy: number) =>
      markerRef.current?.measureInWindow((_mx, my) => setTopGap(Math.max(0, Math.round(my - sy)))),
    );
  }, []);
  useEffect(() => {
    const ts = [250, 800, 1800].map((ms) => setTimeout(measureGap, ms));
    return () => ts.forEach(clearTimeout);
  }, [measureGap]);
  const tod = timeOfDay(new Date().getHours());
  const cover = COVERS[tod];
  // Light status-bar text over the dark covers; dark once the cover has scrolled away.
  const [pastCover, setPastCover] = useState(false);
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle(tod === 'morning' || (pastCover && !isDark) ? 'dark-content' : 'light-content', true);
      return () => StatusBar.setBarStyle('default', true);
    }, [tod, pastCover, isDark]),
  );
  const greeting = tod === 'morning' ? 'Good morning' : tod === 'afternoon' ? 'Good afternoon' : 'Good evening';
  const atSchool = children.filter((_, i) => {
    const e = childQueries[i]?.data?.todayEntry;
    return !!e && (e.status === 'PRESENT' || e.status === 'LATE') && !e.checkOutTime;
  }).length;

  const openFeed = (f: (typeof feed)[number]) => {
    if (f.ann) {
      go('/(app)/parent/announcement-detail', {
        id: f.ann.id,
        title: f.ann.title,
        content: f.ann.content ?? '',
        imageUrl: f.ann.imageUrl ?? '',
        ctaLabel: '',
        ctaType: '',
        ctaUrl: '',
        publishedAt: f.ann.publishedAt ?? '',
      });
    } else go(f.route);
  };

  const quick = [
    { label: 'Reports', sf: 'doc.text', icon: 'document-text-outline', route: '/(app)/parent/academics/report-cards' },
    { label: 'Schedule', sf: 'calendar', icon: 'calendar-outline', route: '/(app)/parent/academics/exam-schedule' },
    { label: 'Fees', sf: 'creditcard', icon: 'card-outline', route: '/(app)/parent/financials' },
    { label: 'Events', sf: 'rosette', icon: 'ribbon-outline', route: '/(app)/parent/events' },
  ] as const;
  const hairline = { height: 1, backgroundColor: palette.cardBorder };
  const heading = { fontSize: 20, lineHeight: 26, fontWeight: '600' as const, color: isDark ? palette.text : palette.navy };

  const coverH = insets.top + COVER_HEIGHT;
  const coverY = scrollY.interpolate({ inputRange: [-topGap, -topGap + coverH], outputRange: [0, -coverH], extrapolateLeft: 'clamp' });

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: coverH, zIndex: 0, backgroundColor: cover.bg, transform: [{ translateY: coverY }] }}>
      <Image source={cover.image} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <LinearGradient
        pointerEvents="none"
        colors={[palette.background + '00', palette.background]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 }}
      />
    </Animated.View>
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: coverH, zIndex: 2, transform: [{ translateY: coverY }] }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow(1, false) }}>
          <Image source={require('../../../../assets/atlas-icon.png')} accessibilityLabel="Atlas" style={{ width: 28, height: 28 }} resizeMode="contain" />
        </View>
      </View>
    </Animated.View>
    <Animated.ScrollView
      ref={scrollRef as any}
      style={{ flex: 1, zIndex: 1 }}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      automaticallyAdjustsScrollIndicatorInsets={false}
      contentInset={{ top: 0, bottom: 0 }}
      contentOffset={{ x: 0, y: 0 }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: (e: any) => { const next = e.nativeEvent.contentOffset.y > COVER_HEIGHT - 20; setPastCover((p) => (p === next ? p : next)); } })}
      scrollEventThrottle={16}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} progressViewOffset={0} />}>
      <View ref={markerRef} collapsable={false} style={{ height: 0 }} onLayout={measureGap} />

      {/* Spacer where the cover sits; the cover itself is pinned to the top of the screen */}
      <View style={{ height: insets.top + COVER_HEIGHT - topGap }} />

      <View style={{ paddingHorizontal: space.xl }}>
        {/* Greeting sits on the page, not in a card */}
        <View style={{ marginTop: -44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="captionStrong" style={{ color: palette.textSecondary }}>{format(new Date(), "EEEE, d MMMM")}</T>
              <T style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.3, marginTop: 2 }} numberOfLines={1}>
                {greeting}, {firstName}
              </T>
            </View>
            <View style={{ marginLeft: space.md }}>
              <GlassIconButton symbol="bell" size="large" color={isDark ? '#FFFFFF' : '#0F172A'} onPress={() => go('/(app)/parent/notifications')} />
              {unread > 0 ? (
                <View pointerEvents="none" style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.danger }}>
                  <T style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{unread}</T>
                </View>
              ) : null}
            </View>
          </View>
          <T variant="body" tone="muted" style={{ marginTop: 2 }}>
            {children.length === 0
              ? 'No children linked yet'
              : `${children.length} ${children.length === 1 ? 'child' : 'children'} · ${atSchool} at school now`}
          </T>
        </View>

        {/* Notices: need-to-know ribbons */}
        {notices.length > 0 ? (
          <View style={{ marginTop: space.lg, gap: 8 }}>
            {notices.map((n) => {
              const c = n.tone === 'danger' ? palette.danger : n.tone === 'warning' ? palette.warning : palette.primary;
              return (
                <TouchableOpacity
                  key={n.key}
                  activeOpacity={0.8}
                  onPress={n.run}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 12, paddingLeft: 14, paddingRight: 8, borderRadius: 12, backgroundColor: c + '14', borderWidth: 1, borderColor: c + '33' }}>
                  <Ionicons name={n.icon} size={22} color={c} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>{n.title}</T>
                    <T variant="caption" tone="muted" numberOfLines={1}>{n.text}</T>
                  </View>
                  {n.sticky ? (
                    <View style={{ paddingHorizontal: 6 }}>
                      <Ionicons name="chevron-forward" size={18} color={c} />
                    </View>
                  ) : (
                    <TouchableOpacity onPress={() => setDismissed((d) => [...d, n.key])} hitSlop={10} accessibilityLabel="Dismiss notice" style={{ padding: 6 }}>
                      <Ionicons name="close" size={18} color={palette.textMuted} />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {/* Quick links */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xl }}>
          {quick.map((q) => (
            <View key={q.label} style={{ alignItems: 'center', width: 76 }}>
              <GlassIconButton symbol={q.sf as any} size="large" color={isDark ? '#FFFFFF' : '#0F172A'} onPress={() => go(q.route)} />
              <T variant="caption" style={{ marginTop: 6 }} numberOfLines={1}>{q.label}</T>
            </View>
          ))}
        </View>

        {/* Children: one flat list */}
        <T style={{ ...heading, marginTop: space.xxl }}>{children.length > 1 ? 'My children' : 'My child'}</T>
        {children.length === 0 ? (
          <T variant="body" tone="muted" style={{ marginTop: space.md }}>
            No children are linked to your account yet. Please contact the school.
          </T>
        ) : (
          <View style={{ marginTop: space.md, gap: 10 }}>
            {children.map((c, i) => {
              const q = childQueries[i];
              const d = q?.data;
              const e = d?.todayEntry;
              const name = titleCase(c.fullName || `${c.firstName} ${c.lastName}`);
              const state: CampusState = e?.checkOutTime ? 'idle' : e?.status === 'PRESENT' ? 'present' : e?.status === 'LATE' ? 'late' : e?.status === 'ABSENT' ? 'absent' : 'idle';
              const st = campusStatus(e ?? null, palette);
              const alert = e?.status === 'LATE' || e?.status === 'ABSENT' || (d?.rate != null && d.rate < 80);
              const tint = TILE[i % TILE.length];
              const facts = [d?.rate != null ? `${d.rate}% attendance` : null, d?.average != null ? `${d.average}% average` : null, d?.points != null ? `${d.points} conduct points` : null].filter(Boolean);
              return (
                <TouchableOpacity
                  key={c.id}
                  activeOpacity={0.8}
                  onPress={() => go('/(app)/parent/academics/student', { studentId: c.id })}
                  style={[{ flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingRight: space.md, borderRadius: 14, overflow: 'hidden', backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder }, shadow(1, isDark)]}>
                  <LinearGradient colors={tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 92, minHeight: 104, alignItems: 'center', justifyContent: 'center' }}>
                    <ChildAvatar name={name} gender={c.gender} photoUrl={c.photoUrl} state={state} size={64} />
                  </LinearGradient>
                  <View style={{ flex: 1, paddingVertical: 12, justifyContent: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                      <T style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', flex: 1 }} numberOfLines={1}>{name.split(' ')[0]}</T>
                    </View>
                    {q?.isLoading ? (
                      <View style={{ marginTop: 6, gap: 6 }}>
                        <Skeleton width={110} height={11} />
                        <Skeleton width={150} height={11} />
                      </View>
                    ) : (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                          <Ionicons name={alert ? 'warning' : 'ellipse'} size={alert ? 13 : 7} color={alert ? palette.warning : st.color} />
                          <T variant="captionStrong" numberOfLines={1} style={{ flex: 1 }}>{st.label}</T>
                        </View>
                        {e?.checkInTime ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>
                            <Ionicons name="time-outline" size={13} color={palette.textSecondary} />
                            <T variant="caption" style={{ color: palette.textSecondary }} numberOfLines={1}>
                              Arrived {e.checkInTime}{e.checkOutTime ? ` · Left ${e.checkOutTime}` : ''}
                            </T>
                          </View>
                        ) : null}
                        <T variant="caption" tone="muted" style={{ marginTop: 3 }} numberOfLines={1}>
                          {facts.length ? facts.join(' · ') : [c.grade?.name, c.section?.name && `Section ${c.section.name}`].filter(Boolean).join(' · ')}
                        </T>
                      </>
                    )}
                  </View>
                  <View style={{ justifyContent: 'center' }}><Ionicons name="chevron-forward" size={16} color={palette.primary} /></View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Coming up: exams, payments and events */}
        <T style={{ ...heading, marginTop: space.xl }}>Coming up</T>
        {comingUp.length === 0 ? (
          <T variant="body" tone="muted" style={{ marginTop: space.sm }}>Nothing scheduled. Exams, payments and events will show here.</T>
        ) : (
          <ComingUpCarousel items={comingUp} onOpen={(r) => go(r)} />
        )}

        {/* Recent updates: image-led posts */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.xxl }}>
          <T style={heading}>Recent updates</T>
          <TouchableOpacity onPress={() => go('/(app)/parent/events')} hitSlop={10}>
            <T variant="bodyStrong" style={{ color: palette.primary }}>See all</T>
          </TouchableOpacity>
        </View>
        {feed.length === 0 ? (
          <T variant="body" tone="muted" style={{ marginTop: space.md }}>Nothing posted yet. Events, photos and news from the school will appear here.</T>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={Math.round(width * 0.72) + 14}
            decelerationRate="fast"
            style={{ marginHorizontal: -space.xl, marginTop: space.md }}
            contentContainerStyle={{ paddingHorizontal: space.xl, gap: 14 }}>
            {feed.map((f) => {
              const w = Math.round(width * 0.72);
              return (
                <TouchableOpacity key={f.key} activeOpacity={0.85} onPress={() => openFeed(f)} style={{ width: w }}>
                  {f.image ? (
                    <Image source={{ uri: f.image }} style={{ width: w, height: w * 0.66, borderRadius: 16, backgroundColor: palette.cardTertiary }} />
                  ) : (
                    <View style={{ width: w, height: w * 0.66, borderRadius: 16, backgroundColor: palette.cardTertiary, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="megaphone-outline" size={30} color={palette.textMuted} />
                    </View>
                  )}
                  <T variant="captionStrong" style={{ marginTop: 10, color: palette.primary }}>
                    {f.kind}<T variant="caption" tone="muted">{f.date ? ` · ${when(f.date)}` : ''}</T>
                  </T>
                  <T style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', marginTop: 2 }} numberOfLines={2}>{f.title}</T>
                  {f.text ? <T variant="caption" tone="muted" numberOfLines={2} style={{ marginTop: 2 }}>{f.text}</T> : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>
    </Animated.ScrollView>
    </View>
  );
}
