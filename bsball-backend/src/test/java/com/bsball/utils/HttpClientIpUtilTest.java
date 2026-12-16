package com.bsball.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class HttpClientIpUtilTest {

    private static HttpServletRequest request(String realIp, String xff, String remoteAddr) {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader("X-Real-IP")).thenReturn(realIp);
        when(request.getHeader("X-Forwarded-For")).thenReturn(xff);
        when(request.getRemoteAddr()).thenReturn(remoteAddr);
        return request;
    }

    @Test
    @DisplayName("优先使用 nginx 覆盖写入的 X-Real-IP")
    void prefersRealIp() {
        assertEquals("9.9.9.9", HttpClientIpUtil.getClientIp(request("9.9.9.9", "1.1.1.1, 2.2.2.2", "127.0.0.1")));
    }

    @Test
    @DisplayName("XFF 首跳可伪造：取最后一跳")
    void takesLastXffHop() {
        assertEquals("2.2.2.2", HttpClientIpUtil.getClientIp(request(null, "1.1.1.1, 2.2.2.2", "127.0.0.1")));
        assertEquals("2.2.2.2", HttpClientIpUtil.getClientIp(request("::::", "1.1.1.1, 2.2.2.2", "127.0.0.1")));
    }

    @Test
    @DisplayName("公网直连对端不信任转发头，避免伪造 IP")
    void ignoresHeadersFromPublicPeer() {
        assertEquals("8.8.8.8", HttpClientIpUtil.getClientIp(request("9.9.9.9", "1.1.1.1, 2.2.2.2", "8.8.8.8")));
    }

    @Test
    @DisplayName("内网代理对端信任 X-Real-IP")
    void trustsHeadersFromPrivatePeer() {
        assertEquals("9.9.9.9", HttpClientIpUtil.getClientIp(request("9.9.9.9", null, "10.0.0.5")));
        assertEquals("9.9.9.9", HttpClientIpUtil.getClientIp(request("9.9.9.9", null, "100.64.0.5")));
    }

    @Test
    @DisplayName("非法转发头回退到 remoteAddr")
    void fallsBackWhenHeadersInvalid() {
        assertEquals("127.0.0.1", HttpClientIpUtil.getClientIp(request("evil; DROP", "x, y", "127.0.0.1")));
        assertEquals("127.0.0.1", HttpClientIpUtil.getClientIp(request("::::", null, "127.0.0.1")));
    }

    @Test
    @DisplayName("不信任转发头时始终使用 remoteAddr")
    void ignoresHeadersWhenNotTrusted() {
        assertEquals("127.0.0.1", HttpClientIpUtil.getClientIp(request("9.9.9.9", "8.8.8.8", "127.0.0.1"), false));
    }

    @Test
    @DisplayName("支持 IPv4 端口与方括号 IPv6")
    void supportsPortAndIpv6() {
        assertEquals("1.2.3.4", HttpClientIpUtil.getClientIp(request("1.2.3.4:8080", null, "127.0.0.1")));
        assertEquals("::1", HttpClientIpUtil.getClientIp(request("[::1]:8080", null, "127.0.0.1")));
    }

    @Test
    @DisplayName("null 请求返回 unknown")
    void handlesNullRequest() {
        assertEquals("unknown", HttpClientIpUtil.getClientIp(null));
    }
}
