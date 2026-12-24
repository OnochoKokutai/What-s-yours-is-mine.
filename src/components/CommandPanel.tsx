import { useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Bomb,
  Briefcase,
  Crown,
  Crosshair,
  Flame,
  FlaskConical,
  GitBranch,
  Handshake,
  Landmark,
  Plane,
  Radiation,
  Scale,
  Search,
  Shield,
  Ship,
  Sparkles,
  Swords,
  Users,
  Wheat,
  Zap,
} from 'lucide-react';
import { COSTS, type WorldWarEngine } from '../game/engine';
import { POWER_TIER_LABEL, SCENARIOS, getDisplayedAccessory, getNationTrait } from '../game/gameContent';
import {
  FOCUS_BRANCHES,
  FOCUS_DEFS,
  FOCUS_MAP,
  JUSTIFY_PP_COST,
  TENSION_FREE_WAR_THRESHOLD,
  getStabilityGoldMult,
  getStabilityPPMult,
  getWarSupportAttackMult,
  getWarSupportRegenMult,
} from '../game/hoiSystems';
import { getNationFocusName, getNationUnitFlavor } from '../game/nationFlavor';
import {
  CONSCRIPTION_LAWS,
  DECISIONS,
  ECONOMY_LAWS,
  MINISTERS,
  MINISTER_SLOT_LABELS,
  PP_MAX,
  type MinisterSlot,
  type PoliticsModifiers,
} from '../game/politics';
import type { CommandTab, DiplomaticStatus, HudSnapshot } from '../game/types';
import {
  BOMBER_SORTIE_SPECS,
  PRODUCTION_SPECS,
  RESEARCH_UNIT_IDS,
  TIER_ROMAN,
  UNIT_RESEARCH_DEFS,
  createEmptyResearch,
  createEmptyStock,
  getUnitCounterLabel,
  isNavalUnit,
  getUnitDisplayName,
  getUnitStats,
  type ResearchTier,
  type ResearchUnitType,
  type UnitType,
} from '../game/unitResearch';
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
  const pp = hud.playerPP;
  const pol = hud.playerPolitics;
  const polMods = hud.playerPoliticsMods;
  const ownerTrait = hud.selectedOwnerTrait ?? (prov ? getNationTrait(prov.ownerId) : null);
  const provCap = prov
    ? Math.round(
        (26 + prov.agriLv * 18 + getAreaCapBonus(provDef?.area ?? 0)) *
          (ownerTrait?.capMult ?? 1) *
          (isOwned ? polMods.capMult : 1)
      )
    : 0;
  const ownerDisplayName = hud.selectedOwnerDisplayName ?? ownerDef?.name ?? '';
  const scen = SCENARIOS[hud.scenario];
  const hasAllies = hud.activeNations.some((n) => n.status === 'alliance' && !n.eliminated);
  const tierMeta = ownerTrait ? POWER_TIER_LABEL[ownerTrait.tier] : null;
  const provResearch = prov?.research ?? createEmptyResearch();
  const provStock = prov?.stock ?? createEmptyStock();
  const activeRes = prov?.activeResearch ?? null;
  const activeProd = prov?.activeProduction ?? null;
  const transportShipOpt = hud.unitLaunchOptions.transportShip;
  const transportPlaneOpt = hud.unitLaunchOptions.transportPlane;
  const shipReady = Boolean(transportShipOpt?.inRange && transportShipOpt.stock >= 1);
  const planeReady = Boolean(transportPlaneOpt?.inRange && transportPlaneOpt.stock >= 1);
  const bestAllyTransportOpt =
    planeReady && shipReady && transportPlaneOpt && transportShipOpt
      ? hud.selectedUnitType === 'transportPlane'
        ? { unit: 'transportPlane' as const, opt: transportPlaneOpt }
        : hud.selectedUnitType === 'transportShip'
        ? { unit: 'transportShip' as const, opt: transportShipOpt }
        : UNIT_RESEARCH_DEFS.transportShip.tiers[transportShipOpt.tier].maxTroops >=
          UNIT_RESEARCH_DEFS.transportPlane.tiers[transportPlaneOpt.tier].maxTroops
        ? { unit: 'transportShip' as const, opt: transportShipOpt }
        : { unit: 'transportPlane' as const, opt: transportPlaneOpt }
      : planeReady && transportPlaneOpt
      ? { unit: 'transportPlane' as const, opt: transportPlaneOpt }
      : shipReady && transportShipOpt
      ? { unit: 'transportShip' as const, opt: transportShipOpt }
      : null;
  const selectedUnitOpt =
    hud.selectedUnitType !== 'infantry' ? hud.unitLaunchOptions[hud.selectedUnitType] : null;
  const selectedUnitStats =
    hud.selectedUnitType !== 'infantry' && selectedUnitOpt
      ? getUnitStats(hud.selectedUnitType, selectedUnitOpt.tier)
      : null;
  const bomberOpt = hud.unitLaunchOptions.bomber;
  const bomberSpec = bomberOpt ? BOMBER_SORTIE_SPECS[bomberOpt.tier] : null;
  const pId = hud.playerNationId;
  const pfBattleship = getNationUnitFlavor(pId, 'battleship');
  const pfTransportShip = getNationUnitFlavor(pId, 'transportShip');
  const pfFighter = getNationUnitFlavor(pId, 'fighter');
  const pfTransportPlane = getNationUnitFlavor(pId, 'transportPlane');
  const pfBomber = getNationUnitFlavor(pId, 'bomber');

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
                <span className={prov.morale < 45 ? 'text-rose-300' : prov.morale >= 70 ? 'text-emerald-300' : 'text-amber-300'}>
                  士気 {Math.round(prov.morale)}%
                </span>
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

          <div
            className="space-y-1"
            title="領地の士気・治安（収入・増兵・戦闘効率に影響します）"
          >
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="font-sans text-slate-400">士気・治安</span>
              <span className={prov.morale < 45 ? 'text-rose-300' : prov.morale >= 70 ? 'text-emerald-300' : 'text-amber-300'}>
                {Math.round(prov.morale)}%
                <span className="text-slate-400 ml-1.5">
                  効率×{(0.72 + (prov.morale / 100) * 0.45).toFixed(2)}
                </span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  prov.morale >= 70
                    ? 'bg-emerald-400'
                    : prov.morale >= 45
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, prov.morale))}%` }}
              />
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

          {!hud.selectedProvinceSupplied ? (
            <div
              className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-rose-500/18 border border-rose-400/50 text-[10px] text-rose-200"
              title="本国首都・主力圏から陸路または海路で分断されています"
            >
              <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                <span>補給切れ・包囲中</span>
              </span>
              <span className="text-rose-200/85 truncate">増兵停止 · 防御-28% · 士気低下</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 4 Core Command Tabs: 内政 / 軍事 / 研究 / 外交 */}
      <div className="grid grid-cols-4 gap-1 p-1.5 mx-3 mt-3 bg-slate-950/60 border border-white/5 rounded-lg shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab('domestic')}
          className={`flex items-center justify-center gap-1 py-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'domestic'
              ? 'bg-amber-400 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Landmark className="w-3.5 h-3.5 shrink-0" />
          <span>内政</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('military')}
          className={`flex items-center justify-center gap-1 py-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'military'
              ? 'bg-[#DC3D2A] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5 shrink-0" />
          <span>軍事</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('research')}
          className={`flex items-center justify-center gap-1 py-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'research'
              ? 'bg-sky-400 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5 shrink-0" />
          <span>研究</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('diplomacy')}
          className={`flex items-center justify-center gap-1 py-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'diplomacy'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Handshake className="w-3.5 h-3.5 shrink-0" />
          <span>外交</span>
        </button>
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* ============================ 内政 (DOMESTIC) ============================ */}
        {activeTab === 'domestic' ? (
          <div className="space-y-4">
            {isOwned && prov ? (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5 pb-3 border-b border-white/10 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400">税収/秒</div>
                    <div className="text-sm font-mono tabular-nums text-amber-300">
                      +{((1.9 + prov.economyLv * 1.7) * (0.72 + (prov.morale / 100) * 0.45) * polMods.goldMult).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">食料/秒</div>
                    <div className="text-sm font-mono tabular-nums text-emerald-300">
                      +{((1.6 + prov.agriLv * 2.0) * (0.72 + (prov.morale / 100) * 0.45) * polMods.foodMult).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">増兵/秒</div>
                    <div className="text-sm font-mono tabular-nums text-sky-300">
                      +{((0.45 + prov.factoryLv * 0.38) * (0.72 + (prov.morale / 100) * 0.45) * polMods.regenMult).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">士気</div>
                    <div
                      className={`text-sm font-mono tabular-nums ${
                        prov.morale >= 70
                          ? 'text-emerald-300'
                          : prov.morale >= 45
                          ? 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {Math.round(prov.morale)}%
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
                  title="祭典開催 (士気・治安回復)"
                  desc="士気・治安を +22% 高め収入と防御強化"
                  costText={prov.morale >= 100 ? '最大' : `資金 ${COSTS.festival}`}
                  disabled={prov.morale >= 100 || gold < COSTS.festival}
                  icon={<Sparkles className="w-3.5 h-3.5 text-pink-300" />}
                  onClick={() => engineRef.current?.holdFestival()}
                />
                <ActionRow
                  title={prov.isCapital ? '現在の首都です' : '首都に指定 (遷都)'}
                  desc="首都は税収・増兵+18%、防衛+24%のボーナス"
                  costText={prov.isCapital ? '首都' : `資金 ${COSTS.moveCapital}`}
                  disabled={prov.isCapital || gold < COSTS.moveCapital}
                  icon={<Crown className="w-3.5 h-3.5 text-amber-400" />}
                  onClick={() => engineRef.current?.moveCapital()}
                />

                {hasAllies ? (
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                        <Handshake className="w-3.5 h-3.5" />
                        <span>同盟国にこの土地を譲る</span>
                      </span>
                      <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                        {provDef?.name}
                      </span>
                    </div>
                    {hud.playerProvinces <= 1 ? (
                      <p className="text-[11px] text-slate-400">
                        ※最後の1領は譲渡できません。
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {hud.activeNations
                          .filter((n) => n.status === 'alliance' && !n.eliminated)
                          .map((ally) => (
                            <button
                              key={ally.id}
                              type="button"
                              onClick={() => engineRef.current?.cedeProvinceToAlly(ally.id, prov.id)}
                              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/35 text-xs text-emerald-100 transition-colors"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <CountryBallIcon flagId={ally.id} size={20} mood="happy" />
                                <span className="truncate font-medium">{ally.name}</span>
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                                譲渡する
                              </span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <EmptyProvinceNotice
                message="自国領をクリックすると、経済・農業・工場・治安の内政投資が行えます。"
                playerId={hud.playerNationId}
                onJumpHome={() => engineRef.current?.selectProvinceById(hud.playerNationId)}
              />
            )}

            {/* === 政治（法律・閣僚・特別政策） === */}
            <div className="pt-3 border-t border-white/10 space-y-4">
              {/* Political Power Header */}
              <div className="p-3 rounded-lg bg-violet-500/10 border border-violet-400/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-violet-300" />
                    <span className="text-xs font-semibold text-violet-100">政治力 (PP)</span>
                  </div>
                  <div className="font-mono tabular-nums text-right">
                    <span className="text-base font-bold text-violet-200">{pp}</span>
                    <span className="text-[11px] text-slate-400">/{PP_MAX}</span>
                    <span className="ml-1.5 text-[11px] text-emerald-300">+{hud.playerPPRate}/s</span>
                  </div>
                </div>
                {pol.rallyTimer > 0 ? (
                  <div className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
                    <span>挙国一致演説 発動中（攻+15%・PP+25%）</span>
                    <span className="font-mono tabular-nums">{Math.ceil(pol.rallyTimer)}秒</span>
                  </div>
                ) : null}
                <PoliticsModSummary mods={polMods} />
              </div>

              {/* 補給切れ警告バナー */}
              {hud.unsuppliedPlayerProvinces > 0 ? (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-rose-500/15 border border-rose-400/45 text-[11px] text-rose-200">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>補給切れ領地あり：{hud.unsuppliedPlayerProvinces}領</span>
                  </span>
                  <span className="text-[10px] text-rose-200/80 shrink-0">包囲中・要救援</span>
                </div>
              ) : null}

              {/* 安定度・戦争協力度 */}
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="p-2 rounded-lg bg-slate-900/65 border border-white/10 space-y-1"
                  title={`税収×${getStabilityGoldMult(hud.playerStability).toFixed(2)} / PP×${getStabilityPPMult(hud.playerStability).toFixed(2)}`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-300 font-medium">安定度</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-300">
                      {hud.playerStability}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        hud.playerStability >= 65
                          ? 'bg-emerald-400'
                          : hud.playerStability >= 40
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, hud.playerStability))}%` }}
                    />
                  </div>
                  <div className="text-[9px] font-mono text-slate-400 truncate">
                    税{Math.round((getStabilityGoldMult(hud.playerStability) - 1) * 100) >= 0 ? '+' : ''}
                    {Math.round((getStabilityGoldMult(hud.playerStability) - 1) * 100)}% · PP
                    {Math.round((getStabilityPPMult(hud.playerStability) - 1) * 100) >= 0 ? '+' : ''}
                    {Math.round((getStabilityPPMult(hud.playerStability) - 1) * 100)}%
                  </div>
                </div>

                <div
                  className="p-2 rounded-lg bg-slate-900/65 border border-white/10 space-y-1"
                  title={`増兵×${getWarSupportRegenMult(hud.playerWarSupport).toFixed(2)} / 攻撃×${getWarSupportAttackMult(hud.playerWarSupport).toFixed(2)}`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-300 font-medium">戦争協力度</span>
                    <span className="font-mono tabular-nums font-semibold text-orange-300">
                      {hud.playerWarSupport}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        hud.playerWarSupport >= 65
                          ? 'bg-orange-400'
                          : hud.playerWarSupport >= 40
                          ? 'bg-amber-400'
                          : 'bg-slate-400'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, hud.playerWarSupport))}%` }}
                    />
                  </div>
                  <div className="text-[9px] font-mono text-slate-400 truncate">
                    増兵{Math.round((getWarSupportRegenMult(hud.playerWarSupport) - 1) * 100) >= 0 ? '+' : ''}
                    {Math.round((getWarSupportRegenMult(hud.playerWarSupport) - 1) * 100)}% · 攻
                    {Math.round((getWarSupportAttackMult(hud.playerWarSupport) - 1) * 100) >= 0 ? '+' : ''}
                    {Math.round((getWarSupportAttackMult(hud.playerWarSupport) - 1) * 100)}%
                  </div>
                </div>
              </div>

              {/* 国家方針（フォーカスツリー） */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                    <GitBranch className="w-3.5 h-3.5 text-amber-300" />
                    <span>国家方針（フォーカス）</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {hud.playerCompletedFocuses.length}/{FOCUS_DEFS.length} 完了
                  </span>
                </div>

                {hud.playerActiveFocus ? (
                  <div className="p-2 rounded-lg bg-amber-500/12 border border-amber-400/40 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-amber-200 truncate">
                        進行中:{' '}
                        {getNationFocusName(
                          pId,
                          hud.playerActiveFocus.focusId,
                          FOCUS_MAP[hud.playerActiveFocus.focusId].name
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-amber-300 shrink-0 ml-2">
                        あと {Math.ceil(hud.playerActiveFocus.remaining)}秒
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{
                          width: `${Math.max(
                            4,
                            Math.min(
                              100,
                              (1 -
                                hud.playerActiveFocus.remaining /
                                  Math.max(1, hud.playerActiveFocus.duration)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-4 gap-1">
                  {FOCUS_BRANCHES.map((branch) => {
                    const branchFocuses = FOCUS_DEFS.filter((f) => f.branch === branch.id).sort(
                      (a, b) => a.tier - b.tier
                    );
                    return (
                      <div key={branch.id} className="flex flex-col items-stretch">
                        <div
                          className="text-[9.5px] font-semibold text-center py-0.5 mb-1 rounded bg-slate-900/70 border border-white/5"
                          style={{ color: branch.accent }}
                        >
                          {branch.label}
                        </div>
                        {branchFocuses.map((f, idx) => {
                          const completed = hud.playerCompletedFocuses.includes(f.id);
                          const isActive = hud.playerActiveFocus?.focusId === f.id;
                          const reqMet =
                            !f.requires || hud.playerCompletedFocuses.includes(f.requires);
                          const canStart =
                            !completed &&
                            !isActive &&
                            !hud.playerActiveFocus &&
                            reqMet &&
                            pp >= f.ppCost;
                          const fName = getNationFocusName(pId, f.id, f.name);
                          return (
                            <div key={f.id} className="flex flex-col items-center">
                              {idx > 0 ? (
                                <div
                                  className={`w-px h-1.5 ${
                                    reqMet ? 'bg-amber-400/60' : 'bg-white/10'
                                  }`}
                                />
                              ) : null}
                              <button
                                type="button"
                                disabled={!canStart}
                                onClick={() => engineRef.current?.startNationalFocus(f.id)}
                                title={`${fName}（${f.shortDesc} / ${f.ppCost}PP・${f.durationSec}秒）`}
                                className={`w-full px-1 py-1.5 rounded border text-center transition-colors ${
                                  completed
                                    ? `${branch.bgActiveClass} ${branch.borderClass} text-slate-100`
                                    : isActive
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                    : canStart
                                    ? 'bg-slate-900/70 border-white/15 hover:border-amber-400/60 text-slate-100'
                                    : 'bg-slate-950/45 border-white/5 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <div className="text-[9px] font-semibold leading-tight truncate">
                                  {fName}
                                </div>
                                <div className="text-[8px] font-mono mt-0.5 leading-none opacity-85">
                                  {completed
                                    ? '完了'
                                    : isActive
                                    ? `${Math.ceil(hud.playerActiveFocus?.remaining ?? 0)}s`
                                    : `${f.ppCost}PP`}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 徴兵法 */}
              <section className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200">
                  <span>徴兵法</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    現在: {CONSCRIPTION_LAWS.find((l) => l.id === pol.conscriptionLaw)?.name ?? '志願兵制'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CONSCRIPTION_LAWS.map((law) => {
                    const isActive = pol.conscriptionLaw === law.id;
                    const canAfford = pp >= law.cost;
                    return (
                      <button
                        key={law.id}
                        type="button"
                        disabled={isActive || !canAfford}
                        onClick={() => engineRef.current?.setConscriptionLaw(law.id)}
                        className={`text-left p-2 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-violet-500/20 border-violet-400/70 text-violet-100'
                            : canAfford
                            ? 'bg-slate-900/60 border-white/10 hover:border-violet-400/50 text-slate-100'
                            : 'bg-slate-950/40 border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold truncate">{law.name}</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums shrink-0 ${
                              isActive
                                ? 'text-violet-300'
                                : canAfford
                                ? 'text-violet-200'
                                : 'text-slate-600'
                            }`}
                          >
                            {isActive ? '施行中' : `${law.cost}PP`}
                          </span>
                        </div>
                        <div className="text-[9.5px] leading-snug text-slate-400 mt-1">
                          {law.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 経済法 */}
              <section className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200">
                  <span>経済法</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    {hud.playerAtWar ? '交戦中' : '平時'} ·{' '}
                    {ECONOMY_LAWS.find((l) => l.id === pol.economyLaw)?.name ?? '平時経済'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ECONOMY_LAWS.map((law) => {
                    const isActive = pol.economyLaw === law.id;
                    const warBlocked = Boolean(law.requiresWar && !hud.playerAtWar);
                    const canAfford = pp >= law.cost;
                    const disabled = isActive || warBlocked || !canAfford;
                    return (
                      <button
                        key={law.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => engineRef.current?.setEconomyLaw(law.id)}
                        className={`text-left p-2 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-amber-500/20 border-amber-400/70 text-amber-100'
                            : !disabled
                            ? 'bg-slate-900/60 border-white/10 hover:border-amber-400/50 text-slate-100'
                            : 'bg-slate-950/40 border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold truncate">{law.name}</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums shrink-0 ${
                              isActive
                                ? 'text-amber-300'
                                : warBlocked
                                ? 'text-rose-400/80'
                                : canAfford
                                ? 'text-violet-200'
                                : 'text-slate-600'
                            }`}
                          >
                            {isActive ? '施行中' : warBlocked ? '戦時限定' : `${law.cost}PP`}
                          </span>
                        </div>
                        <div className="text-[9.5px] leading-snug text-slate-400 mt-1">
                          {law.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 閣僚・企業（3枠） */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <Briefcase className="w-3.5 h-3.5 text-sky-300" />
                  <span>閣僚・企業（各1枠）</span>
                </div>
                {(['advisor', 'military', 'concern'] as MinisterSlot[]).map((slot) => {
                  const slotList = MINISTERS.filter((m) => m.slot === slot);
                  const equippedId = pol.ministers[slot];
                  const equippedName = equippedId
                    ? slotList.find((m) => m.id === equippedId)?.name ?? ''
                    : '未任命';
                  return (
                    <div key={slot} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{MINISTER_SLOT_LABELS[slot]}</span>
                        <span className={equippedId ? 'text-sky-300 font-medium' : ''}>
                          {equippedName}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {slotList.map((m) => {
                          const isEquipped = equippedId === m.id;
                          const canAfford = pp >= m.cost;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              disabled={isEquipped || !canAfford}
                              onClick={() => engineRef.current?.appointMinister(m.id)}
                              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                                isEquipped
                                  ? 'bg-sky-500/18 border-sky-400/65 text-sky-100'
                                  : canAfford
                                  ? 'bg-slate-900/55 border-white/10 hover:border-sky-400/45 text-slate-100'
                                  : 'bg-slate-950/35 border-white/5 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-semibold truncate">{m.name}</div>
                                <div className="text-[9.5px] text-slate-400 truncate">
                                  {m.shortDesc}
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-mono tabular-nums shrink-0 ${
                                  isEquipped
                                    ? 'text-sky-300'
                                    : canAfford
                                    ? 'text-violet-200'
                                    : 'text-slate-600'
                                }`}
                              >
                                {isEquipped ? '任命済' : `${m.cost}PP`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* 特別政策（ディシジョン） */}
              <section className="space-y-2 pb-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>特別政策（ディシジョン）</span>
                </div>
                <div className="space-y-1.5">
                  {DECISIONS.map((dec) => {
                    const cd = Math.ceil(pol.decisionCooldowns[dec.id] ?? 0);
                    const unmetReason =
                      dec.requiresWar && !hud.playerAtWar
                        ? '交戦中のみ実行可'
                        : dec.requiresActiveResearch && !hud.hasActiveResearch
                        ? '研究進行中の領地が必要'
                        : dec.requiresLowMorale && !hud.hasLowMoraleProvince
                        ? '治安75%未満の領地が必要'
                        : dec.requiresLowFood && food >= 120
                        ? '食料120未満で実行可'
                        : null;
                    const canAfford = pp >= dec.ppCost && (!dec.goldCost || gold >= dec.goldCost);
                    const disabled = cd > 0 || Boolean(unmetReason) || !canAfford;
                    return (
                      <div
                        key={dec.id}
                        className={`p-2.5 rounded-lg border space-y-1.5 ${
                          !disabled
                            ? 'bg-slate-900/60 border-violet-400/35'
                            : 'bg-slate-950/40 border-white/5'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-100">
                              {dec.name}
                            </div>
                            <div className="text-[10px] text-emerald-300/90 mt-0.5">
                              {dec.effectBadge}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => engineRef.current?.executeDecision(dec.id)}
                            className={`px-2.5 py-1.5 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              !disabled
                                ? 'bg-violet-400 hover:bg-violet-300 text-slate-950'
                                : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {cd > 0
                              ? `${cd}秒後`
                              : dec.goldCost
                              ? `${dec.ppCost}PP·${dec.goldCost}G`
                              : `${dec.ppCost}PP`}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-snug">{dec.desc}</p>
                        {unmetReason ? (
                          <div className="text-[9.5px] text-rose-300/85">条件: {unmetReason}</div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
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
                自国ボールからドラッグ出撃可。同盟国への援軍には{pfTransportShip.name}・{pfTransportPlane.name}の研究が必要です。
              </p>
            </div>

            {/* Dispatch Unit Selector */}
            <div className="pb-3 border-b border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">出撃ユニット選択</span>
                <button
                  type="button"
                  onClick={() => onChangeTab('research')}
                  className="text-sky-300 hover:text-sky-200 underline underline-offset-2"
                >
                  研究へ
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(['infantry', 'battleship', 'fighter', 'transportShip', 'transportPlane'] as UnitType[]).map((uId) => {
                  const isActive = hud.selectedUnitType === uId;
                  const opt = uId !== 'infantry' ? hud.unitLaunchOptions[uId] : null;
                  const unlocked = uId === 'infantry' || Boolean(opt && opt.totalStock >= 1);
                  const label =
                    uId === 'infantry'
                      ? '歩兵'
                      : uId === 'battleship'
                      ? pfBattleship.shortName
                      : uId === 'transportShip'
                      ? pfTransportShip.shortName
                      : uId === 'fighter'
                      ? pfFighter.shortName
                      : pfTransportPlane.shortName;
                  const tierText =
                    uId === 'infantry'
                      ? '常備'
                      : opt
                      ? `${TIER_ROMAN[opt.tier]}·${opt.totalStock}`
                      : '未';
                  return (
                    <button
                      key={uId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => engineRef.current?.setSelectedUnitType(uId)}
                      title={
                        uId === 'infantry'
                          ? '常備歩兵'
                          : opt
                          ? `${label} ${TIER_ROMAN[opt.tier]}（保有 ${opt.totalStock}${getUnitCounterLabel(uId)}）`
                          : '研究・生産が必要'
                      }
                      className={`py-1.5 px-1 rounded-md border text-center transition-colors disabled:opacity-35 ${
                        isActive
                          ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                          : 'bg-slate-900/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[10px] font-medium leading-tight truncate">{label}</div>
                      <div
                        className={`text-[9px] font-mono mt-0.5 ${
                          opt && opt.totalStock >= 1 ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {tierText}
                      </div>
                    </button>
                  );
                })}
              </div>
              {hud.selectedUnitType !== 'infantry' && selectedUnitOpt && selectedUnitStats ? (
                <div className="text-[10px] text-slate-300 bg-slate-950/50 border border-white/5 rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="truncate">
                    拠点: <strong className="text-sky-200">{selectedUnitOpt.provinceName}</strong> (
                    {TIER_ROMAN[selectedUnitOpt.tier]} · 保有{selectedUnitOpt.stock}
                    {getUnitCounterLabel(hud.selectedUnitType)})
                  </span>
                  <span className="font-mono text-amber-300 shrink-0">
                    上限{selectedUnitStats.maxTroops} · {selectedUnitStats.attackMult.toFixed(2)}倍
                  </span>
                </div>
              ) : null}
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
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      disabled={!bestAllyTransportOpt}
                      onClick={() => engineRef.current?.launchAttackAtSelected()}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Users className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {bestAllyTransportOpt
                          ? `${provDef?.name}へ${getUnitDisplayName(
                              bestAllyTransportOpt.unit,
                              bestAllyTransportOpt.opt.tier,
                              pId
                            )}で援軍`
                          : `${pfTransportShip.shortName}/${pfTransportPlane.shortName}の生産が必要`}
                      </span>
                    </button>
                    {bestAllyTransportOpt ? (
                      <div className="text-[10px] text-emerald-300/90 flex items-center justify-between px-1">
                        <span>派遣元: {bestAllyTransportOpt.opt.provinceName}（保有{bestAllyTransportOpt.opt.stock}）</span>
                        <span className="font-mono">
                          最大{UNIT_RESEARCH_DEFS[bestAllyTransportOpt.unit].tiers[bestAllyTransportOpt.opt.tier].maxTroops}兵
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onChangeTab('research')}
                        className="w-full text-[10px] text-sky-300 hover:text-sky-200 underline underline-offset-2 py-0.5"
                      >
                        研究タブで{pfTransportShip.name}・{pfTransportPlane.name}を研究・生産する
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.launchAttackAtSelected()}
                    disabled={
                      rel?.status === 'nap' ||
                      (hud.selectedUnitType !== 'infantry' &&
                        (!selectedUnitOpt || !selectedUnitOpt.inRange || selectedUnitOpt.stock < 1))
                    }
                    className="w-full py-2.5 px-4 rounded-lg bg-[#C83E2B] hover:bg-[#b53523] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Swords className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {hud.selectedUnitType !== 'infantry' && selectedUnitOpt
                        ? `${getUnitDisplayName(hud.selectedUnitType, selectedUnitOpt.tier, pId)}で${provDef?.name}へ出撃${
                            selectedUnitOpt.stock < 1
                              ? '（要生産）'
                              : selectedUnitOpt.inRange
                              ? ''
                              : '（射程外）'
                          }`
                        : `${provDef?.name}へ最寄り領から出撃`}
                    </span>
                  </button>
                )}
                <ActionRow
                  title={hud.isSelectedAdjacentToPlayer ? '先制砲撃支援（隣接国）' : '先制砲撃支援（隣接国限定）'}
                  desc={
                    hud.isSelectedAdjacentToPlayer
                      ? `着弾時に約${6 + Math.round(hud.playerTech.attackLv * 1.2)}の損害と士気低下`
                      : `隣国のみ砲撃可。遠方は下の「${pfBomber.name}」で爆撃できます`
                  }
                  costText={hud.isSelectedAdjacentToPlayer ? `資金 ${COSTS.artillery}` : '射程外'}
                  disabled={
                    !hud.isSelectedAdjacentToPlayer ||
                    gold < COSTS.artillery ||
                    rel?.status === 'nap' ||
                    rel?.status === 'alliance'
                  }
                  icon={<Crosshair className="w-3.5 h-3.5 text-orange-400" />}
                  onClick={() => engineRef.current?.fireArtillery()}
                />
                {bomberOpt && bomberSpec && bomberOpt.stock >= 1 ? (
                  <ActionRow
                    title={`${pfBomber.name} ${TIER_ROMAN[bomberOpt.tier]} 急降下爆撃 (保有${bomberOpt.totalStock}機)`}
                    desc={`${bomberOpt.provinceName}発進 · 約${bomberSpec.damage + hud.playerTech.attackLv * 2}損害 / 士気-${bomberSpec.moraleDrop}`}
                    costText={`資金 ${bomberSpec.sortieGold}`}
                    disabled={
                      gold < bomberSpec.sortieGold ||
                      rel?.status === 'nap' ||
                      rel?.status === 'alliance'
                    }
                    icon={<Bomb className="w-3.5 h-3.5 text-rose-400" />}
                    onClick={() => engineRef.current?.launchBomberStrike()}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onChangeTab('research')}
                    className="w-full px-3 py-2 rounded-lg border border-rose-400/30 bg-rose-500/8 hover:bg-rose-500/16 text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-rose-200">
                        <Bomb className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">
                          {bomberOpt ? `${pfBomber.name}（保有0機・要生産）` : `${pfBomber.name}（遠距離用）`}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {bomberOpt
                          ? '研究タブで1機ずつ生産すると遠距離爆撃できます'
                          : `研究タブで「${pfBomber.name}Ⅰ」を研究・生産すると世界中へ爆撃可能`}
                      </div>
                    </div>
                    <span className="text-[10px] text-sky-300 underline shrink-0">研究へ</span>
                  </button>
                )}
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

        {/* ============================ 研究 (RESEARCH) ============================ */}
        {activeTab === 'research' ? (
          isOwned && prov ? (
            <div className="space-y-3">
              <div className="pb-2 border-b border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300 truncate">
                    {provDef?.name} の研究・生産施設
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0">1機/1隻ずつ生産</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                  研究は設計図の解放です。出撃させるには各領地で<strong className="text-slate-200">1隻/1機ずつ生産</strong>してください。同盟援軍にも「{pfTransportShip.name}」か「{pfTransportPlane.name}」の保有が必要です。
                </p>
              </div>

              {activeRes ? (
                <div className="p-2.5 rounded-lg bg-sky-500/12 border border-sky-400/40 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-sky-200">
                      研究進行中：{getNationUnitFlavor(pId, activeRes.unit).name}{' '}
                      {TIER_ROMAN[activeRes.targetTier]}
                    </span>
                    <span className="font-mono tabular-nums text-amber-300 text-[11px]">
                      あと {Math.ceil(activeRes.remaining)}秒
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(100, (1 - activeRes.remaining / Math.max(1, activeRes.duration)) * 100)
                        )}%`,
                        backgroundColor: UNIT_RESEARCH_DEFS[activeRes.unit].accent,
                      }}
                    />
                  </div>
                </div>
              ) : null}

              {activeProd ? (
                <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-400/40 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-200">
                      生産進行中：{getNationUnitFlavor(pId, activeProd.unit).name}{' '}
                      {TIER_ROMAN[activeProd.tier]}（1{getUnitCounterLabel(activeProd.unit)}）
                    </span>
                    <span className="font-mono tabular-nums text-amber-300 text-[11px]">
                      あと {Math.ceil(activeProd.remaining)}秒
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(100, (1 - activeProd.remaining / Math.max(1, activeProd.duration)) * 100)
                        )}%`,
                        backgroundColor: UNIT_RESEARCH_DEFS[activeProd.unit].accent,
                      }}
                    />
                  </div>
                </div>
              ) : null}

              <div className="space-y-2.5">
                {RESEARCH_UNIT_IDS.map((uId: ResearchUnitType) => {
                  const def = UNIT_RESEARCH_DEFS[uId];
                  const uFlavor = getNationUnitFlavor(pId, uId);
                  const curTier = provResearch[uId] as ResearchTier;
                  const nextTier = curTier < 3 ? ((curTier + 1) as 1 | 2 | 3) : null;
                  const nextSpec = nextTier ? def.tiers[nextTier] : null;
                  const canAfford =
                    nextSpec !== null && gold >= nextSpec.goldCost && food >= nextSpec.foodCost;
                  const disabled = !nextTier || Boolean(activeRes) || !canAfford;
                  const Icon =
                    uId === 'battleship'
                      ? Anchor
                      : uId === 'transportShip'
                      ? Ship
                      : uId === 'bomber'
                      ? Bomb
                      : Plane;

                  return (
                    <div
                      key={uId}
                      className="rounded-lg border border-white/10 bg-slate-900/55 p-2.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: def.accent }} />
                            <span className="text-xs font-semibold text-slate-100">{uFlavor.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              {def.category === 'combat'
                                ? '戦闘'
                                : def.category === 'bomber'
                                ? '爆撃'
                                : '輸送'}{' '}
                              · {def.domain === 'sea' ? '海' : '空'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                            {uFlavor.desc}
                          </p>
                        </div>
                        <span
                          className="text-[11px] font-mono font-semibold shrink-0"
                          style={{ color: curTier > 0 ? def.accent : '#64748B' }}
                        >
                          {curTier > 0 ? TIER_ROMAN[curTier] : '未研究'}
                        </span>
                      </div>

                      {/* Tier Ⅰ / Ⅱ / Ⅲ spec breakdown */}
                      <div className="grid grid-cols-3 gap-1">
                        {([1, 2, 3] as const).map((t) => {
                          const sp = def.tiers[t];
                          const bSp = uId === 'bomber' ? BOMBER_SORTIE_SPECS[t] : null;
                          const done = curTier >= t;
                          const isNext = nextTier === t;
                          return (
                            <div
                              key={t}
                              className={`rounded border px-1.5 py-1 text-center ${
                                done
                                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                                  : isNext
                                  ? 'bg-slate-800/90 border-sky-400/45 text-slate-100'
                                  : 'bg-slate-950/50 border-white/5 text-slate-500'
                              }`}
                            >
                              <div className="text-[10px] font-semibold">
                                {TIER_ROMAN[t]} {done ? '済' : ''}
                              </div>
                              {bSp ? (
                                <>
                                  <div className="text-[9px] font-mono leading-tight mt-0.5">
                                    威{bSp.damage}
                                  </div>
                                  <div className="text-[9px] font-mono leading-tight">
                                    士-{bSp.moraleDrop}
                                  </div>
                                  <div className="text-[9px] font-mono leading-tight opacity-85">
                                    金{bSp.sortieGold}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-[9px] font-mono leading-tight mt-0.5">
                                    兵{sp.maxTroops}
                                  </div>
                                  <div className="text-[9px] font-mono leading-tight">
                                    戦×{sp.attackMult.toFixed(2)}
                                  </div>
                                  <div className="text-[9px] font-mono leading-tight opacity-85">
                                    速×{sp.speedMult.toFixed(2)}
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400 truncate">
                            射程：{def.rangeLabel}
                            {isNavalUnit(uId) ? (
                              <span
                                className={`ml-1 ${
                                  hud.selectedProvinceIsCoastal ? 'text-sky-300' : 'text-rose-300'
                                }`}
                              >
                                {hud.selectedProvinceIsCoastal ? '・沿岸OK' : '・沿岸限定'}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[10px] font-mono text-amber-200 shrink-0">
                            保有 {provStock[uId]}
                            {getUnitCounterLabel(uId)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {nextTier && nextSpec ? (
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => engineRef.current?.startProvinceResearch(uId, prov.id)}
                              className="flex-1 px-2 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-[10px] font-semibold whitespace-nowrap transition-colors"
                            >
                              {TIER_ROMAN[nextTier]}研究 金{nextSpec.goldCost}·食{nextSpec.foodCost}
                            </button>
                          ) : (
                            <span className="flex-1 text-center py-1 rounded bg-emerald-500/10 border border-emerald-400/25 text-[10px] font-semibold text-emerald-300">
                              研究完了
                            </span>
                          )}
                          {curTier >= 1 ? (
                            (() => {
                              const pSpec = PRODUCTION_SPECS[uId][curTier as 1 | 2 | 3];
                              const navalBlocked = isNavalUnit(uId) && !hud.selectedProvinceIsCoastal;
                              const canBuild =
                                !navalBlocked && !activeProd && gold >= pSpec.goldCost && food >= pSpec.foodCost;
                              const cnt = getUnitCounterLabel(uId);
                              return (
                                <button
                                  type="button"
                                  disabled={!canBuild}
                                  onClick={() => engineRef.current?.startProvinceProduction(uId, prov.id)}
                                  title={
                                    navalBlocked
                                      ? `${uFlavor.name}は海に接した沿岸の領地でのみ生産できます`
                                      : `${uFlavor.name} ${TIER_ROMAN[curTier]} を1${cnt}生産（資金${pSpec.goldCost}・食料${pSpec.foodCost}・${pSpec.durationSec}秒）`
                                  }
                                  className="px-2 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[10px] font-semibold whitespace-nowrap transition-colors shrink-0"
                                >
                                  {navalBlocked
                                    ? '沿岸領地のみ'
                                    : `1${cnt}生産 金${pSpec.goldCost}·食${pSpec.foodCost}`}
                                </button>
                              );
                            })()
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {hud.researchedProvinces.length > 0 ? (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[11px] text-slate-400">研究・生産済みの自国領</div>
                  <div className="space-y-1">
                    {hud.researchedProvinces.slice(0, 12).map((rp) => (
                      <button
                        key={rp.id}
                        type="button"
                        onClick={() => engineRef.current?.selectProvinceById(rp.id, true)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[10px] transition-colors ${
                          prov.id === rp.id
                            ? 'bg-sky-500/18 border-sky-400/50 text-sky-100'
                            : 'bg-slate-950/50 border-white/5 hover:border-white/20 text-slate-300'
                        }`}
                      >
                        <span className="font-medium truncate">
                          {rp.name}
                          {!rp.isCoastal ? (
                            <span className="ml-1 text-[9px] text-slate-500">内陸</span>
                          ) : null}
                        </span>
                        <span className="font-mono text-amber-300 shrink-0 text-[9px] text-right">
                          {RESEARCH_UNIT_IDS.filter((id) => rp.research[id] > 0)
                            .map((id) => `${getNationUnitFlavor(pId, id).shortName}${TIER_ROMAN[rp.research[id]]}×${rp.stock[id]}`)
                            .join(' ')}
                          {rp.activeResearch
                            ? ` (研:${getNationUnitFlavor(pId, rp.activeResearch.unit).shortName})`
                            : ''}
                          {rp.activeProduction
                            ? ` (生:${getNationUnitFlavor(pId, rp.activeProduction.unit).shortName})`
                            : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyProvinceNotice
              message={`研究を行いたい自分の領地をクリックすると、その領地専用の${pfBattleship.name}・${pfTransportShip.name}・${pfFighter.name}・${pfTransportPlane.name}・${pfBomber.name}をⅠ〜Ⅲ段階まで研究できます。`}
              playerId={hud.playerNationId}
              onJumpHome={() =>
                engineRef.current?.selectProvinceById(hud.lastOwnedProvinceId ?? hud.playerNationId, true)
              }
            />
          )
        ) : null}

        {/* ============================ 外交 (DIPLOMACY) ============================ */}
        {activeTab === 'diplomacy' ? (
          <>
            {/* 世界緊張度 & 正当化一覧 */}
            <div className="p-2.5 rounded-lg bg-slate-900/65 border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      hud.worldTension >= TENSION_FREE_WAR_THRESHOLD
                        ? 'text-rose-400'
                        : hud.worldTension >= 60
                        ? 'text-orange-400'
                        : 'text-amber-300'
                    }`}
                  />
                  <span>世界緊張度</span>
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-amber-200">
                  {hud.worldTension}%
                  {hud.worldTension >= TENSION_FREE_WAR_THRESHOLD ? (
                    <span className="ml-1.5 text-[9.5px] font-sans text-rose-300">即開戦可</span>
                  ) : null}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    hud.worldTension >= TENSION_FREE_WAR_THRESHOLD
                      ? 'bg-rose-500'
                      : hud.worldTension >= 60
                      ? 'bg-orange-400'
                      : hud.worldTension >= 35
                      ? 'bg-amber-400'
                      : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.max(2, Math.min(100, hud.worldTension))}%` }}
                />
              </div>
              {hud.playerWarJustifications.length > 0 ? (
                <div className="space-y-1 pt-0.5">
                  {hud.playerWarJustifications.map((j) => {
                    const tName = NATION_MAP[j.targetId]?.name ?? j.targetId;
                    return (
                      <button
                        key={j.targetId}
                        type="button"
                        onClick={() => engineRef.current?.selectNation(j.targetId, true)}
                        className={`w-full flex items-center justify-between px-2 py-1 rounded text-[10px] border transition-colors ${
                          j.ready
                            ? 'bg-rose-500/18 border-rose-400/50 text-rose-100'
                            : 'bg-amber-500/12 border-amber-400/35 text-amber-100'
                        }`}
                      >
                        <span className="truncate font-medium">対 {tName}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {j.ready ? '開戦可！' : `あと${Math.ceil(j.remaining)}秒`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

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
                      {(() => {
                        const just = hud.playerWarJustifications.find(
                          (j) => j.targetId === ownerDef.id
                        );
                        const freeWar = hud.worldTension >= TENSION_FREE_WAR_THRESHOLD;
                        if (just?.ready || freeWar) {
                          return (
                            <ActionRow
                              title="宣戦布告"
                              desc={
                                just?.ready
                                  ? '正当化完了・直ちに交戦へ突入'
                                  : `世界緊張度${TENSION_FREE_WAR_THRESHOLD}%以上のため即開戦可`
                              }
                              costText={just?.ready ? '正当化済' : '即開戦'}
                              disabled={false}
                              danger
                              onClick={() => engineRef.current?.declareWar(ownerDef.id)}
                            />
                          );
                        }
                        if (just) {
                          const pct = Math.max(
                            4,
                            Math.min(100, (1 - just.remaining / Math.max(1, just.duration)) * 100)
                          );
                          return (
                            <div className="p-2.5 rounded-lg border border-amber-400/45 bg-amber-500/12 space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-amber-200">
                                  宣戦正当化を準備中
                                </span>
                                <span className="font-mono tabular-nums text-[11px] text-amber-300">
                                  あと {Math.ceil(just.remaining)}秒
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                                <div
                                  className="h-full bg-amber-400 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        }
                        return (
                          <ActionRow
                            title="宣戦正当化"
                            desc="完了後に宣戦布告可能（緊張85%↑は不要）"
                            costText={`${JUSTIFY_PP_COST}PP`}
                            disabled={pp < JUSTIFY_PP_COST}
                            danger
                            onClick={() => engineRef.current?.justifyWar(ownerDef.id)}
                          />
                        );
                      })()}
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
                        desc={
                          bestAllyTransportOpt
                            ? `${bestAllyTransportOpt.opt.provinceName}から${getUnitDisplayName(
                                bestAllyTransportOpt.unit,
                                bestAllyTransportOpt.opt.tier,
                                pId
                              )}で${provDef?.name}へ派遣`
                            : `${pfTransportShip.name}Ⅰ または ${pfTransportPlane.name}Ⅰ の研究完了が必要`
                        }
                        costText={
                          bestAllyTransportOpt
                            ? `${Math.round(hud.sendRatio * 100)}%`
                            : '研究必要'
                        }
                        disabled={!bestAllyTransportOpt}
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

function PoliticsModSummary({ mods }: { mods: PoliticsModifiers }) {
  const entries: Array<{ label: string; pct: number; invert?: boolean; raw?: string }> = [
    { label: '税収', pct: Math.round((mods.goldMult - 1) * 100) },
    { label: '食料', pct: Math.round((mods.foodMult - 1) * 100) },
    { label: '消費', pct: Math.round((mods.foodUpkeepMult - 1) * 100), invert: true },
    { label: '増兵', pct: Math.round((mods.regenMult - 1) * 100) },
    { label: '上限', pct: Math.round((mods.capMult - 1) * 100) },
    { label: '攻撃', pct: Math.round((mods.attackMult - 1) * 100) },
    { label: '防衛', pct: Math.round((mods.defenseMult - 1) * 100) },
    { label: '速度', pct: Math.round((mods.speedMult - 1) * 100) },
    { label: '研究', pct: Math.round((mods.researchSpeedMult - 1) * 100) },
    { label: '士気', pct: Math.round((mods.moraleRegenMult - 1) * 100) },
    { label: 'PP', pct: Math.round((mods.ppMult - 1) * 100) },
  ];
  const visible = entries.filter((e) => e.pct !== 0);
  if (mods.giftBonus > 0) {
    visible.push({ label: '親善', pct: mods.giftBonus, raw: `+${mods.giftBonus}` });
  }
  if (visible.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 pt-0.5">
      {visible.map((e) => {
        const isGood = e.invert ? e.pct < 0 : e.pct > 0;
        const text = e.raw ?? `${e.pct > 0 ? '+' : ''}${e.pct}%`;
        return (
          <span
            key={e.label}
            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono tabular-nums border ${
              isGood
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
            }`}
          >
            {e.label}{text}
          </span>
        );
      })}
    </div>
  );
}

