import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";

/** Shown instead of the table when a game has more than four seats (rooms never create one). */
export function TooManyPlayers() {
  return (
    <AuthCard title="Too many players" lede="This table has more than four players. Create a new room.">
      <PillButton href="/play" className="w-full">
        Back to play
      </PillButton>
    </AuthCard>
  );
}
