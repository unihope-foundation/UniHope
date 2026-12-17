import { notFound } from "next/navigation";
import DevAuthCheckClient from "./DevAuthCheckClient";

export default function DevAuthCheckPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  return <DevAuthCheckClient />;
}
