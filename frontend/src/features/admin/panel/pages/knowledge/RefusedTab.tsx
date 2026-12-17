import { usePanel } from "../../api";
import { QueryView } from "../../QueryView";
import { Card, Empty } from "../../ui";

interface Row { feature: string; reason: string; count: number }

interface Disliked { id: string; reason: string | null; keys: string[]; question: string | null; reply: string | null }

function DislikedReplies() {
  const rows = usePanel<Disliked[]>("/knowledge/feedback");
  return (
    <QueryView q={rows}>
      {(list) => (
        <Card title="Replies users marked not helpful" description="Message text appears only when the user chose to send it.">
          {list.length === 0 ? <Empty title="None recorded" /> : (
            <ul className="max-h-96 space-y-3 overflow-auto text-sm">
              {list.map((f) => (
                <li key={f.id}>
                  <span className="font-medium">{f.reason ?? "no reason"}</span> {f.keys.join(", ")}
                  {f.question && <span className="block">User: {f.question}</span>}
                  {f.reply && <span className="block text-[#6B635A]">Guru: {f.reply}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </QueryView>
  );
}

export default function RefusedTab() {
  const rows = usePanel<Row[]>("/knowledge/rejections");
  return (
    <div className="space-y-6">
    <QueryView q={rows}>
      {(list) => (
        <Card title="Replies the app refused (last 30 days)" description="Counted automatically when a model reply failed a check. No message text is kept.">
          {list.length === 0 ? <Empty title="None recorded" /> : (
            <ul className="space-y-1 text-sm">{list.map((r) => <li key={r.feature + r.reason}>{r.feature}: {r.reason} × {r.count}</li>)}</ul>
          )}
        </Card>
      )}
    </QueryView>
    <DislikedReplies />
    </div>
  );
}
