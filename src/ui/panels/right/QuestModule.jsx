import { QuestList } from "../../screens/QuestLogScreen.jsx";
import CommissionTracker from "./CommissionTracker.jsx";

export default function QuestModule({ questProgress = {}, flags = [], scene }) {
  return (
    <section aria-label="任务">
      <CommissionTracker />
      <QuestList questProgress={questProgress} flags={flags} scene={scene} />
    </section>
  );
}
