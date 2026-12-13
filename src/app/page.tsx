import HomeClient from "@/components/home-client";
import { getPublishedBuilds } from "@/lib/builds";

export default async function Home() {
  const builds = await getPublishedBuilds();
  return <HomeClient builds={builds} />;
}
