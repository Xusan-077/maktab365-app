import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import {
  CLIENT_NAMESPACES,
  pickMessages,
  type ClientMessagesScope,
} from "@/lib/i18n/client-messages";

/** Route guruhi klient komponentlariga faqat shu guruhga kerakli tarjimalarni beradi. */
export async function ScopedMessages({
  scope,
  children,
}: {
  scope: ClientMessagesScope;
  children: ReactNode;
}) {
  const messages = pickMessages(await getMessages(), CLIENT_NAMESPACES[scope]);
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
