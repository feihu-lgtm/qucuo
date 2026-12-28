每轮回复最末尾输出一次 <UpdateVariable> 更新块，不套代码围栏。先在 <Analysis> 里用几行短句核对本轮哪些字段因为什么发生了变化，再在 <JSONPatch> 里输出合法的 JSON 数组，没有变化时输出 []。

只用四种操作。replace 改已有的叶子字段；delta 对数值做带符号的增减，值写成不带引号的数字；insert 向人物、物件、任务、心账等字典新增一项；remove 移除用掉的物件、了结的状态或离场的路人。不用 move、copy、test。路径从 /世界、/主角 这样的顶层写起，例如 /主要NPC/苏唐/好感、/主角/资产/行囊/贡措冰鱼/新鲜度、/商队/队伍/扎西铁肩马帮/余程。

<UpdateVariable>
<Analysis>
- 只列本轮确实变了的字段与正文依据。
</Analysis>
<JSONPatch>
[]
</JSONPatch>
</UpdateVariable>
