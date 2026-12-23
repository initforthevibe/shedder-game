import { PillButton } from "@/components/ui/PillButton";

/**
 * The Follow / Following toggle key (DEV-580). One colour in both states (the owner's one-colour rule);
 * "Following" rests pressed (`aria-pressed`). Unfollowing asks nothing: it is cheap to undo. At least
 * 44px tall. The accessible name always names the player.
 */
export function FollowKey({
  following,
  busy,
  onToggle,
  name,
  className,
}: {
  following: boolean;
  busy?: boolean;
  onToggle: () => void;
  name: string;
  className?: string;
}) {
  return (
    <PillButton
      size="sm"
      disabled={busy}
      onClick={onToggle}
      aria-pressed={following}
      aria-label={`Follow ${name}`}
      className={`min-h-11 min-w-[7.5rem] ${className ?? ""}`}
    >
      {following ? "Following" : "Follow"}
    </PillButton>
  );
}
