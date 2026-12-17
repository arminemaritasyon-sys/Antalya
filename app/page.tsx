import { getPublicListings } from "@/lib/listings";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const listings = await getPublicListings();
  return <HomeClient listings={listings} />;
}
