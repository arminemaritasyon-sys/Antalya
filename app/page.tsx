import { getPublicListings } from "@/lib/listings";
import HomeClient from "./HomeClient";

export default async function HomePage() {
  const listings = await getPublicListings();
  return <HomeClient listings={listings} />;
}
