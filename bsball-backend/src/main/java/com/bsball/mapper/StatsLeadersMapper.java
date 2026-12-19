/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.mapper.StatsLeadersMapper
 *  com.bsball.model.dto.BattingLeaderDTO
 *  com.bsball.model.dto.FieldingLeaderDTO
 *  com.bsball.model.dto.PitchingLeaderDTO
 *  com.bsball.model.dto.StandingGameRowDTO
 *  org.apache.ibatis.annotations.Mapper
 *  org.apache.ibatis.annotations.Param
 */
package com.bsball.mapper;

import com.bsball.model.dto.BattingLeaderDTO;
import com.bsball.model.dto.FieldingLeaderDTO;
import com.bsball.model.dto.PitchingLeaderDTO;
import com.bsball.model.dto.StandingGameRowDTO;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface StatsLeadersMapper {
    public long countBattingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11, @Param(value="applyQualification") Boolean var12);

    public List<BattingLeaderDTO> selectBattingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11, @Param(value="applyQualification") Boolean var12, @Param(value="orderBySql") String var13, @Param(value="limit") int var14, @Param(value="offset") long var15);

    public long countPitchingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11, @Param(value="applyQualification") Boolean var12);

    public List<PitchingLeaderDTO> selectPitchingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11, @Param(value="applyQualification") Boolean var12, @Param(value="orderBySql") String var13, @Param(value="limit") int var14, @Param(value="offset") long var15);

    public long countFieldingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11);

    public List<FieldingLeaderDTO> selectFieldingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="playerKeyword") String var6, @Param(value="positionCode") String var7, @Param(value="homeAway") String var8, @Param(value="batterHand") String var9, @Param(value="pitcherHand") String var10, @Param(value="gameMode") String var11, @Param(value="orderBySql") String var12, @Param(value="limit") int var13, @Param(value="offset") long var14);

    public long countFieldingPositionLeaders(@Param(value="tenantId") Long tenantId, @Param(value="eventId") Long eventId, @Param(value="eventIds") List<Long> eventIds, @Param(value="years") List<String> years, @Param(value="teamIds") List<Long> teamIds, @Param(value="playerKeyword") String playerKeyword, @Param(value="positionCode") String positionCode, @Param(value="homeAway") String homeAway, @Param(value="gameMode") String gameMode, @Param(value="minOuts") Integer minOuts, @Param(value="qualificationMinOuts") Integer qualificationMinOuts);

    public List<Map<String, Object>> selectFieldingPositionLeadersPage(@Param(value="tenantId") Long tenantId, @Param(value="eventId") Long eventId, @Param(value="eventIds") List<Long> eventIds, @Param(value="years") List<String> years, @Param(value="teamIds") List<Long> teamIds, @Param(value="playerKeyword") String playerKeyword, @Param(value="positionCode") String positionCode, @Param(value="homeAway") String homeAway, @Param(value="gameMode") String gameMode, @Param(value="minOuts") Integer minOuts, @Param(value="qualificationMinOuts") Integer qualificationMinOuts, @Param(value="orderBySql") String orderBySql, @Param(value="limit") int limit, @Param(value="offset") long offset);

    public List<StandingGameRowDTO> selectStandingGames(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="gameMode") String var5);

    public long countTeamBattingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7);

    public List<Map<String, Object>> selectTeamBattingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7, @Param(value="orderBySql") String var8, @Param(value="limit") int var9, @Param(value="offset") long var10);

    public long countTeamPitchingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7);

    public List<Map<String, Object>> selectTeamPitchingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7, @Param(value="orderBySql") String var8, @Param(value="limit") int var9, @Param(value="offset") long var10);

    public long countTeamFieldingLeaders(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7);

    public List<Map<String, Object>> selectTeamFieldingLeadersPage(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="teamIds") List<Long> var5, @Param(value="homeAway") String var6, @Param(value="gameMode") String var7, @Param(value="orderBySql") String var8, @Param(value="limit") int var9, @Param(value="offset") long var10);

    public int selectMaxTeamScheduledGames(@Param(value="tenantId") Long var1, @Param(value="eventId") Long var2, @Param(value="eventIds") List<Long> var3, @Param(value="years") List<String> var4, @Param(value="gameMode") String var5);

    // 任務 #37：名冊全體球員數據（bs_player_team 當前段），不套排行資格線；含完全無逐場紀錄者。
    // 任務 #67：internalView=true 管理上下文（看全部，含私人賽事與不計排行比賽）；false 門戶上下文（僅正式賽事且計入排行）。
    // 任務 #806：statsScope 三態——僅 "private" 傳入（僅私人賽事；API 層校驗僅管理上下文可達），
    // 其他（null/official）傳 null 走 internalView/門戶既有分流。
    public long countTeamPlayerStats(@Param(value="tenantId") Long tenantId, @Param(value="teamId") Long teamId, @Param(value="eventId") Long eventId, @Param(value="eventIds") List<Long> eventIds, @Param(value="years") List<String> years, @Param(value="gameMode") String gameMode, @Param(value="internalView") boolean internalView, @Param(value="statsScope") String statsScope);

    public List<Map<String, Object>> selectTeamPlayerStatsPage(@Param(value="tenantId") Long tenantId, @Param(value="teamId") Long teamId, @Param(value="eventId") Long eventId, @Param(value="eventIds") List<Long> eventIds, @Param(value="years") List<String> years, @Param(value="gameMode") String gameMode, @Param(value="internalView") boolean internalView, @Param(value="statsScope") String statsScope, @Param(value="orderBySql") String orderBySql, @Param(value="limit") int limit, @Param(value="offset") long offset);
}

