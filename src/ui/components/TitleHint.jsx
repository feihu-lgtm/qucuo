// 「天都·曲措」标题悬停卡：开屏标题图与游戏左上角共用，开合与定位交给 HoverCard。
// 藏文走 lang="bo" 与专用字体（public/fonts/noto-serif-tibetan-qucuo.woff2，只裁了这两个词的字形），
// 否则字母与元音符会落到不同字体里叠不上，元音符单独带虚线圈露在外面。
import React from "react";
import HoverCard from "./HoverCard.jsx";
import "./titleHint.css";

// 藏文书写顺序：字母在前、元音符在后（ཆ+ུ，མ+ཚ+ོ）。测试钉住码位。
export const TIBETAN_CHU = "\u0F46\u0F74";
export const TIBETAN_MTSHO = "\u0F58\u0F5A\u0F7C";

const CARD = (
  <>
    <div className="title-hint-head">天都 · 曲措</div>
    <p className="title-hint-tiandu">天都，雪域天都也，本于康定。</p>
    <p className="title-hint-term"><span className="title-hint-bo" lang="bo">{TIBETAN_CHU}</span>曲，读若 chu，水也，河也。</p>
    <p className="title-hint-term"><span className="title-hint-bo" lang="bo">{TIBETAN_MTSHO}</span>措，读若 tso，湖也。</p>
    <p className="title-hint-water">熊曲、鹰曲、狼曲三水会于鱼定村，汇为曲水，下注玉龙措，终归贡措海。</p>
    <p className="title-hint-close">有河有湖，是谓曲措；汉话说来，便是江湖。</p>
  </>
);

export default function TitleHint({ as = "span", className, children }) {
  return (
    <HoverCard as={as} className={className} cardClassName="title-hint-card" card={CARD}>
      {children}
    </HoverCard>
  );
}
