package com.bsball.config;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

class WebConfigCorsTest {

    private static final String[] DEFAULTS = {
            "https://bsdone.com", "https://www.bsdone.com", "https://*.bsdone.com",
            "http://localhost:[*]", "http://127.0.0.1:[*]"
    };

    @Test
    @DisplayName("CORS 默认只放行本站域名与本地开发")
    void defaultsToKnownOrigins() {
        WebConfig config = new WebConfig(Path.of("uploads"));
        assertArrayEquals(DEFAULTS, config.resolveAllowedOriginPatterns());
    }

    @Test
    @DisplayName("CORS 来源可通过配置覆盖并去空白")
    void usesConfiguredOrigins() {
        WebConfig config = new WebConfig(Path.of("uploads"));
        ReflectionTestUtils.setField(config, "allowedOriginPatternsConfig", " https://example.com , , http://localhost:[*] ");
        assertArrayEquals(new String[]{"https://example.com", "http://localhost:[*]"}, config.resolveAllowedOriginPatterns());
    }

    @Test
    @DisplayName("空配置回退默认值")
    void blankConfigFallsBackToDefaults() {
        WebConfig config = new WebConfig(Path.of("uploads"));
        ReflectionTestUtils.setField(config, "allowedOriginPatternsConfig", "  ");
        assertArrayEquals(DEFAULTS, config.resolveAllowedOriginPatterns());
    }

    @SuppressWarnings("unchecked")
    @Test
    @DisplayName("CORS 注册结果与配置一致，且拒绝非白名单来源")
    void registersResolvedPatterns() {
        WebConfig config = new WebConfig(Path.of("uploads"));
        CorsRegistry registry = new CorsRegistry();
        config.addCorsMappings(registry);
        Map<String, CorsConfiguration> configurations =
                (Map<String, CorsConfiguration>) ReflectionTestUtils.invokeMethod(registry, "getCorsConfigurations");
        CorsConfiguration cors = configurations.get("/**");
        assertArrayEquals(DEFAULTS, cors.getAllowedOriginPatterns().toArray(String[]::new));
        assertEquals(Boolean.TRUE, cors.getAllowCredentials());
        assertEquals("https://bsdone.com", cors.checkOrigin("https://bsdone.com"));
        assertEquals("http://localhost:3000", cors.checkOrigin("http://localhost:3000"));
        assertEquals("https://foo.bsdone.com", cors.checkOrigin("https://foo.bsdone.com"));
        assertNull(cors.checkOrigin("https://bsdone.com.evil.com"));
        assertNull(cors.checkOrigin("https://evil.example"));
    }
}
