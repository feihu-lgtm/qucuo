// 可选视觉层（首页元朵朵花池动态层）的局部错误边界：子树渲染或懒加载出错时只撤掉这一层，
// 露出下面的静态首图，绝不冒泡到全局 ErrorBoundary 把主菜单换成崩溃页。
import React from "react";

export default class OptionalLayerBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // 可选层失败是预期内的降级（断网、旧页面捏着已清理的分块、驱动异常），不上报、不打断
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
