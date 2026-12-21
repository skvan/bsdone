package com.bsball.model.dto;

import lombok.Data;

/**
 * 个人主场能力评分取数行：一名球员在一场比赛中的统计行，携带比赛日期、赛事/联盟归属与球员守位，
 * 供 Java 层按「场次级衰减」重新汇总加权统计；不直接等同于排行榜聚合结果。
 */
@Data
public class ClubhouseAbilityStatRow {
    private Long playerId;
    private Long gameId;
    private Long teamId;
    private Long eventId;
    private Long leagueId;
    private String gameday;
    private String position;
    private Integer isPitcher;
    private String positions;
    private String profilePositions;

    private Double pa;
    private Double ab;
    private Double h;
    private Double bbHp;
    private Double sb;
    private Double rbi;
    private Double doubles;
    private Double triples;
    private Double hr;
    private Double insideParkHr;
    private Double sf;
    private Double bb;
    private Double ibb;
    private Double hbp;
    private Double cs;

    private Double ip;
    private Double outsRecorded;
    private Double pitchH;
    private Double pitchBb;
    private Double pitchBbHp;
    private Double pitchHbp;
    private Double pitchSo;
    private Double pitchHr;
    private Double pitchInsideParkHr;
    private Double er;

    private Double defInn;
    private Double tc;
    private Double po;
    private Double a;
    private Double e;
    private Double dp;
    private Double pb;
    private Double catcherCs;
    private Double catcherSb;
    private Double fieldingGs;
}
