import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";

/** The room page's "Room not found" screen (felt card, like the invite screen). */
export function RoomNotFound() {
  return (
    <AuthCard
      title="Room not found"
      lede="This room doesn't exist, or you're not seated at this table. Have a code? Join through the play page."
    >
      <PillButton href="/play" className="w-full">
        Back to play
      </PillButton>
    </AuthCard>
  );
}
