import React from "react";
import { useViewport } from "../hooks/useViewport.js";
import "./tutorial.css";

// 新手导览。电脑与手机各一版，内容同源（下面几张表），版式分开：
//   · 电脑：半透明遮罩盖在真界面上，说明卡按左、中、右三栏的位置贴住，输入框的说明贴在底部正中，点任意处收起；
//   · 手机：一张从上往下读的说明页，先讲输入框，再讲左中右怎么切，末尾是菜单与添加到主屏幕；只有「知道了」收起。
// 口径以现行界面为准：行动、对话、私聊旁白、亲密都并进了同一个输入框，没有输入框上方那排模式按钮。

const Kbd = ({ children }) => <kbd className="tut-kbd">{children}</kbd>;

// 输入框：每行 [名目, 说明]。turnTools 按设备换说法（电脑三枚在发送键右边，手机折进 ⊙）。
function inputRows(isMobile) {
  return [
    ["直接写", <>想做什么、想说什么，照直写进框里，回车或点「发送」。比如「去豆花摊坐坐」「问掌柜：镇上近来可太平？」。每发一句，江湖走一步。</>],
    ["@某人", <>点框左边的 <Kbd>@</Kbd>，或在框首敲 <Kbd>@</Kbd>，选一位在场的人，框里出现她的名签，再写要对她做的事、说的话。点名签上的 × 取消。</>],
    ["私聊旁白", <>就是 <Kbd>@</Kbd> 旁白：@ 里第一项就是她；也可以直接以 <Kbd>//</Kbd> 开头写。问规则、提要求、说悄悄话都行，<b>不耗回合</b>。</>],
    ["亲密", <>没有单独的开关按钮。对方好感到了<b>她自己的门槛</b>，亲密举动才会顺水推舟，没到她会婉拒；门槛随性情高低不同，温婉的好说些，冷傲、贞烈的难得多。身上有「女眷一次卡」时，会先问你要不要亮卡。成人向写作规则在 设置 → 其他 → NSFW，默认开着。</>],
    ["打坐 · 回滚 · 重来", isMobile
      ? <>收在输入框最右边的 <Kbd>⊙</Kbd> 里，点开在输入框上面铺一行。打坐回气血、不耗时辰；回滚撤掉上一步；重来照原话把上一步再走一遍。</>
      : <>在「发送」右边并排三枚。打坐回气血、不耗时辰；回滚撤掉上一步；重来照原话把上一步再走一遍。</>],
    ["飞鸽传书", <>左栏「人物」里，不在此地的人名旁点「飞鸽」，框里换成写信，写罢回车放飞，耗一只信鸽。</>],
  ];
}

const DOCK_ROWS = [
  ["任务提示", "此地眼下有哪些事可做，一张一件。嫌占地方可以点「收起」。"],
  ["此处可推进", "点一下，这段任务就往下走。"],
  ["行动抉择", "任务走到岔口时出现，点选你的决定；绝话会先问一句再落定。"],
  ["地上", "此地地上的东西，点一下拾起或细看。"],
];

const LEFT_ROWS = [
  ["此地", "所在地点、出口、附近地点与小地图。"],
  ["人物", "在场、随行和附近的人，此地能进的建筑，以及据点内层的小地图。"],
  ["走动", <>点出口或地图上已探明的地方，或在框里敲 <Kbd>n</Kbd> <Kbd>s</Kbd> <Kbd>e</Kbd> <Kbd>w</Kbd>（北南东西）。</>],
  ["内外两层", "外层是据点之间的大地图；进了据点，里面还有一片能走动的内层，如村口、饭馆、药铺。"],
];

const CENTER_ROWS = [
  ["正文", "故事在这里展开。「」里是人物说的话，其余是叙述。"],
  ["底稿", "每次 AI 调用的提示词与原文，查问题用。"],
  ["卷宗", "一行一事的账目与风闻。"],
  ["记忆", "谁记住了什么：心账、知晓、低语。"],
  ["书信", "来往书信，有未读会标数。"],
];

const RIGHT_ROWS = [
  ["人物", "气血、银两、七维与内外功。"],
  ["任务 · 行程", "任务进度；此地能进的去处、约会邀约、亲见或听人说起的盛事。"],
  ["武学 · 行囊", "招式与功夫；装备与背包。"],
  ["羁绊 · 江湖", "同伴与旁白；各人好感与江湖见闻。"],
];

function GuideRows({ rows }) {
  return (
    <dl className="tut-rows">
      {rows.map((row) => (
        <div className="tut-row" key={row[0]}>
          <dt>{row[0]}</dt>
          <dd>{row[1]}</dd>
        </div>
      ))}
    </dl>
  );
}

function GuideCard({ place, title, children, className = "" }) {
  return (
    <section className={`tut-card ${className}`}>
      <header className="tut-card-head">
        {place && <span className="tut-card-place">{place}</span>}
        <h3 className="tut-card-title">{title}</h3>
      </header>
      {children}
    </section>
  );
}

function DesktopGuide({ onClose }) {
  return (
    <div className="tutorial-overlay tut-desktop" onClick={onClose} role="dialog" aria-label="新手导览">
      <header className="tut-head">
        <h2 className="tut-title">新手导览</h2>
        <p className="tut-sub">一个框说话做事，三栏各管一摊。点任意处收起，顶栏的「教程」可以再打开。</p>
      </header>
      <div className="tut-columns">
        <GuideCard place="左栏" title="此地 · 人物"><GuideRows rows={LEFT_ROWS} /></GuideCard>
        <GuideCard place="中栏" title="正文与页签" className="tut-card-center"><GuideRows rows={CENTER_ROWS} /></GuideCard>
        <GuideCard place="右栏" title="侠客"><GuideRows rows={RIGHT_ROWS} /></GuideCard>
      </div>
      <div className="tut-bottom">
        <GuideCard place="输入框上方" title="此刻能做的事" className="tut-card-dock"><GuideRows rows={DOCK_ROWS} /></GuideCard>
        <GuideCard place="输入框" title="说话做事都在这一个框里" className="tut-card-input">
          <GuideRows rows={inputRows(false)} />
          <p className="tut-foot">敲 <Kbd>help</Kbd> 随时看简要指令。顶栏右侧一排图标依次是图鉴、日志、存档、设置、主菜单、日夜、全屏、音乐、教程与上报问题。</p>
        </GuideCard>
      </div>
    </div>
  );
}

function MobileGuide({ onClose }) {
  return (
    <div className="tutorial-overlay tut-mobile" role="dialog" aria-label="新手导览">
      <header className="tut-head">
        <div>
          <h2 className="tut-title">新手导览</h2>
          <p className="tut-sub">一个框说话做事，三栏各管一摊。</p>
        </div>
        <button type="button" className="tut-close" onClick={onClose}>知道了</button>
      </header>
      <div className="tut-stack">
        <GuideCard place="最底下" title="说话做事都在这一个框里" className="tut-card-input">
          <GuideRows rows={inputRows(true)} />
        </GuideCard>
        <GuideCard place="输入框上方" title="此刻能做的事"><GuideRows rows={DOCK_ROWS} /></GuideCard>
        <GuideCard place="底部" title="左 · 中 · 右 三栏">
          <p className="tut-text">屏幕最底下一条「左 · 中 · 右」切换三栏；右栏数字是第几面，顶上页签点选，也可左右滑。哪一栏有新动静，按钮角上会亮一粒红点。</p>
        </GuideCard>
        <GuideCard place="左栏" title="此地 · 人物"><GuideRows rows={LEFT_ROWS} /></GuideCard>
        <GuideCard place="中栏" title="正文与页签"><GuideRows rows={CENTER_ROWS} /></GuideCard>
        <GuideCard place="右栏" title="侠客"><GuideRows rows={RIGHT_ROWS} /></GuideCard>
        <GuideCard place="左上角 ☰" title="菜单">
          <p className="tut-text">存档、设置、图鉴、日志、主菜单、日夜、音乐、上报问题，以及这份导览，都收在左上角的 ☰ 里。右上角那粒小灯是本回合的进度，点开看全流程日志。敲 <Kbd>help</Kbd> 随时看简要指令。</p>
        </GuideCard>
        <GuideCard place="iPhone" title="嫌 Safari 的地址栏和工具条占地方" className="tut-card-tip">
          <p className="tut-text">点 Safari 的分享 → 添加到主屏幕，从主屏幕图标打开就没有地址栏和底部工具条，整屏都给游戏。</p>
          <p className="tut-text tut-warn">主屏幕版和 Safari 的存档不相通。搬过去之前，先在 设置 → 存档管理 里导出存档文件，到主屏幕版再导入；或者打开云端备份。</p>
        </GuideCard>
        <button type="button" className="tut-close tut-close-end" onClick={onClose}>知道了，开始玩</button>
      </div>
    </div>
  );
}

export default function TutorialOverlay({ onClose }) {
  const { isMobile } = useViewport();
  return isMobile ? <MobileGuide onClose={onClose} /> : <DesktopGuide onClose={onClose} />;
}
