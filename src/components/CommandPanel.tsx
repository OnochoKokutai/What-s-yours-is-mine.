import { useState } from 'react';
import {
  Crown,
  Crosshair,
  Handshake,
  Landmark,
  Radiation,
  Search,
  Shield,
  Sparkles,
  Swords,
  Users,
  Wheat,
} from 'lucide-react';
import { COSTS, type WorldWarEngine } from '../game/engine';
import { POWER_TIER_LABEL, SCENARIOS, getDisplayedAccessory, getNationTrait } from '../game/gameContent';
import type { CommandTab, DiplomaticStatus, HudSnapshot } from '../game/types';
import { NATION_MAP, PERSONALITY_LABEL, PROVINCE_MAP, getAreaCapBonus } from '../game/worldData';
import { CountryBallIcon } from './CountryBallIcon';

interface CommandPanelProps {
  hud: HudSnapshot;
  activeTab: CommandTab;
  onChangeTab: (tab: CommandTab) => void;
  engineRef: React.MutableRefObject<WorldWarEngine | null>;
}

const STATUS_LABEL: Record<DiplomaticStatus, { text: string; className: string }> = {
  neutral: { text: '中立', className: 'text-slate-300' },
  war: { text: '交戦中', className: 'text-rose-400' },
  nap: { text: '不可侵', className: 'text-sky-300' },
  alliance: { text: '同盟', className: 'text-emerald-400' },
};

export function CommandPanel({ hud, activeTab, onChangeTab, engineRef }: CommandPanelProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DiplomaticStatus>('all');
  const prov = hud.selectedProvince;
  const provDef = prov ? PROVINCE_MAP[prov.id] : null;
  const ownerDef = prov ? NATION_MAP[prov.ownerId] : null;
  const isOwned = prov?.ownerId === hud.playerNationId;
  const rel = hud.selectedRelationWithPlayer;

  const gold = hud.playerGold;
  const food = hud.playerFood;
  const ownerTrait = hud.selectedOwnerTrait ?? (prov ? getNationTrait(prov.ownerId) : null);
  const provCap = prov
    ? Math.round((26 + prov.agriLv * 18 + getAreaCapBonus(provDef?.area ?? 0)) * (ownerTrait?.capMult ?? 1))
    : 0;
  const ownerDisplayName = hud.selectedOwnerDisplayName ?? ownerDef?.name ?? '';
  const scen = SCENARIOS[hud.scenario];
  const hasAllies = hud.activeNations.some((n) => n.status === 'alliance' && !n.eliminated);
  const tierMeta = ownerTrait ? POWER_TIER_LABEL[ownerTrait.tier] : null;

  return (
    <aside className="w-full lg:w-[336px] shrink-0 bg-[#121e2e] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col min-h-0 max-h-[44vh] lg:max-h-full overflow-hidden">
      {/* Selected Province Header */}
      {prov && provDef && ownerDef ? (
        <div className="px-4 py-3 border-b border-white/10 shrink-0 bg-[#162438] space-y-2">
          <div className="flex items-center gap-3">
            <CountryBallIcon
              flagId={ownerDef.id}
              size={46}
              accessory={getDisplayedAccessory(hud.meta, ownerDef.id)}
              mood={
                isOwned
                  ? prov.morale < 45
                    ? 'worried'
                    : 'calm'
                  : rel?.status === 'war'
                  ? 'angry'
                  : rel?.status === 'alliance'
                  ? 'happy'
                  : 'calm'
              }
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {prov.isCapital ? (
                  <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-label="首都" />
                ) : null}
                <h2 className="text-base font-semibold text-slate-50 truncate">{provDef.name}</h2>
                <span className="text-xs text-slate-400 truncate shrink-0">
                  {isOwned ? '自国領' : ownerDisplayName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                <span>兵 {Math.floor(prov.troops)}/{provCap}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>治安 {Math.round(prov.morale)}%</span>
                {rel ? (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={`font-sans ${STATUS_LABEL[rel.status].className}`}>
                      {STATUS_LABEL[rel.status].text}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {ownerTrait && tierMeta ? (
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className={`px-1.5 py-0.5 rounded border font-medium shrink-0 ${tierMeta.className}`}>
                {tierMeta.label} · {ownerTrait.title}
              </span>
              <span className="text-slate-400 truncate">{ownerTrait.shortDesc}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 3 Core Command Tabs: 内政 / 軍事 / 外交 */}
      <div className="grid grid-cols-3 gap-1 p-1.5 mx-3 mt-3 bg-slate-950/60 border border-white/5 rounded-lg shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab('domestic')}
          className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'domestic'
              ? 'bg-amber-400 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Landmark className="w-3.5 h-3.5" />
          <span>内政</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('military')}
          className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'military'
              ? 'bg-[#DC3D2A] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          <span>軍事</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('diplomacy')}
          className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'diplomacy'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Handshake className="w-3.5 h-3.5" />
          <span>外交</span>
        </button>
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* ============================ 内政 (DOMESTIC) ============================ */}
        {activeTab === 'domestic' ? (
          isOwned && prov ? (
            <>
              <div className="grid grid-cols-3 gap-2 pb-3 border-b border-white/10 text-center">
                <div>
                  <div className="text-[10px] text-slate-400">税収/秒</div>
                  <div className="text-sm font-mono tabular-nums text-amber-300">
                    +{((1.9 + prov.economyLv * 1.7) * (0.72 + (prov.morale / 100) * 0.45)).toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">食料/秒</div>
                  <div className="text-sm font-mono tabular-nums text-emerald-300">
                    +{((1.6 + prov.agriLv * 2.0) * (0.72 + (prov.morale / 100) * 0.45)).toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">増兵/秒</div>
                  <div className="text-sm font-mono tabular-nums text-sky-300">
                    +{((0.45 + prov.factoryLv * 0.38) * (0.72 + (prov.morale / 100) * 0.45)).toFixed(1)}
                  </div>
                </div>
              </div>

              <ActionRow
                title={`経済投資 (Lv.${prov.economyLv}/5)`}
                desc="税収と商業収入を増やします"
                costText={prov.economyLv >= 5 ? '最大' : `資金 ${COSTS.economy(prov.economyLv)}`}
                disabled={prov.economyLv >= 5 || gold < COSTS.economy(prov.economyLv)}
                onClick={() => engineRef.current?.upgradeEconomy()}
              />
              <ActionRow
                title={`農業開発 (Lv.${prov.agriLv}/5)`}
                desc="食料産出と兵力上限(+18)を拡大"
                costText={prov.agriLv >= 5 ? '最大' : `資金 ${COSTS.agri(prov.agriLv)}`}
                disabled={prov.agriLv >= 5 || gold < COSTS.agri(prov.agriLv)}
                icon={<Wheat className="w-3.5 h-3.5 text-emerald-400" />}
                onClick={() => engineRef.current?.upgradeAgri()}
              />
              <ActionRow
                title={`工場建設 (Lv.${prov.factoryLv}/5)`}
                desc="工業力を強化し兵力の回復速度上昇"
                costText={prov.factoryLv >= 5 ? '最大' : `資金 ${COSTS.factory(prov.factoryLv)}`}
                disabled={prov.factoryLv >= 5 || gold < COSTS.factory(prov.factoryLv)}
                onClick={() => engineRef.current?.upgradeFactory()}
              />
              <ActionRow
                title="祭典開催 (治安回復)"
                desc="治安・士気を +22% 高め収入と防御強化"
                costText={prov.morale >= 100 ? '最大' : `資金 ${COSTS.festival}`}
                disabled={prov.morale >= 100 || gold < COSTS.festival}
                icon={<Sparkles className="w-3.5 h-3.5 text-pink-300" />}
                onClick={() => engineRef.current?.holdFestival()}
              />
              <ActionRow
                title={prov.isCapital ? '現在の首都です' : '首都に指定 (遷都)'}
                desc="首都は税収・増兵+18%、防衛+12%のボーナス"
                costText={prov.isCapital ? '首都' : `資金 ${COSTS.moveCapital}`}
                disabled={prov.isCapital || gold < COSTS.moveCapital}
                icon={<Crown className="w-3.5 h-3.5 text-amber-400" />}
                onClick={() => engineRef.current?.moveCapital()}
              />
            </>
          ) : (
            <EmptyProvinceNotice
              message="自国領をクリックすると、経済・農業・工場・治安の内政投資が行えます。"
              playerId={hud.playerNationId}
              onJumpHome={() => engineRef.current?.selectProvinceById(hud.playerNationId)}
            />
          )
        ) : null}

        {/* ============================ 軍事 (MILITARY) ============================ */}
        {activeTab === 'military' ? (
          <>
            {/* Send Ratio selector */}
            <div className="pb-3 border-b border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>派遣兵力比率</span>
                <span className="font-mono text-slate-200">{Math.round(hud.sendRatio * 100)}%</span>
              </div>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950/60 rounded-lg border border-white/5">
                {([0.25, 0.5, 0.75, 1] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => engineRef.current?.setSendRatio(ratio)}
                    className={`py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors ${
                      hud.sendRatio === ratio
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {Math.round(ratio * 100)}%
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5">
                自国ボールから隣接する国・同盟国へドラッグで出撃・援軍できます。
              </p>
            </div>

            {isOwned && prov ? (
              <div className="space-y-2.5 pb-3 border-b border-white/10">
                <ActionRow
                  title="緊急徴兵 (+12兵)"
                  desc="資金と食料を消費して即座に動員"
                  costText={
                    prov.troops >= provCap
                      ? '上限'
                      : `資金 ${COSTS.recruit} · 食料 ${COSTS.recruitFood}`
                  }
                  disabled={
                    prov.troops >= provCap || gold < COSTS.recruit || food < COSTS.recruitFood
                  }
                  onClick={() => engineRef.current?.recruitTroops()}
                />
                <ActionRow
                  title={`要塞構築 (Lv.${prov.fortLv}/4)`}
                  desc="この地域の防御力を +18% 強化"
                  costText={prov.fortLv >= 4 ? '最大' : `資金 ${COSTS.fort(prov.fortLv)}`}
                  disabled={prov.fortLv >= 4 || gold < COSTS.fort(prov.fortLv)}
                  icon={<Shield className="w-3.5 h-3.5 text-slate-300" />}
                  onClick={() => engineRef.current?.upgradeFort()}
                />
              </div>
            ) : prov && ownerDef ? (
              <div className="space-y-2.5 pb-3 border-b border-white/10">
                {rel?.status === 'alliance' ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.launchAttackAtSelected()}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Users className="w-4 h-4" />
                    <span>{provDef?.name}（同盟国）へ援軍を送る</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.launchAttackAtSelected()}
                    disabled={rel?.status === 'nap'}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#C83E2B] hover:bg-[#b53523] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Swords className="w-4 h-4" />
                    <span>{provDef?.name}へ最寄り領から出撃</span>
                  </button>
                )}
                <ActionRow
                  title="先制砲撃支援"
                  desc={`着弾時に約${10 + hud.playerTech.attackLv * 2}の損害と士気低下`}
                  costText={`資金 ${COSTS.artillery}`}
                  disabled={
                    gold < COSTS.artillery || rel?.status === 'nap' || rel?.status === 'alliance'
                  }
                  icon={<Crosshair className="w-3.5 h-3.5 text-orange-400" />}
                  onClick={() => engineRef.current?.fireArtillery()}
                />
                <button
                  type="button"
                  onClick={() => engineRef.current?.fireNuke()}
                  disabled={gold < hud.nukeCost}
                  className="w-full p-2.5 rounded-lg border border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/22 disabled:opacity-40 disabled:hover:bg-amber-500/12 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Radiation className="w-3.5 h-3.5" />
                      <span>{scen.nukeButtonLabel}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-200 shrink-0">
                      資金 {hud.nukeCost.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {scen.nukeDesc}
                  </p>
                </button>
              </div>
            ) : null}

            {/* Global National Military Tech */}
            <div className="space-y-2">
              <div className="text-xs text-slate-400">国家軍事技術（全軍に適用）</div>
              <div className="grid grid-cols-3 gap-1.5">
                <TechTile
                  label="攻撃力"
                  lv={hud.playerTech.attackLv}
                  cost={COSTS.techAttack(hud.playerTech.attackLv)}
                  gold={gold}
                  onClick={() => engineRef.current?.upgradeTech('attack')}
                />
                <TechTile
                  label="防衛術"
                  lv={hud.playerTech.defenseLv}
                  cost={COSTS.techDefense(hud.playerTech.defenseLv)}
                  gold={gold}
                  onClick={() => engineRef.current?.upgradeTech('defense')}
                />
                <TechTile
                  label="機動力"
                  lv={hud.playerTech.speedLv}
                  cost={COSTS.techSpeed(hud.playerTech.speedLv)}
                  gold={gold}
                  onClick={() => engineRef.current?.upgradeTech('speed')}
                />
              </div>
            </div>
          </>
        ) : null}

        {/* ============================ 外交 (DIPLOMACY) ============================ */}
        {activeTab === 'diplomacy' ? (
          <>
            {!isOwned && prov && ownerDef && rel ? (
              <div className="pb-3 border-b border-white/10 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 truncate">
                    {ownerDisplayName} · {PERSONALITY_LABEL[ownerDef.personality]}
                  </span>
                  <span className={`font-medium shrink-0 ${STATUS_LABEL[rel.status].className}`}>
                    {STATUS_LABEL[rel.status].text}
                    {rel.status === 'nap' ? ` (${Math.ceil(rel.napTimer)}秒)` : ''}
                  </span>
                </div>

                {/* Opinion meter */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>友好度</span>
                    <span className="font-mono tabular-nums text-slate-200">{rel.opinion}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        rel.opinion >= 35
                          ? 'bg-emerald-400'
                          : rel.opinion <= -20
                          ? 'bg-rose-500'
                          : 'bg-amber-400'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, (rel.opinion + 100) / 2))}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <ActionRow
                    title="親善贈与 (+26)"
                    desc="資金援助で関係改善"
                    costText={
                      rel.giftCooldown > 0
                        ? `待機 ${Math.ceil(rel.giftCooldown)}秒`
                        : `資金 ${COSTS.gift}`
                    }
                    disabled={gold < COSTS.gift || rel.giftCooldown > 0}
                    onClick={() => engineRef.current?.sendGift(ownerDef.id)}
                  />

                  {rel.status === 'neutral' ? (
                    <>
                      <ActionRow
                        title="不可侵条約 (70秒)"
                        desc="互いに攻撃できない停戦協定"
                        costText={`資金 ${COSTS.nap}`}
                        disabled={gold < COSTS.nap || rel.opinion < -10}
                        onClick={() => engineRef.current?.signNap(ownerDef.id)}
                      />
                      <ActionRow
                        title="宣戦布告"
                        desc="交戦状態に入り領土を奪える"
                        costText="無償"
                        disabled={false}
                        danger
                        onClick={() => engineRef.current?.declareWar(ownerDef.id)}
                      />
                    </>
                  ) : null}

                  {rel.status !== 'war' && rel.status !== 'alliance' ? (
                    <ActionRow
                      title="軍事同盟を締結"
                      desc="友好度 45 以上で締結可能・共同戦線へ"
                      costText={rel.opinion >= 45 ? '締結可' : `あと ${45 - rel.opinion}`}
                      disabled={rel.opinion < 45}
                      onClick={() => engineRef.current?.formAlliance(ownerDef.id)}
                    />
                  ) : null}

                  {rel.status === 'alliance' ? (
                    <>
                      <ActionRow
                        title="同盟国へ援軍を送る"
                        desc={`${provDef?.name}へ隣接する自国領から兵を派遣`}
                        costText={`${Math.round(hud.sendRatio * 100)}%`}
                        disabled={false}
                        icon={<Users className="w-3.5 h-3.5 text-emerald-400" />}
                        onClick={() => engineRef.current?.launchAttackAtSelected()}
                      />
                      <ActionRow
                        title="共同作戦要請"
                        desc="同盟軍を交戦相手へ即時出撃させる"
                        costText={`資金 ${COSTS.callAlly}`}
                        disabled={gold < COSTS.callAlly}
                        onClick={() => engineRef.current?.callAllyAttack(ownerDef.id)}
                      />
                    </>
                  ) : null}

                  {rel.status === 'war' ? (
                    <ActionRow
                      title="和平交渉"
                      desc="優勢または長期戦なら無償で講和可能"
                      costText={
                        hud.playerTotalTroops >= (hud.activeNations.find((n) => n.id === ownerDef.id)?.troops ?? 0) * 1.15 || rel.warTime > 25
                          ? '無償'
                          : `資金 ${COSTS.peace}`
                      }
                      disabled={
                        !(
                          hud.playerTotalTroops >=
                            (hud.activeNations.find((n) => n.id === ownerDef.id)?.troops ?? 0) * 1.15 ||
                          rel.warTime > 25
                        ) && gold < COSTS.peace
                      }
                      onClick={() => engineRef.current?.proposePeace(ownerDef.id)}
                    />
                  ) : null}

                  {/* Peaceful annexation if enemy reduced to 1 weak province */}
                  {(() => {
                    const targetSummary = hud.activeNations.find((n) => n.id === ownerDef.id);
                    if (!targetSummary || targetSummary.provinces !== 1) return null;
                    const maxOtherProvs = hud.activeNations.reduce(
                      (max, n) => (n.provinces > max ? n.provinces : max),
                      0
                    );
                    const isLargest = hud.playerProvinces > maxOtherProvs;
                    const reqMult = isLargest ? 5 : 30;
                    const canDemand = hud.playerTotalTroops >= targetSummary.troops * reqMult;
                    return (
                      <ActionRow
                        title="降伏勧告 (無血併合)"
                        desc={
                          isLargest
                            ? '領地数単独1位中：自軍が相手の5倍以上で成功'
                            : '通常時は自軍30倍以上（領地数1位なら5倍）で成功'
                        }
                        costText={canDemand ? '実行可' : `${reqMult}倍必要`}
                        disabled={!canDemand}
                        onClick={() => engineRef.current?.demandAnnex(ownerDef.id)}
                      />
                    );
                  })()}
                  {/* Allied Strategic Ping controls */}
                  {hasAllies && prov ? (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.pingAlly(prov.id, 'attack')}
                        className="py-1.5 px-2 rounded-lg bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/40 text-[11px] font-medium text-rose-200 transition-colors"
                      >
                        ⚔ 同盟へ攻撃指示
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.pingAlly(prov.id, 'defend')}
                        className="py-1.5 px-2 rounded-lg bg-sky-500/18 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-medium text-sky-200 transition-colors"
                      >
                        🛡 同盟へ防衛要請
                      </button>
                    </div>
                  ) : null}
                  {hud.alliedPing ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.clearAlliedPing()}
                      className="w-full py-1 text-[10px] text-slate-400 hover:text-slate-200 transition-colors"
                    >
                      現在の作戦指示ピン（{PROVINCE_MAP[hud.alliedPing.provinceId]?.name}）を解除
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 pb-2 border-b border-white/10 leading-relaxed">
                下の各国一覧またはマップ上の他国ボールを選ぶと、贈与・条約・同盟・宣戦布告・作戦指示が行えます。
              </p>
            )}

            {/* Searchable World Nations Directory */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>各国一覧</span>
                <span className="font-mono tabular-nums">
                  {hud.activeNations.filter((n) => !n.eliminated).length}か国生存
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="国名で検索..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950/60 border border-white/10 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>

              <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-950/50 rounded-lg border border-white/5">
                {(
                  [
                    ['all', '全て'],
                    ['war', '交戦'],
                    ['alliance', '同盟'],
                    ['nap', '不可侵'],
                  ] as Array<['all' | DiplomaticStatus, string]>
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`py-1 text-[10px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-slate-200 text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                {hud.activeNations
                  .filter((n) => !n.eliminated)
                  .filter((n) => (statusFilter === 'all' ? true : n.status === statusFilter))
                  .filter((n) => (query.trim() === '' ? true : n.name.includes(query.trim())))
                  .sort((a, b) => b.provinces - a.provinces || b.troops - a.troops)
                  .slice(0, 60)
                  .map((n) => {
                    const selected = prov?.ownerId === n.id;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => engineRef.current?.selectNation(n.id, true)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                          selected
                            ? 'bg-slate-800 border border-amber-400/50'
                            : 'hover:bg-slate-800/55 border border-transparent'
                        }`}
                      >
                        <CountryBallIcon
                          flagId={n.id}
                          size={26}
                          accessory={getDisplayedAccessory(hud.meta, n.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-slate-100 truncate">{n.name}</span>
                            {n.tier !== 'minor' ? (
                              <span
                                className={`text-[9px] px-1 rounded border shrink-0 ${
                                  POWER_TIER_LABEL[n.tier].className
                                }`}
                              >
                                {POWER_TIER_LABEL[n.tier].label}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-400">
                            {n.provinces}領 · 兵{n.troops}
                          </div>
                        </div>
                        <span className={`text-[10px] font-medium shrink-0 ${STATUS_LABEL[n.status].className}`}>
                          {STATUS_LABEL[n.status].text}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
}

function ActionRow({
  title,
  desc,
  costText,
  disabled,
  danger,
  icon,
  onClick,
}: {
  title: string;
  desc: string;
  costText: string;
  disabled: boolean;
  danger?: boolean;
  icon?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-all disabled:opacity-40 flex items-center justify-between gap-2.5 ${
        danger
          ? 'bg-rose-950/45 border-rose-500/40 hover:bg-rose-900/55 text-rose-100'
          : 'bg-slate-900/55 border-white/10 hover:bg-slate-800/80 hover:border-white/20 text-slate-100'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-medium truncate">
          {icon}
          <span>{title}</span>
        </div>
        <div className="text-[10px] text-slate-400 mt-0.5 truncate">{desc}</div>
      </div>
      <span
        className={`text-[10px] font-mono tabular-nums shrink-0 ${
          danger ? 'text-rose-300' : 'text-amber-300'
        }`}
      >
        {costText}
      </span>
    </button>
  );
}

function TechTile({
  label,
  lv,
  cost,
  gold,
  onClick,
}: {
  label: string;
  lv: number;
  cost: number;
  gold: number;
  onClick: () => void;
}) {
  const isMax = lv >= 5;
  const disabled = isMax || gold < cost;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="py-2 px-2 rounded-lg border border-white/10 bg-slate-900/55 hover:bg-slate-800/80 disabled:opacity-40 flex flex-col items-center text-center transition-colors"
    >
      <span className="text-[11px] font-medium text-slate-100">{label}</span>
      <span className="text-[10px] font-mono tabular-nums text-sky-300 mt-0.5">Lv.{lv}/5</span>
      <span className="text-[10px] font-mono tabular-nums text-amber-300 mt-1">
        {isMax ? '最大' : cost}
      </span>
    </button>
  );
}

function EmptyProvinceNotice({
  message,
  playerId,
  onJumpHome,
}: {
  message: string;
  playerId: string;
  onJumpHome: () => void;
}) {
  return (
    <div className="py-6 text-center space-y-3">
      <p className="text-xs text-slate-400 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onJumpHome}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 transition-colors"
      >
        <CountryBallIcon flagId={playerId} size={20} />
        <span>本国を選択する</span>
      </button>
    </div>
  );
}
