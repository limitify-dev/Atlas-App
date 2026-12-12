import React, { useMemo } from 'react';
import { Alert, Linking, Share, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Path } from 'react-native-svg';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { academicsService } from '@/api/services/academics.service';
import { API_CONFIG } from '@/api/config';
import { space, T, tick } from '@/components/fluent';
import { Empty, SubScreen, firstName, useChild, useKit } from '@/components/parent/academicsKit';

type Card = { id: string; term: string; grade?: string | null; score?: number | null; date?: string; remarks: string; fileUrl?: string | null; fileName?: string | null };

const scoreColor = (s?: number | null, primary = '#2563EB') => (s == null ? '#94A3B8' : s >= 80 ? '#22C55E' : s >= 65 ? primary : s >= 50 ? '#F59E0B' : '#FF3B30');
const word = (s?: number | null) => (s == null ? '' : s >= 80 ? 'Excellent' : s >= 65 ? 'Good' : s >= 50 ? 'Fair' : 'Poor');
const when = (d?: string) => { try { return d ? format(new Date(d), 'd MMM yyyy') : ''; } catch { return ''; } };
/** A stored path like /uploads/x.pdf becomes a full link on the API host. */
const absolute = (u: string) => (/^https?:\/\//i.test(u) ? u : `${API_CONFIG.API_URL.replace(/\/$/, '')}${u.startsWith('/') ? '' : '/'}${u}`);

function Spark({ values, color, ring }: { values: number[]; color: string; ring: string }) {
  const w = 150, h = 60;
  if (!values.length) return null;
  const lo = Math.max(0, Math.min(...values) - 12), hi = Math.min(100, Math.max(...values) + 12);
  const y = (v: number) => h - 6 - ((v - lo) / Math.max(1, hi - lo)) * (h - 12);
  const pts = values.length === 1 ? [[6, y(values[0])], [w - 6, y(values[0])]] : values.map((v, i) => [6 + (i * (w - 12)) / (values.length - 1), y(v)]);
  const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  const [ex, ey] = pts[pts.length - 1];
  return (
    <Svg width={w} height={h}>
      <Path d={d} stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={values.length === 1 ? '2 6' : undefined} />
      <Circle cx={ex} cy={ey} r={6} fill={ring} />
      <Circle cx={ex} cy={ey} r={4.5} fill={color} />
    </Svg>
  );
}

/** A small paper page with a PDF stamp. */
function Paper({ on }: { on: boolean }) {
  const { palette, isDark } = useKit();
  return (
    <View style={{ width: 54, height: 70, borderRadius: 8, backgroundColor: isDark ? '#1F2937' : '#FFFFFF', borderWidth: 1, borderColor: palette.cardBorder, padding: 8, justifyContent: 'space-between', opacity: on ? 1 : 0.55 }}>
      <View style={{ gap: 4 }}>
        <View style={{ height: 3, width: '70%', borderRadius: 2, backgroundColor: palette.cardTertiary }} />
        <View style={{ height: 3, width: '100%', borderRadius: 2, backgroundColor: palette.cardTertiary }} />
        <View style={{ height: 3, width: '85%', borderRadius: 2, backgroundColor: palette.cardTertiary }} />
      </View>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 5, height: 14, borderRadius: 4, justifyContent: 'center', backgroundColor: '#EF4444' }}>
        <T style={{ fontSize: 8, lineHeight: 10, fontWeight: '800', color: '#fff', letterSpacing: 0.5 }}>PDF</T>
      </View>
    </View>
  );
}

export default function ReportCards() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette, isDark } = useKit();
  const { child } = useChild(studentId);
  const id = child?.id ?? '';
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ['parent', 'student', id, 'report-cards'], queryFn: () => academicsService.getReportCards({ studentId: id, limit: 20 }), enabled: !!id, staleTime: 120_000 });
  const cards: Card[] = useMemo(
    () => (Array.isArray(data) ? data : []).map((r: any) => ({ id: String(r.id), term: String(r.term || 'Report'), grade: r.grade, score: typeof r.score === 'number' ? Math.round(r.score) : null, date: r.date, remarks: String(r.details || ''), fileUrl: r.fileUrl || r.url || r.pdfUrl || null, fileName: r.fileName || null })).sort((a, b) => String(b.date).localeCompare(String(a.date))),
    [data],
  );
  const latest = cards[0];
  const scored = cards.filter((c) => c.score != null).slice(0, 6).reverse();
  const vals = scored.map((c) => c.score as number);
  const col = scoreColor(latest?.score, palette.primary);
  const hi = vals.length ? Math.max(...vals) : null, lo = vals.length ? Math.min(...vals) : null, avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;

  const open = (c: Card) => {
    tick();
    if (!c.fileUrl) return;
    Linking.openURL(absolute(c.fileUrl)).catch(() => Alert.alert('Couldn’t open the report', 'The file link isn’t working right now. Please try again later or contact the school.'));
  };
  const share = (c: Card) => { tick(); if (c.fileUrl) Share.share({ url: absolute(c.fileUrl), message: `${firstName(child?.firstName)} · ${c.term} report card\n${absolute(c.fileUrl)}` }).catch(() => {}); };

  return (
    <SubScreen title="Report cards" subtitle={firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'student', id, 'report-cards'] })}>
      {isLoading ? null : cards.length === 0 ? (
        <Empty icon="document-text-outline" title="No report cards yet" text={`${firstName(child?.firstName)}’s term reports appear here as soon as the school publishes them, and you’ll get a notification.`} />
      ) : (
        <>
          {/* Summary */}
          <View style={[card, { marginTop: space.lg }]}>
            <View style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T variant="captionStrong" tone="muted">Latest report · {latest.term}</T>
                {latest.score != null ? (
                  <>
                    <T style={{ fontSize: 52, lineHeight: 58, fontWeight: '700', letterSpacing: -1.2, color: palette.text }}>{latest.score}<T style={{ fontSize: 24, fontWeight: '700' }} tone="muted">%</T></T>
                    <T variant="bodyStrong" style={{ color: col }}>{word(latest.score)}{latest.grade ? ` · Grade ${latest.grade}` : ''}</T>
                  </>
                ) : (
                  <T style={{ fontSize: 26, lineHeight: 32, fontWeight: '700', marginTop: 6 }}>{latest.grade ? `Grade ${latest.grade}` : 'Published'}</T>
                )}
              </View>
              <Spark values={vals} color={col} ring={palette.card} />
            </View>
            {vals.length > 1 ? (
              <>
                <View style={hairline()} />
                <View style={{ flexDirection: 'row' }}>
                  {[['Highest', hi], ['Lowest', lo], ['Average', avg]].map(([label, v], n) => (
                    <React.Fragment key={String(label)}>
                      {n > 0 ? <View style={{ width: 1, backgroundColor: palette.cardBorder }} /> : null}
                      <View style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                        <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: n === 0 ? '#22C55E' : n === 1 ? '#F59E0B' : palette.primary }}>{v}%</T>
                        <T variant="caption" tone="muted">{label as string}</T>
                      </View>
                    </React.Fragment>
                  ))}
                </View>
              </>
            ) : null}
          </View>

          {/* Documents */}
          <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Documents</T>
          <View style={card}>
            {cards.map((c, n) => {
              const has = !!c.fileUrl;
              return (
                <View key={c.id}>
                  {n > 0 ? <View style={hairline(space.lg)} /> : null}
                  <TouchableOpacity activeOpacity={has ? 0.6 : 1} onPress={() => open(c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 14 }}>
                    <Paper on={has} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong" style={{ fontSize: 17 }} numberOfLines={1}>{c.term}</T>
                      <T variant="caption" tone="muted" numberOfLines={1}>{has ? `Published ${when(c.date)}` : `${when(c.date)} · not uploaded yet`}</T>
                      {c.fileName ? <T variant="caption" tone="muted" numberOfLines={1}>{c.fileName}</T> : null}
                      {c.score != null || c.grade ? (
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                          {c.score != null ? <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: 'center', backgroundColor: scoreColor(c.score, palette.primary) + '22' }}><T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: scoreColor(c.score, palette.primary) }}>{c.score}%</T></View> : null}
                          {c.grade ? <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: 'center', backgroundColor: palette.cardTertiary }}><T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: palette.text }}>Grade {c.grade}</T></View> : null}
                        </View>
                      ) : null}
                    </View>
                    {has ? (
                      <TouchableOpacity activeOpacity={0.7} onPress={() => share(c)} hitSlop={10} accessibilityLabel="Share" style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
                        <Ionicons name="share-outline" size={18} color={palette.text} />
                      </TouchableOpacity>
                    ) : <Ionicons name="lock-closed" size={16} color={palette.textMuted} />}
                  </TouchableOpacity>
                  {c.remarks ? (
                    <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: space.lg, marginBottom: space.md, padding: 12, borderRadius: 12, backgroundColor: palette.cardTertiary }}>
                      <View style={{ width: 3, borderRadius: 2, backgroundColor: palette.primary }} />
                      <View style={{ flex: 1 }}>
                        <T variant="captionStrong" tone="muted">Teacher’s remarks</T>
                        <T variant="body" style={{ fontSize: 14, lineHeight: 20, marginTop: 2 }}>{c.remarks}</T>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      )}
    </SubScreen>
  );
}
