import HealthSection from "./HealthSection";
import WaterSection from "./WaterSection";
import SupplementsSection from "./SupplementsSection";
import FoodSection from "./FoodSection";
import AccountSection from "./AccountSection";

/** "Track" tab — today's water, supplements, and food in one daily dashboard. */
export default function TrackView() {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <div>
        <h2 className="text-xl font-bold text-white">Today</h2>
        <p className="text-xs text-zinc-500">{today}</p>
      </div>
      <HealthSection />
      <WaterSection />
      <SupplementsSection />
      <FoodSection />
      <AccountSection />
    </div>
  );
}
