import { notFound } from "next/navigation";
import { connection } from "next/server";

/** Mavjud bo'lmagan yo'llarni guruhning not-found sahifasiga yo'naltiradi (layout saqlanadi). */
export default async function CatchAllNotFound() {
  await connection();
  notFound();
}
