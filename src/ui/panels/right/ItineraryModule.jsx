// 右栏「行程」面（小狐狸钦定从任务面拆出成一级）：上为「此地可入」（本据点能进的地宫、大集与盛事），
// 下为全部行程（约会、邀约、盛事、生辰、失联），每条点开看详情。
import { useGameStore } from "../../../store/gameStore.js";
import { itineraryView } from "../../../store/itineraryView.js";
import { ItineraryList } from "../../screens/itinerary/ItineraryParts.jsx";
import ActivityEntryBar, { useActivityInside } from "./ActivityEntryBar.jsx";

export default function ItineraryModule({ kitchenHandlers, autoTravelTo = null }) {
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const time = useGameStore((s) => s.time);
  const { entries } = useActivityInside();
  const view = itineraryView({ varTree, room, innerRoomName, time });
  return (
    <section className="itinerary-face" aria-label="行程">
      {entries.length > 0
        ? <ActivityEntryBar />
        : (
          <div className="itinerary-here-empty">
            <span className="panel-sec-label">此地可入</span>
            <span className="panel-empty-dim">此处眼下没有可进的去处</span>
          </div>
        )}
      <div className="panel-sec-label itinerary-head">行程（{view.count}）</div>
      <ItineraryList view={view} onRegards={kitchenHandlers?.handleSendRegards || null} onGo={autoTravelTo} currentDistrict={room?.name || ""} />
    </section>
  );
}
