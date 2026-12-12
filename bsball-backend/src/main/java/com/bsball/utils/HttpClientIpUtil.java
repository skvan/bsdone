package com.bsball.utils;

import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.regex.Pattern;

/**
 * 客户端 IP 解析：仅在可信代理场景读取转发头，避免 X-Forwarded-For 首跳被客户端伪造。
 */
public final class HttpClientIpUtil {

    private static final int MAX_IP_LENGTH = 128;
    private static final Pattern IPV4 = Pattern.compile(
            "^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$");
    private static final Pattern IPV6_CHARS = Pattern.compile("^[0-9a-fA-F:.]+$");

    private HttpClientIpUtil() {
    }

    public static String getClientIp(HttpServletRequest request) {
        return getClientIp(request, true);
    }

    /**
     * 解析客户端 IP。信任转发头时优先取 X-Real-IP（由 nginx 覆盖写入），
     * 否则取 X-Forwarded-For 最后一跳（最近代理追加的地址）；非法值回退 remoteAddr。
     */
    public static String getClientIp(HttpServletRequest request, boolean trustForwardedHeaders) {
        if (request == null) {
            return "unknown";
        }
        String remoteAddr = request.getRemoteAddr();
        if (trustForwardedHeaders && isTrustedProxyPeer(remoteAddr)) {
            String realIp = normalizeIp(request.getHeader("X-Real-IP"));
            if (realIp != null) {
                return realIp;
            }
            String xff = request.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                String[] hops = xff.split(",");
                for (int i = hops.length - 1; i >= 0; i--) {
                    String ip = normalizeIp(hops[i]);
                    if (ip != null) {
                        return ip;
                    }
                }
            }
        }
        return truncate(remoteAddr);
    }

    // 仅当直连对端是回环/内网代理时才信任转发头，降低后端端口意外直连暴露时的伪造风险
    private static boolean isTrustedProxyPeer(String remoteAddr) {
        if (remoteAddr == null || remoteAddr.isBlank()) {
            return false;
        }
        try {
            InetAddress address = InetAddress.getByName(remoteAddr);
            if (address.isLoopbackAddress() || address.isSiteLocalAddress() || address.isLinkLocalAddress()) {
                return true;
            }
            byte[] bytes = address.getAddress();
            if (bytes.length == 4) {
                int first = bytes[0] & 0xff;
                int second = bytes[1] & 0xff;
                // 100.64.0.0/10：SLB / 运营商级 NAT 常见回源网段
                return first == 100 && second >= 64 && second <= 127;
            }
            return bytes.length == 16 && (bytes[0] & 0xfe) == 0xfc;
        } catch (UnknownHostException e) {
            return false;
        }
    }

    private static String normalizeIp(String raw) {
        if (raw == null) {
            return null;
        }
        String value = raw.trim();
        if (value.isEmpty() || value.length() > MAX_IP_LENGTH) {
            return null;
        }
        if (value.startsWith("[")) {
            int end = value.indexOf(']');
            if (end <= 1) {
                return null;
            }
            String port = value.substring(end + 1);
            if (!port.isEmpty() && !(port.startsWith(":") && isDigits(port.substring(1)))) {
                return null;
            }
            value = value.substring(1, end);
        } else if (value.indexOf(':') > 0 && value.indexOf(':') == value.lastIndexOf(':') && value.indexOf('.') >= 0) {
            int colon = value.indexOf(':');
            if (isDigits(value.substring(colon + 1))) {
                value = value.substring(0, colon);
            }
        }
        if (IPV4.matcher(value).matches()) {
            return value;
        }
        if (value.indexOf(':') >= 0 && IPV6_CHARS.matcher(value).matches()) {
            try {
                InetAddress.getByName(value);
                return value;
            } catch (UnknownHostException e) {
                return null;
            }
        }
        return null;
    }

    private static boolean isDigits(String value) {
        if (value.isEmpty()) {
            return false;
        }
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c < '0' || c > '9') {
                return false;
            }
        }
        return true;
    }

    private static String truncate(String value) {
        if (value == null) {
            return "unknown";
        }
        return value.length() <= MAX_IP_LENGTH ? value : value.substring(0, MAX_IP_LENGTH);
    }
}
