"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";
import { startOver } from "@/components/header";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { api } from "@/lib/client";
import type { ConversationSummary } from "@/lib/types";

export function HistoryDrawer({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const { t } = usePreferences();
  const [items, setItems] = useState<ConversationSummary[] | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  // Load the list each time the drawer opens, so it is never stale.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const load = () => {
      if (!dialog.open) return;
      api<{ conversations: ConversationSummary[] }>("/api/conversations")
        .then((data) => setItems(data.conversations))
        .catch(() => setItems([]));
    };
    const observer = new MutationObserver(load);
    observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    return () => observer.disconnect();
  }, [ref]);

  const close = () => ref.current?.close();
  const remove = async (id: string) => {
    setItems((list) => list?.filter((item) => item.id !== id) ?? null);
    await api(`/api/conversations/${id}`, { method: "DELETE" }).catch(() => undefined);
    if (pathname === `/c/${id}`) {
      startOver();
      router.push("/");
    }
  };

  const today = new Date().toDateString();
  const groups = [
    { label: t.history.today, list: items?.filter((item) => new Date(item.updatedAt).toDateString() === today) ?? [] },
    { label: t.history.earlier, list: items?.filter((item) => new Date(item.updatedAt).toDateString() !== today) ?? [] },
  ].filter((group) => group.list.length);

  return (
    <dialog ref={ref} className="drawer" aria-label={t.history.title} onClick={(event) => event.target === ref.current && close()}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-xl font-semibold">{t.history.title}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label={t.close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="px-5 pb-4">
          <Link href="/" onClick={() => { startOver(); close(); }} className="btn btn-main w-full">
            <Icon name="plus" size={18} />
            {t.nav.newQuestion}
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-6">
          {items && !groups.length && <p className="px-2 py-6 text-ink-3">{t.history.empty}</p>}
          {groups.map((group) => (
            <section key={group.label} className="mb-4">
              <h3 className="px-2 pb-1 text-[0.8125rem] font-medium text-ink-3">{group.label}</h3>
              <ul>
                {group.list.map((item) => (
                  <li key={item.id} className="group flex items-center rounded-lg hover:bg-page-2">
                    <Link href={`/c/${item.id}`} onClick={close} dir="auto" aria-current={pathname === `/c/${item.id}` ? "page" : undefined} className="line-clamp-2 flex-1 px-2 py-2.5 leading-snug aria-[current=page]:font-semibold aria-[current=page]:text-brand">
                      {item.title}
                    </Link>
                    <button type="button" className="icon-btn shrink-0 text-ink-3" onClick={() => remove(item.id)} aria-label={`${t.history.remove}: ${item.title}`} title={t.history.remove}>
                      <Icon name="trash" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
