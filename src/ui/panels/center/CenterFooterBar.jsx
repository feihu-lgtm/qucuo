import { useEffect, useRef, useState } from "react";
import GroundItemStrip from "../../components/GroundItemStrip.jsx";
import StreetCrimeCard from "../../components/StreetCrimeCard.jsx";
import RoadEventBar from "../../components/RoadEventBar.jsx";
import RendezvousAgendaCard from "../../components/RendezvousAgendaCard.jsx";
import RendezvousPartingCard from "../../components/RendezvousPartingCard.jsx";
import IntimateTicketBar from "../../components/IntimateTicketBar.jsx";
import { Icon } from "../../primitives/index.js";
import { useGameStore } from "../../../store/gameStore.js";
import {
  useSessionUi, setInput, setInputCapsule, setQuestHintsCollapsed, setTurnToolsOpen,
} from "../../../store/sessionUiStore.js";
import { isQuestChoiceOpen } from "../../../domain/rules/quests/questEngine.js";
import { partitionPeople } from "../left/peopleRoster.js";
import { getGroundItems } from "../../../domain/rules/map/groundScope.js";
import { THEME_VARS } from "../../../utils/theme.js";
import { choiceDisplayLabel, stripMechanicTags } from "../../../domain/rules/quests/immersionText.js";

// 「此处可推进」按钮的文字：任务名，后面括注委托人。阶段把 giver 明写成 null 表示这一步不提委托人；
// 没写（undefined）就沿用任务的委托人。原先没写时会印出「（undefined）」。
export function progressLabel(entry) {
  const stageGiver = entry?.stage?.giver;
  const giver = stageGiver === null ? "" : (stageGiver || entry?.quest?.giver || "");
  return `${entry?.quest?.title || ""}${giver ? `（${giver}）` : ""}`;
}

export default function CenterFooterBar({ ui, turn, handlers }) {
  const room = useGameStore(s => s.room);
  const innerRoomName = useGameStore(s => s.innerRoomName);
  const questProgress = useGameStore(s => s.questProgress);
  const flags = useGameStore(s => s.flags);
  const varTree = useGameStore(s => s.varTree);
  const inv = useGameStore(s => s.inv);
  const charMoney = useGameStore(s => s.char?.money);
  const {
    availableQuestsHere,
    inputRef, composingRef,
  } = ui;
  const loading = useSessionUi(s => s.loading);
  const duelPending = useSessionUi((s) => s.duelPending);
  const pendingTalks = useSessionUi(s => s.pendingTalks);
  const waitSecs = useSessionUi(s => s.waitSecs);
  const input = useSessionUi(s => s.input);
  const capsule = useSessionUi(s => s.inputCapsule);
  const companionState = useGameStore(s => s.companionState);
  const narratorName = useGameStore(s => s.narrator?.name) || "旁白";
  const { questPanel, screenHandlers } = handlers;
  const isMobile = useSessionUi(s => s.isMobile);
  const turnToolsOpen = useSessionUi(s => s.turnToolsOpen);
  // 回滚与重来共用调度器的回滚闸：本回合还在生成时两枚一起置灰
  const rollbackBlocked = Boolean(turn.rollbackBlocked);

  // W-INPUT 单框合一：@ 浮层（点 @ 钮或框首敲 @ 唤起）+ 一次性胶囊。
  // visibleNpcs 用 D6 同源口径（partitionPeople.present：内层过滤+随行+留守在此）。
  const [atMenuOpen, setAtMenuOpen] = useState(false);
  // 绝话（choice.final）点下去之前先确认后果
  const [pendingFinal, setPendingFinal] = useState(null);
  const atMenuRef = useRef(null);
  const visibleNpcs = partitionPeople({ room, innerRoomName, companionState }).present;
  const groundItems = getGroundItems({ room, innerRoomName });
  useEffect(() => {
    if (!atMenuOpen) return undefined;
    const closeOutside = (event) => {
      if (!atMenuRef.current?.contains(event.target)) setAtMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [atMenuOpen]);
  const pickCapsule = (cap) => {
    setInputCapsule(cap);
    setAtMenuOpen(false);
    // 框首敲 @ 唤起的，选人后顺手把那个 @ 吃掉
    if (input === "@") setInput("");
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const capsuleLabel = capsule?.kind === "whisper" ? `私语·${capsule.name || narratorName}`
    : capsule?.kind === "pigeon" ? `飞鸽·${capsule.name}`
    : capsule?.kind === "target" ? `@${capsule.name}` : "";
  const onInputKeyDown = (e) => {
    // 空框 Backspace 剥胶囊（与点 × 同效）
    if (e.key === "Backspace" && !input && capsule) {
      e.preventDefault();
      setInputCapsule(null);
      return;
    }
    turn.onKey(e);
  };
  const onInputChange = (e) => {
    const value = e.target.value;
    setInput(value);
    // 框首敲入 @ 唤起浮层；删掉了就收起
    if (value === "@") setAtMenuOpen(true);
    else if (atMenuOpen && !value.startsWith("@")) setAtMenuOpen(false);
  };

  const hintEntries = availableQuestsHere.filter(e => e.stage.playerHint);
  const hintSig = hintEntries.map(e => `${e.quest.id}:${e.stage.id ?? e.stage.playerHint}`).join("|");
  const hintsCollapsedSig = useSessionUi(s => s.questHintsCollapsed);
  const hintsCollapsed = hintsCollapsedSig != null;
  const hintsHaveNew = hintsCollapsed && hintsCollapsedSig !== hintSig;

  // 打坐、回滚、重来：都是「对这一步动手」，桌面并排在发送键右侧，手机收进托盘
  const turnToolButtons = (
    <>
      <button
        type="button"
        className="game-meditate-button mobile-touch-target"
        data-testid="footer-meditate"
        disabled={loading}
        onClick={() => handlers.progressionHandlers?.meditate?.()}
        title="打坐运功：不耗时辰，恢复部分气血"
        aria-label="打坐运功"
      >⊙ 打坐</button>
      <button
        type="button"
        className="game-meditate-button mobile-touch-target"
        data-testid="footer-rollback"
        disabled={rollbackBlocked}
        onClick={() => turn.rollbackOneStep?.()}
        title={rollbackBlocked ? "回滚：等这一步落定后才能用" : "回滚：撤销上一步行动，还原到落子之前"}
        aria-label="回滚"
      >↶ 回滚</button>
      <button
        type="button"
        className="game-meditate-button mobile-touch-target"
        data-testid="footer-reroll"
        disabled={rollbackBlocked}
        onClick={() => turn.rerollOneStep?.()}
        title={rollbackBlocked ? "重来：等这一步落定后才能用" : "重来：撤掉上一步的结果，照原话再走一遍"}
        aria-label="重来"
      >↻ 重来</button>
    </>
  );

  return (
    <>
      {(loading || pendingTalks > 0) && waitSecs > 0 && (
        <div
          className="footer-wait-bar"
          data-tone={waitSecs >= 30 ? "stalled" : waitSecs >= 12 ? "slow" : "idle"}
        >
          <span className="footer-wait-dot" aria-hidden="true" />
          <span>
            {waitSecs < 12 ? `思索中… 已等待 ${waitSecs}s`
              : waitSecs < 30 ? `有点慢，已等待 ${waitSecs}s（网络或模型繁忙，请再稍候）`
              : `已等待 ${waitSecs}s，可能卡住了——超过 60s 会自动超时报错，届时可重试或去设置换更快的模型`}
          </span>
        </div>
      )}

      {hintEntries.length > 0 && (
        // 任务介绍可一键收起（手机上几条介绍就占掉半屏正文，小狐狸实测）：顶上贴一条细把手，
        // 点了整块折起只留这一条；收起后冒出新提示仍收着，只在把手上标「新」，点开再看。
        <div className="footer-hint-wrap" data-collapsed={hintsCollapsed ? "true" : "false"} data-part="quest-hints">
          <button type="button" className="footer-hint-toggle" aria-expanded={!hintsCollapsed}
            aria-controls="footer-quest-hints" onClick={() => setQuestHintsCollapsed(hintsCollapsed ? null : hintSig)}>
            <span className="footer-hint-toggle-label">
              任务提示{hintsCollapsed ? ` ${hintEntries.length} 条` : ""}
              {hintsHaveNew && <span className="footer-hint-new">新</span>}
            </span>
            <span className="footer-hint-toggle-act">{hintsCollapsed ? "展开" : "收起"}<span className="footer-hint-chevron" aria-hidden="true" /></span>
          </button>
          <div className="footer-hint-fold" id="footer-quest-hints" aria-hidden={hintsCollapsed}>
            <div className="footer-hint-fold-inner">
              <div className="footer-hint-bar">
                {hintEntries.map(entry => (
                  <div key={entry.quest.id} className="footer-hint-row">
                    <span className="footer-hint-title"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>{entry.quest.title}</span>
                    <span className="footer-hint-text">{stripMechanicTags(entry.stage.playerHint)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 路遇可行之事：底栏一行，紧贴其他抉择（原在中栏顶上，正文末尾还重印一遍） */}
      <RoadEventBar onChoose={(label) => turn.act(label)} />

      {availableQuestsHere.some(e => !e.quest.hintOnly && !e.stage.choices?.length && !e.awaitingOpening) && (
        <div className="footer-action-bar">
          <span className="footer-progress-tag"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>此处可推进</span>
          {availableQuestsHere.filter(e => !e.quest.hintOnly && !e.stage.choices?.length && !e.awaitingOpening).map(entry => (
            <span
              key={entry.quest.id}
              onClick={() => questPanel.triggerQuestFromPanel(entry)}
              title={stripMechanicTags(entry.stage.playerHint ?? entry.stage.description)}
              className="quest-progress-btn"
            >
              {progressLabel(entry)}
            </span>
          ))}
        </div>
      )}

      {/* 此间还有的事：一次进门只自动演一段开场，其余的（含搁置后回来的）玩家点了才演 */}
      {availableQuestsHere.some(e => e.awaitingOpening) && (
        <div className="footer-action-bar">
          <span className="footer-progress-tag"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>此间还有的事</span>
          {availableQuestsHere.filter(e => e.awaitingOpening).map(entry => (
            <span key={entry.quest.id} className="quest-progress-btn" onClick={() => questPanel.playOpening?.(entry)}>
              细看「{entry.quest.title}」
            </span>
          ))}
        </div>
      )}

      {/* 绝话确认：这句说出口，这件事就此了结，接不回来——点之前先说清后果 */}
      {pendingFinal && (
        <div className="footer-action-bar" role="alertdialog" aria-label="确认了结">
          <span className="footer-choice-tag"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>{pendingFinal.choice.finalWarning || "这句话说出口，这件事就此了结，往后再也接不回来。"}</span>
          <span className="quest-choice-btn" onClick={() => { const p = pendingFinal; setPendingFinal(null); questPanel.triggerQuestChoice(p.entry, p.choice); }}>就这么说</span>
          <span className="quest-choice-btn" onClick={() => setPendingFinal(null)}>再想想</span>
        </div>
      )}

      {/* 进门开场还在写的段不亮抉择：先看见屋里的情形，再决定怎么做 */}
      {availableQuestsHere.some(e => e.stage.choices?.length && !e.awaitingOpening) && (
        <div className="footer-action-bar">
          <span className="footer-choice-tag"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>行动抉择</span>
          {availableQuestsHere.filter(e => e.stage.choices?.length && !e.awaitingOpening).map(entry => (
            <span key={entry.quest.id} className="footer-choice-group">
              <span className="footer-choice-title">{entry.quest.title}：</span>
              {entry.stage.choices
                .filter(choice => isQuestChoiceOpen(choice, { questProgress, flags, varTree, inv, money: charMoney }))
                .map(choice => {
                  const iconName = choice.resolve === "combat" ? "招式" : choice.resolve === "talk" ? "羁绊" : null;
                  return (
                    <span
                      key={choice.flag}
                      onClick={() => (choice.final ? setPendingFinal({ entry, choice }) : questPanel.triggerQuestChoice(entry, choice))}
                      title={choice.resolve === "combat" ? "会进入切磋，打赢才算数" : choice.resolve === "talk" ? "会进入对话，说赢才算数" : ""}
                      className="quest-choice-btn"
                    >
                      {iconName && <Icon name={iconName} size={11} />}{choiceDisplayLabel(choice)}
                    </span>
                  );
                })}
            </span>
          ))}
        </div>
      )}

      {/* 市井恶行四路抉择：即时剧情后在底部多一行，紧贴行动抉择条、输入框之上 */}
      {/* 开打确认框开着时收起抉择条：确认框已经接管了这一场，再点「迎战」会顶掉交涉前的回滚点（Devin Review） */}
      {!duelPending && <StreetCrimeCard onChoose={handlers.duelHandlers?.chooseCrime} />}
      {/* 书信之约见上面后的事务抉择（托付、赠物、同游、切磋、看货） */}
      {!duelPending && <RendezvousAgendaCard onChoose={handlers.duelHandlers?.chooseAgenda} />}
      {/* 赴约辞行：约好的时候到了，告别或再留一会 */}
      {!duelPending && <RendezvousPartingCard onChoose={handlers.duelHandlers?.chooseParting} />}
      {!duelPending && <IntimateTicketBar act={turn.act} />}

      <GroundItemStrip items={groundItems} onPickUp={screenHandlers.handleCollectGround} />

      {/* 手机：打坐、回滚、重来折进输入框右侧一枚开合钮，点开在输入栏上方铺一行 */}
      {isMobile && (
        <div className="footer-turn-tray" id="footer-turn-tray" data-open={turnToolsOpen ? "true" : "false"}>
          <div className="footer-turn-tray-inner">
            <div className="footer-turn-tray-row" role="group" aria-label="这一步">{turnToolButtons}</div>
          </div>
        </div>
      )}

      <div className="mobile-input-bar footer-input-bar">
        <div className="footer-input-inner">
          <div className="footer-input-box">
            {/* W-INPUT @ 触发点：与输入框融为一体，点按或框首敲 @ 唤起浮层 */}
            <span
              role="button"
              aria-label="指定对象或私聊旁白"
              aria-expanded={atMenuOpen}
              data-at-trigger="true"
              data-active={Boolean(atMenuOpen || capsule)}
              className="footer-at-btn"
              onClick={() => setAtMenuOpen(v => !v)}
            >@</span>
            {atMenuOpen && (
              <div
                ref={atMenuRef}
                role="menu"
                data-at-menu="true"
                className="footer-at-menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-at-option="whisper"
                  onClick={() => pickCapsule({ kind: "whisper", name: narratorName })}
                  className="at-menu-item"
                >{narratorName}（旁白私语 · 不耗回合）</button>
                {visibleNpcs.map(npc => (
                  <button
                    key={npc.name}
                    type="button"
                    role="menuitem"
                    data-at-option={`npc-${npc.name}`}
                    onClick={() => pickCapsule({ kind: "target", name: npc.name })}
                    className="at-menu-item"
                  >{npc.name}</button>
                ))}
              </div>
            )}
            {capsule && (
              <span data-input-capsule={capsule.kind} className="footer-capsule">
                {capsuleLabel}
                <span
                  role="button"
                  aria-label="取消指定"
                  data-capsule-clear="true"
                  onClick={() => setInputCapsule(null)}
                  className="footer-capsule-clear"
                >×</span>
              </span>
            )}
            <input
              className="game-input footer-input-field"
              ref={inputRef} value={input} onChange={onInputChange} onKeyDown={onInputKeyDown}
              onCompositionStart={() => { composingRef.current = true; }}
              onCompositionEnd={() => { composingRef.current = false; }}
              placeholder={
                capsule?.kind === "pigeon" ? `提笔给「${capsule.name}」写信，写罢按回车放飞信鸽…` :
                capsule?.kind === "whisper" ? (pendingTalks > 0 ? "旁白回话中…可先打字，待她说完再发" : `对${capsule.name || narratorName}说些什么…（不消耗回合）`) :
                loading ? "..." :
                "说话做事直接写，敲 @ 或 // 可私聊旁白与指定对象"
              }
            />
          </div>
          {/* 发送按钮：和回车同一个提交入口。手机上按回车不顺手，这里给一个看得见的按钮。
              pointerdown 时 preventDefault，点按钮不让输入框失焦，iOS 键盘不会收起。 */}
          <button
            type="button"
            className="game-send-button mobile-touch-target"
            data-on={Boolean(input.trim())}
            disabled={!input.trim()}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => turn.onKey.submit?.()}
            aria-label={capsule?.kind === "pigeon" ? "放飞信鸽" : "发送"}
          >{capsule?.kind === "pigeon" ? "放飞" : "发送"}</button>
        {isMobile ? (
          <button
            type="button"
            className="game-meditate-button footer-turn-toggle mobile-touch-target"
            data-testid="footer-turn-toggle"
            data-open={turnToolsOpen ? "true" : "false"}
            aria-expanded={turnToolsOpen}
            aria-controls="footer-turn-tray"
            aria-label={turnToolsOpen ? "收起打坐、回滚、重来" : "展开打坐、回滚、重来"}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => setTurnToolsOpen(v => !v)}
          >⊙<span className="footer-turn-chevron" aria-hidden="true" /></button>
        ) : (
          <div className="footer-turn-tools" role="group" aria-label="这一步">{turnToolButtons}</div>
        )}
        </div>
      </div>
    </>
  );
}
