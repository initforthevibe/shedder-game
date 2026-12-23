import { decideRequestRoute } from "@/lib/leagues/decideRoute";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; requestId: string }> },
) {
  return decideRequestRoute(request, params, "decline");
}
