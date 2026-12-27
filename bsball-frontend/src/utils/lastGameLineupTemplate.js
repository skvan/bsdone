// 上一场比赛阵容模板（Issue #215）：从已完赛（final）official 赛事的 live-snapshot 还原先发阵容模板
// 纯函数，无外部依赖，node --test 可直接加载
const MAX_SLOTS = 12;

function toPositiveId(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function rowIdOf(row) {
  if (!row || typeof row !== 'object') return null;
  return toPositiveId(row.id) ?? toPositiveId(row.playerId);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function nonEmptyText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function hasStartingPosition(row) {
  return row?.startingPosition != null && String(row.startingPosition).trim() !== '';
}

function hasOwnKey(obj, key) {
  return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
}

function normPosition(value) {
  return nonEmptyText(value).toUpperCase();
}

// 快照写入侧（LiveGame.js ensureStartingPositions → normalizeFieldingPosition）把 DH/PH/EP 等
// 非守备先发归一为空串；模板还原时需要映射回合法守位，否则「一键套用」后守位为空、阵容校验报
// 「未指定守备位置」无法开始录入。行上当前守位仍为非守备（DH/EP）就沿用，否则按 DH 还原
// （DH 在棒球与垒球规则集中均合法）；被换下/改守其他位置的先发不再回退赛中 position。
function nonFieldingStarterPosition(row) {
  const current = normPosition(row?.position);
  return current === 'DH' || current === 'EP' ? current : 'DH';
}

function normalizedGameTime(value) {
  const text = nonEmptyText(value);
  return text ? text.replace(' ', 'T') : '';
}

function compareIdDesc(a, b) {
  const ra = a?.id;
  const rb = b?.id;
  const na = ra == null || ra === '' ? NaN : Number(ra);
  const nb = rb == null || rb === '' ? NaN : Number(rb);
  if (Number.isFinite(na) && Number.isFinite(nb)) return nb - na;
  return String(rb ?? '').localeCompare(String(ra ?? ''));
}

/**
 * 取该队最近的已完赛正式赛事（排除当前场次，gameTime 倒序，缺失/空排后，同时间按 id 倒序）。
 * 不修改入参数组；返回截取前 limit 条的新数组。
 */
export function pickFinalGamesForTeam(games, { excludeGameId, limit = 5 } = {}) {
  const exclude = excludeGameId == null ? null : String(excludeGameId);
  const rows = asArray(games).filter((g) => {
    if (!g || typeof g !== 'object' || g.status !== 'final') return false;
    return exclude == null || String(g.id) !== exclude;
  });
  rows.sort((a, b) => {
    const ta = normalizedGameTime(a.gameTime);
    const tb = normalizedGameTime(b.gameTime);
    if (ta !== tb) {
      if (!ta) return 1;
      if (!tb) return -1;
      return tb.localeCompare(ta);
    }
    return compareIdDesc(a, b);
  });
  const n = Number(limit);
  const max = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 5;
  return rows.slice(0, max);
}

/**
 * 从 live-snapshot（对象或 JSON 字符串）还原该队的先发阵容模板：
 * { slots: [{ playerId, position }], benchPlayerIds: [...], pitcherId }；
 * 无有效先发 / 无法判定主客队 / 快照非法时返回 null。
 */
export function templateFromLastGameSnapshot(snapshot, { teamId } = {}) {
  let snap = snapshot;
  if (typeof snap === 'string') {
    if (!snap.trim()) return null;
    try {
      snap = JSON.parse(snap);
    } catch {
      return null;
    }
  }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return null;
  if (teamId == null || String(teamId).trim() === '') return null;

  const setup = snap.setupForm && typeof snap.setupForm === 'object' ? snap.setupForm : {};
  let side;
  if (setup.homeTeamId != null && String(setup.homeTeamId) === String(teamId)) side = 'home';
  else if (setup.awayTeamId != null && String(setup.awayTeamId) === String(teamId)) side = 'away';
  else return null;

  const lineupRows = asArray(snap[`${side}Lineup`]);
  const benchRows = asArray(snap[`${side}Bench`]);
  const quickRecordStarters = asArray(snap.quickRecordLineupStarters?.[side]);
  const rawStarterIds = asArray(snap[`${side}LineupStarterIds`])
    .slice(0, MAX_SLOTS)
    .map((v) => toPositiveId(v));
  const starterFpId = toPositiveId(snap[`${side}StarterFpId`]);
  const fieldingPitcherId = toPositiveId(snap[`${side}FieldingPitcherId`]);

  const findByPlayerId = (rows, playerId) => rows.find((row) => rowIdOf(row) === playerId) ?? null;

  // 先发守位口径：行上存在 startingPosition 键即视为已冻结（含空串，如 DH/EP 先发，
  // 不再回退到赛中改动的当前 position）；仅无该键的旧快照/quickRecord/草稿才依次回退
  // quickRecord 先发 position → 当前行 position。
  // 空串还原为合法非守备守位（见 nonFieldingStarterPosition），避免套用后守位为空校验不过。
  function resolveStarterPosition(playerId) {
    const lineupRow = findByPlayerId(lineupRows, playerId);
    const benchRow = findByPlayerId(benchRows, playerId);
    const qrRow = findByPlayerId(quickRecordStarters, playerId);
    for (const row of [lineupRow, benchRow]) {
      if (hasOwnKey(row, 'startingPosition')) {
        return normPosition(row.startingPosition) || nonFieldingStarterPosition(row);
      }
    }
    const qrPosition = normPosition(qrRow?.position);
    if (qrPosition) return qrPosition;
    return normPosition(lineupRow?.position) || normPosition(benchRow?.position) || '';
  }

  let slots = [];
  let starterIdSet = new Set();
  if (rawStarterIds.some((id) => id != null)) {
    starterIdSet = new Set(rawStarterIds.filter((id) => id != null).map(String));
    slots = rawStarterIds.map((playerId) => (
      playerId == null
        ? { playerId: null, position: '' }
        : { playerId, position: resolveStarterPosition(playerId) }
    ));
    // 末尾连续空槽截掉；中间空槽保留，用于对齐后续棒次
    while (slots.length && slots[slots.length - 1].playerId == null) slots.pop();
  } else {
    // 未开赛草稿 / 缺失 starterIds：回退用当前 lineup 行
    const seen = new Set();
    for (const row of lineupRows) {
      const id = rowIdOf(row);
      if (id == null || seen.has(String(id))) continue;
      seen.add(String(id));
      starterIdSet.add(String(id));
      slots.push({
        playerId: id,
        position: hasOwnKey(row, 'startingPosition')
          ? (normPosition(row.startingPosition) || nonFieldingStarterPosition(row))
          : normPosition(row.position),
      });
    }
  }
  if (!slots.some((slot) => slot.playerId != null && slot.playerId > 0)) return null;

  // 先发投手：StarterFpId → 打线 P 槽 → bench 行 startingPosition==='P'（DH 制）→ 守备投手
  let pitcherId = starterFpId;
  if (pitcherId == null) {
    const pSlot = slots.find((slot) => slot.playerId != null && normPosition(slot.position) === 'P');
    pitcherId = pSlot ? pSlot.playerId : null;
  }
  if (pitcherId == null) {
    const benchPitcher = benchRows.find((row) => rowIdOf(row) != null && normPosition(row?.startingPosition) === 'P');
    pitcherId = benchPitcher ? rowIdOf(benchPitcher) : null;
  }
  if (pitcherId == null) pitcherId = fieldingPitcherId;

  const unavailableIds = new Set(
    asArray(snap[`${side}UnavailablePlayerIds`])
      .map((v) => toPositiveId(v))
      .filter((v) => v != null)
      .map(String)
  );
  const benchPlayerIds = [];
  const benchSeen = new Set();
  for (const row of benchRows) {
    const id = rowIdOf(row);
    if (id == null) continue;
    const key = String(id);
    if (benchSeen.has(key) || starterIdSet.has(key) || unavailableIds.has(key)) continue;
    if (row.unavailable === true || hasStartingPosition(row)) continue;
    if (pitcherId != null && key === String(pitcherId)) continue;
    benchSeen.add(key);
    benchPlayerIds.push(id);
  }

  return { slots, benchPlayerIds, pitcherId };
}
