import { useState } from "react";
import { usePanel } from "../api";
import { QueryView } from "../QueryView";
import { Badge, Card, Empty, fmtDate, ghostBtn, PageHeader } from "../ui";

interface ContactMessage {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string | null;
  category: string | null;
  subject: string;
  message: string;
}

export default function ContactMessagesPage() {
  const [page, setPage] = useState(1);
  const query = usePanel<{ items: ContactMessage[]; hasMore: boolean }>(
    "/contact-messages?page=" + page,
    { gcTime: 0 },
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Contact messages"
        subtitle="Enquiries from the contact form, newest first."
        actions={<button className={ghostBtn} disabled={query.isFetching} onClick={() => query.refetch()}>Refresh</button>}
      />
      <QueryView q={query}>
        {({ items, hasMore }) => (
          <>
            {!items.length && <Empty title="No messages yet" hint="New contact enquiries will appear here." />}
            {items.length > 0 && (
              <Card>
                <div className="divide-y">
                  {items.map((item) => (
                    <details key={item.id} className="py-3 [overflow-wrap:anywhere]">
                      <summary className="cursor-pointer">
                        <span className="font-semibold">{item.subject}</span>
                        <span className="ml-2">{item.category && <Badge>{item.category}</Badge>}</span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          {item.name} &middot; {fmtDate(item.createdAt)}
                        </span>
                      </summary>
                      <p className="my-4 whitespace-pre-wrap text-sm">{item.message}</p>
                      <div className="flex flex-wrap gap-4 text-sm">
                        <a className="underline" href={"mailto:" + encodeURIComponent(item.email).replace("%40", "@")}>{item.email}</a>
                        {item.phone && <a className="underline" href={"tel:" + item.phone.replace(/[^+0-9]/g, "")}>{item.phone}</a>}
                      </div>
                    </details>
                  ))}
                </div>
              </Card>
            )}
            {(page > 1 || hasMore) && (
              <nav aria-label="Contact messages" className="flex items-center justify-end gap-3 text-sm">
                <button className={ghostBtn} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
                Page {page}
                <button className={ghostBtn} disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</button>
              </nav>
            )}
          </>
        )}
      </QueryView>
    </div>
  );
}
