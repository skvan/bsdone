package com.bsball.utils;

import com.bsball.model.dto.PortalTrackEventCommand;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 用户行为埋点入参校验与清洗（纯函数）。
 * 规则：设计文档 §5.2——非法条目丢弃，可选字段非法置空。
 */
public final class PortalTrackValidator {

    public static final int MAX_EVENTS = 20;
    public static final int MAX_DURATION_MS = 1_800_000;
    public static final int MAX_PAGE_PATH = 256;
    public static final int MAX_STRING_PROP_LENGTH = 64;
    public static final int MAX_PROPS_KEYS = 12;
    public static final int MAX_PROPS_BYTES = 1024;

    private static final Set<String> EVENT_TYPES = Set.of("page_view", "page_leave", "action");
    private static final Set<String> CHANNELS = Set.of("portal", "member");
    private static final Pattern SESSION_ID = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");
    private static final Pattern PAGE_KEY = Pattern.compile("^[A-Za-z][A-Za-z0-9_.-]{0,63}$");
    private static final Pattern FEATURE_KEY = Pattern.compile("^[a-z][a-z0-9_]{0,47}$");
    private static final Pattern ACTION_KEY = Pattern.compile("^[a-z][a-z0-9_]*(\\.[a-z0-9_]+){1,3}$");
    private static final Pattern PROP_KEY = Pattern.compile("^[A-Za-z][A-Za-z0-9_]{0,31}$");
    private static final Pattern BOT_UA = Pattern.compile(
            "(?i)(bot|crawler|spider|slurp|bingpreview|headlesschrome|python-requests|curl/|wget|httpclient)");

    private PortalTrackValidator() {
    }

    /**
     * 校验并清洗前端上报的 events 数组；非法条目丢弃，最多返回 MAX_EVENTS 条。
     *
     * @param rawEvents 请求体 events 字段（期望为 List）
     * @return 可入库指令列表（永不为 null）
     */
    public static List<PortalTrackEventCommand> validateEvents(Object rawEvents) {
        List<PortalTrackEventCommand> out = new ArrayList<>();
        if (!(rawEvents instanceof List<?> list) || list.isEmpty()) {
            return out;
        }
        int limit = Math.min(list.size(), MAX_EVENTS);
        for (int i = 0; i < limit; i++) {
            Object item = list.get(i);
            if (!(item instanceof Map<?, ?> raw)) {
                continue;
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> map = (Map<String, Object>) raw;
            PortalTrackEventCommand cmd = validateOne(map);
            if (cmd != null) {
                out.add(cmd);
            }
        }
        return out;
    }

    private static PortalTrackEventCommand validateOne(Map<String, Object> map) {
        String type = str(map.get("type"));
        if (type == null || !EVENT_TYPES.contains(type)) {
            return null;
        }
        String sessionId = str(map.get("sessionId"));
        if (sessionId == null || !SESSION_ID.matcher(sessionId).matches()) {
            return null;
        }
        String pageKey = str(map.get("pageKey"));
        if (pageKey == null || !PAGE_KEY.matcher(pageKey).matches()) {
            return null;
        }
        String featureKey = matchOrNull(str(map.get("featureKey")), FEATURE_KEY);
        String channel = str(map.get("channel"));
        if (channel == null || !CHANNELS.contains(channel)) {
            channel = "portal";
        }
        String actionKey = null;
        if ("action".equals(type)) {
            actionKey = str(map.get("actionKey"));
            if (actionKey == null || actionKey.length() > 64 || !ACTION_KEY.matcher(actionKey).matches()) {
                return null;
            }
        }
        String pagePath = sanitizePath(str(map.get("pagePath")));
        String refPageKey = matchOrNull(str(map.get("refPageKey")), PAGE_KEY);
        Integer durationMs = "page_leave".equals(type) ? sanitizeDuration(map.get("durationMs")) : null;
        Map<String, Object> props = "action".equals(type) ? sanitizeProps(map.get("props")) : null;
        return new PortalTrackEventCommand(type, sessionId, pageKey, pagePath, featureKey, actionKey,
                refPageKey, channel, durationMs, props);
    }

    private static String str(Object value) {
        if (!(value instanceof String s)) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static String matchOrNull(String value, Pattern pattern) {
        return value != null && pattern.matcher(value).matches() ? value : null;
    }

    /**
     * 访客 ID 合法性判定（portal_vid Cookie：8~64 位 [A-Za-z0-9_-]，与会话 ID 规则一致）。
     *
     * @param visitorId 访客 ID
     * @return true 表示合法
     */
    public static boolean isValidVisitorId(String visitorId) {
        return visitorId != null && SESSION_ID.matcher(visitorId).matches();
    }

    private static String sanitizePath(String raw) {
        if (raw == null) {
            return null;
        }
        String p = raw;
        int q = p.indexOf('?');
        if (q >= 0) {
            p = p.substring(0, q);
        }
        int h = p.indexOf('#');
        if (h >= 0) {
            p = p.substring(0, h);
        }
        if (!p.startsWith("/")) {
            return null;
        }
        return p.length() > MAX_PAGE_PATH ? p.substring(0, MAX_PAGE_PATH) : p;
    }

    private static Integer sanitizeDuration(Object raw) {
        if (!(raw instanceof Number n)) {
            return null;
        }
        double v = n.doubleValue();
        if (Double.isNaN(v) || Double.isInfinite(v)) {
            return null;
        }
        if (v <= 0) {
            return 0;
        }
        return v >= MAX_DURATION_MS ? MAX_DURATION_MS : (int) Math.round(v);
    }

    private static Map<String, Object> sanitizeProps(Object raw) {
        if (!(raw instanceof Map<?, ?> src) || src.isEmpty()) {
            return null;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        int bytes = 2;
        for (Map.Entry<?, ?> e : src.entrySet()) {
            if (out.size() >= MAX_PROPS_KEYS) {
                break;
            }
            if (!(e.getKey() instanceof String key) || !PROP_KEY.matcher(key).matches()) {
                continue;
            }
            Object clean = cleanScalar(e.getValue());
            if (clean == null) {
                continue;
            }
            int add = key.getBytes(StandardCharsets.UTF_8).length + 4 + valueBytes(clean);
            if (bytes + add > MAX_PROPS_BYTES) {
                break;
            }
            bytes += add;
            out.put(key, clean);
        }
        return out.isEmpty() ? null : out;
    }

    private static Object cleanScalar(Object v) {
        if (v instanceof String s) {
            return s.length() > MAX_STRING_PROP_LENGTH ? s.substring(0, MAX_STRING_PROP_LENGTH) : s;
        }
        if (v instanceof Boolean b) {
            return b;
        }
        if (v instanceof Number n) {
            double d = n.doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) {
                return null;
            }
            return n instanceof Integer || n instanceof Long ? n : d;
        }
        return null;
    }

    private static int valueBytes(Object v) {
        if (v instanceof String s) {
            return s.getBytes(StandardCharsets.UTF_8).length + 2;
        }
        return 8;
    }

    /**
     * 明显非浏览器 UA（爬虫/脚本/无头浏览器）判定：命中则整批丢弃。
     *
     * @param userAgent 请求 User-Agent
     * @return true 表示应丢弃
     */
    public static boolean isBotUserAgent(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return false;
        }
        return BOT_UA.matcher(userAgent).find();
    }

    /**
     * 按 UA 粗分设备大类。
     *
     * @param userAgent 请求 User-Agent
     * @return mobile / tablet / desktop / other
     */
    public static String detectDeviceType(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "other";
        }
        String ua = userAgent.toLowerCase(Locale.ROOT);
        if (ua.contains("ipad") || ua.contains("tablet") || ua.contains("playbook") || ua.contains("silk")) {
            return "tablet";
        }
        if (ua.contains("android") && !ua.contains("mobile")) {
            return "tablet";
        }
        if (ua.contains("mobi") || ua.contains("iphone") || ua.contains("ipod") || ua.contains("android")
                || ua.contains("blackberry") || ua.contains("phone")) {
            return "mobile";
        }
        if (ua.contains("mozilla/") || ua.contains("windows nt") || ua.contains("macintosh")
                || ua.contains("x11") || ua.contains("linux")) {
            return "desktop";
        }
        return "other";
    }
}
