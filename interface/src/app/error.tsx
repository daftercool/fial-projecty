"use client";

import { useEffect } from "react";
import { ErrorMessage } from "@/components/message-page";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <ErrorMessage retry={reset} />;
}
