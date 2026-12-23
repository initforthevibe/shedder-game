/** A seated player as the table draws them: the profile id, the name and the picture key. */
export interface PlayerInfo {
  profile_id: string;
  display_name: string | null;
  avatar: string | null;
}
