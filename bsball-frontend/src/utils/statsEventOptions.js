// 数据排行赛事下拉选项（Issue #746）：过滤无名赛事（草稿/占位项不可辨识），并固定字段口径；不改动原数组
export function toStatsEventOptions(events) {
  if (!Array.isArray(events)) return [];
  return events
    .filter((ev) => ev && String(ev.name ?? '').trim())
    .map((ev) => ({
      id: ev.id,
      name: ev.name,
      season: ev.season,
      startDate: ev.startDate,
      endDate: ev.endDate
    }));
}
