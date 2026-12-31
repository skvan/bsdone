package com.bsball.utils;

import com.bsball.model.dto.PortalTrackEventCommand;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("PortalTrackValidator：埋点入参校验与清洗")
class PortalTrackValidatorTest {

    private static Map<String, Object> base(String type) {
        Map<String, Object> m = new HashMap<>();
        m.put("type", type);
        m.put("sessionId", "s-abc12345");
        m.put("pageKey", "PortalHome");
        m.put("featureKey", "portal_home");
        m.put("channel", "portal");
        return m;
    }

    private static java.util.List<Object> listOf(Object... items) {
        return new ArrayList<>(Arrays.asList(items));
    }

    @Test
    @DisplayName("空/非数组输入返回空列表")
    void emptyOrInvalidInput() {
        assertTrue(PortalTrackValidator.validateEvents(null).isEmpty());
        assertTrue(PortalTrackValidator.validateEvents("not-a-list").isEmpty());
        assertTrue(PortalTrackValidator.validateEvents(new ArrayList<>()).isEmpty());
    }

    @Test
    @DisplayName("超过 20 条截断为前 20 条")
    void truncatesToMaxEvents() {
        java.util.List<Object> raw = new ArrayList<>();
        for (int i = 0; i < 25; i++) raw.add(base("page_view"));
        assertEquals(PortalTrackValidator.MAX_EVENTS, PortalTrackValidator.validateEvents(raw).size());
    }

    @Test
    @DisplayName("非法 type / sessionId / pageKey 的条目被丢弃")
    void dropsInvalidEnvelope() {
        Map<String, Object> badType = base("click");
        Map<String, Object> badSession = base("page_view");
        badSession.put("sessionId", "short");
        Map<String, Object> badPage = base("page_view");
        badPage.put("pageKey", "1bad key");
        assertEquals(0, PortalTrackValidator.validateEvents(listOf(badType, badSession, badPage, "oops")).size());
    }

    @Test
    @DisplayName("featureKey 非法置空；channel 非法/缺失缺省 portal")
    void sanitizesFeatureAndChannel() {
        Map<String, Object> m = base("page_view");
        m.put("featureKey", "Bad-Key!");
        m.remove("channel");
        PortalTrackEventCommand cmd = PortalTrackValidator.validateEvents(listOf(m)).get(0);
        assertNull(cmd.featureKey());
        assertEquals("portal", cmd.channel());

        Map<String, Object> m2 = base("page_view");
        m2.put("channel", "member");
        assertEquals("member", PortalTrackValidator.validateEvents(listOf(m2)).get(0).channel());
        Map<String, Object> m3 = base("page_view");
        m3.put("channel", "admin");
        assertEquals("portal", PortalTrackValidator.validateEvents(listOf(m3)).get(0).channel());
    }

    @Test
    @DisplayName("action 必须带合法 actionKey，非法/缺失整条丢弃")
    void actionRequiresValidActionKey() {
        Map<String, Object> missing = base("action");
        Map<String, Object> bad = base("action");
        bad.put("actionKey", "Clubhouse Share");
        Map<String, Object> ok = base("action");
        ok.put("actionKey", "clubhouse.share_open");
        java.util.List<PortalTrackEventCommand> list = PortalTrackValidator.validateEvents(listOf(missing, bad, ok));
        assertEquals(1, list.size());
        assertEquals("clubhouse.share_open", list.get(0).actionKey());
    }

    @Test
    @DisplayName("pagePath 去 query/hash、非 / 开头置空、超长截断 256")
    void sanitizesPagePath() {
        Map<String, Object> m = base("page_view");
        m.put("pagePath", "/:tenantCode/stats?debug=1#top");
        PortalTrackEventCommand cmd = PortalTrackValidator.validateEvents(listOf(m)).get(0);
        assertEquals("/:tenantCode/stats", cmd.pagePath());

        Map<String, Object> noSlash = base("page_view");
        noSlash.put("pagePath", "players/1");
        assertNull(PortalTrackValidator.validateEvents(listOf(noSlash)).get(0).pagePath());

        Map<String, Object> longPath = base("page_view");
        longPath.put("pagePath", "/" + "a".repeat(400));
        assertEquals(256, PortalTrackValidator.validateEvents(listOf(longPath)).get(0).pagePath().length());
    }

    @Test
    @DisplayName("durationMs 仅 page_leave 生效：负值→0、超上限截断、非数字→null")
    void durationRules() {
        Map<String, Object> negative = base("page_leave");
        negative.put("durationMs", -5);
        assertEquals(0, PortalTrackValidator.validateEvents(listOf(negative)).get(0).durationMs());

        Map<String, Object> huge = base("page_leave");
        huge.put("durationMs", 9_999_999L);
        assertEquals(PortalTrackValidator.MAX_DURATION_MS, PortalTrackValidator.validateEvents(listOf(huge)).get(0).durationMs());

        Map<String, Object> nonNumber = base("page_leave");
        nonNumber.put("durationMs", "1200");
        assertNull(PortalTrackValidator.validateEvents(listOf(nonNumber)).get(0).durationMs());

        Map<String, Object> onView = base("page_view");
        onView.put("durationMs", 1200);
        assertNull(PortalTrackValidator.validateEvents(listOf(onView)).get(0).durationMs());
    }

    @Test
    @DisplayName("props 仅 action 生效：非对象置空、非标量剔除、字符串截断、键数上限")
    void propsSanitize() {
        Map<String, Object> page = base("page_view");
        page.put("props", Map.of("a", 1));
        assertNull(PortalTrackValidator.validateEvents(listOf(page)).get(0).props());

        Map<String, Object> nonMap = base("action");
        nonMap.put("actionKey", "clubhouse.share_open");
        nonMap.put("props", "text");
        assertNull(PortalTrackValidator.validateEvents(listOf(nonMap)).get(0).props());

        Map<String, Object> props = new LinkedHashMap<>();
        props.put("source", "header");
        props.put("count", 3);
        props.put("ok", true);
        props.put("nested", Map.of("x", 1));
        props.put("bad-key", "x");
        props.put("long", "x".repeat(100));
        Map<String, Object> action = base("action");
        action.put("actionKey", "clubhouse.share_open");
        action.put("props", props);
        Map<String, Object> clean = PortalTrackValidator.validateEvents(listOf(action)).get(0).props();
        assertNotNull(clean);
        assertEquals("header", clean.get("source"));
        assertEquals(3, ((Number) clean.get("count")).intValue());
        assertEquals(Boolean.TRUE, clean.get("ok"));
        assertFalse(clean.containsKey("nested"));
        assertFalse(clean.containsKey("bad-key"));
        assertEquals(64, ((String) clean.get("long")).length());

        Map<String, Object> many = new LinkedHashMap<>();
        for (int i = 0; i < 30; i++) many.put("k" + i, i);
        Map<String, Object> action2 = base("action");
        action2.put("actionKey", "clubhouse.share_open");
        action2.put("props", many);
        Map<String, Object> clean2 = PortalTrackValidator.validateEvents(listOf(action2)).get(0).props();
        assertTrue(clean2.size() <= PortalTrackValidator.MAX_PROPS_KEYS);
    }

    @Test
    @DisplayName("refPageKey 非法置空")
    void refPageKeySanitize() {
        Map<String, Object> m = base("page_view");
        m.put("refPageKey", "bad key!");
        assertNull(PortalTrackValidator.validateEvents(listOf(m)).get(0).refPageKey());
        Map<String, Object> ok = base("page_view");
        ok.put("refPageKey", "PortalStats");
        assertEquals("PortalStats", PortalTrackValidator.validateEvents(listOf(ok)).get(0).refPageKey());
    }

    @Test
    @DisplayName("爬虫/脚本 UA 判定与设备大类识别")
    void userAgentRules() {
        String chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
        assertFalse(PortalTrackValidator.isBotUserAgent(chrome));
        assertFalse(PortalTrackValidator.isBotUserAgent(null));
        assertTrue(PortalTrackValidator.isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"));
        assertTrue(PortalTrackValidator.isBotUserAgent("curl/8.4.0"));

        assertEquals("desktop", PortalTrackValidator.detectDeviceType(chrome));
        assertEquals("mobile", PortalTrackValidator.detectDeviceType("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"));
        assertEquals("tablet", PortalTrackValidator.detectDeviceType("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"));
        assertEquals("tablet", PortalTrackValidator.detectDeviceType("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"));
        assertEquals("mobile", PortalTrackValidator.detectDeviceType("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"));
        assertEquals("other", PortalTrackValidator.detectDeviceType(null));
    }
}
