import { usePanel } from "../../api";
import { QueryView } from "../../QueryView";
import { Card, Empty } from "../../ui";

interface Row { feature: string; reason: string; count: number }

export default function RefusedTab() {
  const rows = usePanel<Row[]>("/knowledge/rejections");
  return (
    <QueryView q={rows}>
      {(list) => (
        <Card title="Replies the app refused (last 30 days)" description="Counted automatically when a model reply failed a check. No message text is kept.">
          {list.length === 0 ? <Empty title="None recorded" /> : (
            <ul className="space-y-1 text-sm">{list.map((r) => <li key={r.feature + r.reason}>{r.feature}: {r.reason} × {r.count}</li>)}</ul>
          )}
        </Card>
      )}
    </QueryView>
  );
}
