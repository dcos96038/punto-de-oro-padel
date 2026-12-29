import Home from "../../Home";
import { turnMetadata } from "../../turnMetadata";

export async function generateMetadata({ params }) {
  return turnMetadata((await params).id);
}

export default async function TurnPage({ params }) {
  return <Home turnId={(await params).id} />;
}
