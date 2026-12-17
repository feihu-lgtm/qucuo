// 设置项「行动识别」：默认关闭，评测达标前只作实验开关。
export default function IntentRecognitionToggle({ cfg, patch }) {
  return (
    <label className="set-check" htmlFor="intentRecognitionEnabled">
      <input type="checkbox" id="intentRecognitionEnabled" checked={!!cfg.intentRecognitionEnabled}
        onChange={(e) => patch({ intentRecognitionEnabled: e.target.checked })} />
      <span className="set-check-text">
        <span className="set-check-title">行动识别（实验）</span>
        <span className="set-check-desc">
          开启后：自由输入先由模型识别成结构化行动（送礼、购买、切磋、拜师、移动、用物品），系统逐步核对银两、人物、物品后再执行；
          把握不足时先问一句确认，识别不出就按原来的自由行动处理。
        </span>
      </span>
    </label>
  );
}
