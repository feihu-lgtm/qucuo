// 开始界面（StartScreen）的版式骨架。外观（色、线、字）在 screens.css 的「夜色精修·首页与创角」段；
// 这里只留需要读 BASE_URL 的背景图，以及 mobile.css 按 !important 覆盖的占屏与滚动尺寸。

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

export const styles = {
  container: {
    position: "fixed",
    inset: 0,
    boxSizing: "border-box",
    overflowX: "hidden",
    overflowY: "auto",
  },
  // 背景卷轴固定在视口上，菜单在手机上滚动时不会露出接缝
  backdrop: {
    backgroundImage: `url('${BASE}start-bg.webp')`,
  },
  // 左侧栏色侧板：至少占满一屏，内容少时页脚沉到底
  content: {
    minHeight: "100dvh",
  },
  // 标题与题下一句居中对齐：卷题图在侧板里居中，副题跟着居中
  titleBlock: {
    alignItems: "center",
    textAlign: "center",
  },
  subtitle: () => ({
    textAlign: "center",
  }),
  // 页脚沉到侧板底部；手机上 mobile.css 把它改成 display: contents 并入正文流
  bottomBar: {
    marginTop: "auto",
  },
  // 存档与开局二选一的子面板：列表过长时在面板内滚动
  loadPanel: {
    maxHeight: "min(70dvh, calc(100dvh - 32px))",
  },
};
