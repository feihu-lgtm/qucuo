import ItemIcon from "./ItemIcon.jsx";

// 物品缩略图：与人物头像（npc-ava）同一套方框语言——深色方底、细边、2px 圆角，
// 方框里一圈按品阶染色的光晕托住实物抠图。紫、橙、红三品外沿再加一层同色微光。
// 品阶色由 data-quality 在 components.css 里映射到令牌变量，不写内联样式。
// 取图沿用 ItemIcon：具名专图优先，其次按字段归类的通用实物图；都没有或加载失败时
// 退回该类目的线描图标。

const FALLBACK_ICON = {
  weapon: "攻击",
  armor: "防御",
  accessory: "饰品",
  misc: "行囊",
  food: "行囊",
};

const HIGH_GRADE = new Set(["紫", "橙", "红"]);

export default function ItemThumb({ item, size = "md", className = "" }) {
  if (!item || typeof item !== "object") return null;
  const quality = item.quality || "白";
  const cls = [
    "item-thumb",
    `item-thumb--${size}`,
    HIGH_GRADE.has(quality) ? "is-high" : "",
    className,
  ].filter(Boolean).join(" ");
  return (
    <span className={cls} data-quality={quality} aria-hidden="true">
      <ItemIcon item={item} size="md" fallbackIcon={FALLBACK_ICON[item.category] || "行囊"} />
    </span>
  );
}
