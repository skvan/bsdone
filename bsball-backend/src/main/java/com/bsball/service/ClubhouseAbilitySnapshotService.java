package com.bsball.service;

import com.bsball.mapper.ClubhouseAbilityMapper;
import com.bsball.model.dto.ClubhouseAbilityStatRow;
import com.bsball.model.entity.ClubhouseAbilitySnapshot;
import com.bsball.repository.ClubhouseAbilitySnapshotRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 个人主场能力评估季度快照服务：按「租户 + 运动类型 + 联盟桶 + 季度」冻结评分基准。
 * <p>快照 payload 由 {@link ClubhouseAbilityCalculator#buildSnapshot} 生成，包含 d/K、FIP 常数、
 * 校准阈值与加权对比池行。季度内评分读取同一快照，不随其他球员的新比赛变化；下季度校准日重建。</p>
 */
@Service
@RequiredArgsConstructor
public class ClubhouseAbilitySnapshotService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {
    };

    private final ClubhouseAbilityMapper abilityMapper;
    private final ClubhouseAbilitySnapshotRepository snapshotRepository;
    private final ObjectMapper objectMapper;
    private final Map<String, Map<String, Object>> cache = new ConcurrentHashMap<>();
    private final Map<String, Object> locks = new ConcurrentHashMap<>();

    /**
     * 取当前季度快照；缺失时懒生成并持久化。按桶季度键加锁，仅阻塞同一桶的并发请求。
     */
    public Map<String, Object> getOrCreateSnapshot(Long tenantId, String gameMode, Long leagueKey) {
        return getOrCreateSnapshot(tenantId, gameMode, leagueKey, LocalDate.now(ZONE));
    }

    Map<String, Object> getOrCreateSnapshot(Long tenantId, String gameMode, Long leagueKey, LocalDate date) {
        String mode = normalizeMode(gameMode);
        long bucket = bucketOf(leagueKey);
        String quarter = quarterOf(date);
        String key = cacheKey(tenantId, mode, bucket, quarter);
        Map<String, Object> cached = cache.get(key);
        if (cached != null) {
            return cached;
        }
        Object lock = locks.computeIfAbsent(key, k -> new Object());
        synchronized (lock) {
            cached = cache.get(key);
            if (cached != null) {
                return cached;
            }
            ClubhouseAbilitySnapshot saved = findSnapshot(tenantId, mode, bucket, quarter);
            if (saved != null) {
                Map<String, Object> loaded = parse(saved.getPayload());
                remember(tenantId, mode, bucket, quarter, loaded);
                return loaded;
            }
            List<ClubhouseAbilityStatRow> bucketRows = abilityMapper.selectStatRows(
                    tenantId, mode, null, null, null, bucket);
            if (bucketRows.isEmpty()) {
                return null;
            }
            Map<String, Object> snapshot = ClubhouseAbilityCalculator.buildSnapshot(
                    bucketRows, bucket, mode, quarter);
            saveSnapshot(tenantId, mode, bucket, quarter, snapshot);
            remember(tenantId, mode, bucket, quarter, snapshot);
            return snapshot;
        }
    }

    /**
     * 季度校准任务入口：为当前租户、运动类型下所有有数据的联盟桶生成当季快照；
     * 已存在当季快照的桶跳过（仅查联盟桶列表，不加载全量统计行）。
     *
     * @return 本次新生成快照的桶数量
     */
    public int ensureQuarterSnapshots(Long tenantId, String gameMode, LocalDate date) {
        String mode = normalizeMode(gameMode);
        String quarter = quarterOf(date);
        List<Long> buckets = abilityMapper.selectLeagueKeys(tenantId, mode);
        int generated = 0;
        for (Long bucket : buckets) {
            long key = bucketOf(bucket);
            String cacheKey = cacheKey(tenantId, mode, key, quarter);
            if (cache.containsKey(cacheKey) || findSnapshot(tenantId, mode, key, quarter) != null) {
                continue;
            }
            Map<String, Object> snapshot = getOrCreateSnapshot(tenantId, mode, key, date);
            if (snapshot != null) {
                generated++;
            }
        }
        return generated;
    }

    static String quarterOf(LocalDate date) {
        LocalDate target = date == null ? LocalDate.now(ZONE) : date;
        int quarter = (target.getMonthValue() - 1) / 3 + 1;
        return target.getYear() + "-Q" + quarter;
    }

    static String normalizeMode(String raw) {
        if (raw == null || raw.isBlank()) {
            return "BASEBALL";
        }
        String mode = raw.trim().toUpperCase(Locale.ROOT);
        return "SOFTBALL".equals(mode) ? "SOFTBALL" : "BASEBALL";
    }

    private void remember(Long tenantId, String mode, long bucket, String quarter,
            Map<String, Object> snapshot) {
        String key = cacheKey(tenantId, mode, bucket, quarter);
        cache.put(key, snapshot);
        String prefix = tenantId + "|" + mode + "|" + bucket + "|";
        cache.keySet().removeIf(k -> k.startsWith(prefix) && !k.equals(key));
    }

    private void saveSnapshot(Long tenantId, String mode, long bucket, String quarter,
            Map<String, Object> snapshot) {
        ClubhouseAbilitySnapshot entity = new ClubhouseAbilitySnapshot();
        entity.setTenantId(tenantId);
        entity.setGameMode(mode);
        entity.setLeagueId(bucket);
        entity.setQuarter(quarter);
        entity.setPayload(serialize(snapshot));
        snapshotRepository.save(entity);
    }

    private String serialize(Map<String, Object> snapshot) {
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("个人主场评分快照序列化失败", ex);
        }
    }

    private Map<String, Object> parse(String payload) {
        try {
            Map<String, Object> parsed = objectMapper.readValue(payload, MAP_TYPE);
            return parsed == null ? new LinkedHashMap<>() : parsed;
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("个人主场评分快照解析失败", ex);
        }
    }

    private static long bucketOf(Long leagueId) {
        return leagueId == null ? 0L : leagueId;
    }

    private ClubhouseAbilitySnapshot findSnapshot(Long tenantId, String mode, long leagueId,
            String quarter) {
        Optional<ClubhouseAbilitySnapshot> found = snapshotRepository
                .findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                        tenantId, mode, leagueId, quarter);
        return found.orElse(null);
    }

    private static String cacheKey(Long tenantId, String mode, long bucket, String quarter) {
        return tenantId + "|" + mode + "|" + bucket + "|" + quarter;
    }
}
