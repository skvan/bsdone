package com.bsball.repository;

import com.bsball.model.entity.PlayerTeam;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlayerTeamRepository
extends JpaRepository<PlayerTeam, Long> {
    public List<PlayerTeam> findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(Long playerId);

    public List<PlayerTeam> findByPlayerIdInAndDeletedAtIsNullOrderBySortAscIdAsc(Collection<Long> playerIds);

    public List<PlayerTeam> findByPlayerIdInAndDeletedAtIsNullAndCurrentTrue(Collection<Long> playerIds);

    /** 按球队批量取经历行（含非 current，供报名等场景校验归属与取该队背号）。 */
    public List<PlayerTeam> findByTeamIdAndDeletedAtIsNullAndPlayerIdIn(Long teamId, Collection<Long> playerIds);

    public Optional<PlayerTeam> findFirstByPlayerIdAndTeamIdAndDeletedAtIsNotNullOrderByIdDesc(Long playerId, Long teamId);

    @Query(value="select e.teamId from PlayerTeam e where e.deletedAt is null and e.playerId = :playerId and e.current = true order by e.sort asc, e.id asc")
    public List<Long> findCurrentTeamIdsByPlayerId(@Param(value="playerId") Long playerId);

    @Query(value="select count(e) from PlayerTeam e where e.deletedAt is null and e.playerId = :playerId and e.current = true and e.teamId = :teamId")
    public long countCurrentEntry(@Param(value="playerId") Long playerId, @Param(value="teamId") Long teamId);

    @Query(value="select count(e) from PlayerTeam e where e.deletedAt is null and e.playerId = :playerId and e.current = true and e.teamId in :teamIds")
    public long countCurrentEntryInTeams(@Param(value="playerId") Long playerId, @Param(value="teamIds") Collection<Long> teamIds);

    /** 球队选人池/阵容选项：排除快速记录临时球员（Issue #873，不进名册）。 */
    @Query(value="select p.id, p.name, e.number, e.positions, p.batHand, p.throwHand, p.status from PlayerTeam e, Player p where e.deletedAt is null and p.deletedAt is null and p.id = e.playerId and e.current = true and e.tenantId = :tid and e.teamId = :teamId and (p.quickRecordTemp is null or p.quickRecordTemp = false) order by coalesce(p.sort, 0) asc, p.id asc")
    public List<Object[]> findTeamPlayerOptionFields(@Param(value="tid") long tid, @Param(value="teamId") long teamId);

    /**
     * 按球队查“当前球队”经历（{@code current = true}）行，供球队解散时批量球员离队之用。
     * 仅取未软删经历；结果按 playerId/sort/id 稳定排序。
     */
    @Query(value="select e from PlayerTeam e where e.deletedAt is null and e.current = true and e.teamId = :teamId order by e.playerId asc, e.sort asc, e.id asc")
    public List<PlayerTeam> findCurrentEntriesByTeamId(@Param(value="teamId") Long teamId);
}
