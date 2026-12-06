// 同伴邀请闸（纯函数）：认人之前邀不走。菜单是否出「邀请入队」与 inviteCompanion
// 的拒收共用这一把尺，UI 只吃上层算好的 prop。
export const SNOW_TRUSTED_FLAG = "snow_leopard_trusted";
export const MOTUAN_QUEST_ID = "motuan_recruit";
export const MOTUAN_TRUSTED = "quest_motuan_trusted";

export const SU_TANG_TRUSTED = "quest_sutang1_rescued";

const INVITE_TRUST = {
  雪豹: { flag: SNOW_TRUSTED_FLAG, text: "  雪豹偏过头去，不肯随行。山川之灵尚未认你。" },
  墨团: { flag: MOTUAN_TRUSTED, text: "  墨团还不认你，邀不走——先了结熊猫谷「墨团走失」这桩事。" },
  苏唐: { flag: SU_TANG_TRUSTED, text: "  苏唐抿嘴摇头，围裙带子在指头上绕了两圈——「摊子是阿姐留给我看的，哪能说走就走。」村口豆花摊那桩事没了结，她走不开。" },
};


// 返回 null=可邀；字符串=拒收的系统提示。
export function companionInviteBlock(flags, name) {
  const rule = INVITE_TRUST[name];
  if (!rule || (flags || []).includes(rule.flag)) return null;
  return rule.text;
}
