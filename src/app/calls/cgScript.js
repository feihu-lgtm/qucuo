// 专属 CG 剧本解析的转口（K7）：界面层不直接引领域规则（JSX 引 domain/rules 的文件数只减不增），
// 也不经现写调用那一支（那里牵着说书人调用链），这里只转纯函数。
export { cgFrames, parseCgScript } from "../../domain/rules/cg/parseCgScript.js";
