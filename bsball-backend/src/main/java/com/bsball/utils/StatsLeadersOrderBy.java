/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.utils.StatsLeadersOrderBy
 */
package com.bsball.utils;

import java.util.Locale;
import java.util.Set;

/*
 * Exception performing whole class analysis ignored.
 */
public final class StatsLeadersOrderBy {
    private static final String TIE_BREAK_PLAYER = ", q.gp DESC, q.playerid ASC";
    private static final Set<String> BATTING = Set.of("gp", "pa", "ab", "r", "h", "doubles", "triples", "hr", "insideParkHr", "gdp", "sh", "sf", "rbi", "bb", "ibb", "hbp", "io", "so", "sb", "cs", "avg", "obp", "slg", "ops", "tb");
    private static final Set<String> PITCHING = Set.of("w", "l", "era", "gp", "gs", "cg", "sv", "svo", "ip", "pitchH", "pitchDoubles", "pitchTriples", "pitchR", "er", "unearnedR", "pendingR", "pitchHr", "pitchInsideParkHr", "pitchSh", "pitchSf", "pitchHbp", "pitchBb", "pitchIbb", "pitchIo", "pitchSo", "whip", "pitchPa", "pitchBf", "np");
    private static final Set<String> FIELDING = Set.of("gp", "gs", "inn", "tc", "po", "a", "e", "dp",
            "pb", "catcherCs", "catcherSb", "tcPct");

    private StatsLeadersOrderBy() {
    }

    private static String dir(String sortOrder) {
        if (sortOrder != null && sortOrder.toLowerCase(Locale.ROOT).startsWith("asc")) {
            return "ASC";
        }
        return "DESC";
    }

    public static String batting(String sortProp, String sortOrder) {
        String p;
        String d = StatsLeadersOrderBy.dir((String)sortOrder);
        String string = p = sortProp == null ? "avg" : sortProp.trim();
        if (!BATTING.contains(p)) {
            p = "avg";
            d = "DESC";
        }
        return (switch (p) {
            case "ops" -> String.format("CASE WHEN (q.obp + q.slg) IS NULL THEN 1 ELSE 0 END, (q.obp + q.slg) %s", d);
            default -> String.format("CASE WHEN q.%s IS NULL THEN 1 ELSE 0 END, q.%s %s", p, p, d);
        }) + ", q.gp DESC, q.playerid ASC";
    }

    public static String pitching(String sortProp, String sortOrder) {
        String p;
        String d = StatsLeadersOrderBy.dir((String)sortOrder);
        String string = p = sortProp == null ? "era" : sortProp.trim();
        if (!PITCHING.contains(p)) {
            p = "era";
            d = "ASC";
        }
        // Issue #763：与打击榜一致加 NULL 置后守卫。去掉资格线后 outs=0 的行 whip/era 为 NULL，
        // PostgreSQL 默认 DESC 时 NULL 在前，会导致空值行置顶。
        String col = "pitchInsideParkHr".equals(p) ? "q.pitch_inside_park_hr" : "q." + p;
        return String.format("CASE WHEN %s IS NULL THEN 1 ELSE 0 END, %s %s", col, col, d) + ", q.gp DESC, q.playerid ASC";
    }

    public static String fieldingPositions(String sortProp, String sortOrder) {
        String p = sortProp == null ? "inn" : sortProp.trim();
        String d = StatsLeadersOrderBy.dir((String)sortOrder);
        if (!FIELDING.contains(p)) {
            p = "inn";
            d = "DESC";
        }
        String col = switch (p) {
            case "inn" -> "outs";
            case "tcPct" -> "tcpct";
            case "catcherCs" -> "catchercs";
            case "catcherSb" -> "catchersb";
            default -> p;
        };
        return "q." + col + " " + d + ", q.gp DESC, q.playerid ASC, q.position ASC, q.teamid ASC";
    }

    public static String fielding(String sortProp, String sortOrder) {
        String p;
        String d = StatsLeadersOrderBy.dir((String)sortOrder);
        String string = p = sortProp == null ? "tc" : sortProp.trim();
        if (!FIELDING.contains(p)) {
            p = "tc";
            d = "DESC";
        }
        Object primary = "tc".equals(p) || "po".equals(p) || "a".equals(p) || "e".equals(p) ? String.format("CASE WHEN q.%s IS NULL THEN 1 ELSE 0 END ASC, q.%s %s", p, p, d) : "q." + p + " " + d;
        return (String)primary + ", q.gp DESC, q.playerid ASC";
    }
}

