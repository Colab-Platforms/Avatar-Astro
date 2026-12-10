export default function ThemePicker({ themes, selected, onChange }: { themes: string[]; selected: string[]; onChange: (next: string[]) => void }) {
  return (
    <fieldset className="flex flex-wrap gap-3 text-sm">
      <legend className="mb-1 font-medium">Themes (what questions this helps with)</legend>
      {themes.map((t) => (
        <label key={t} className="flex items-center gap-1">
          <input type="checkbox" checked={selected.includes(t)} onChange={(e) => onChange(e.target.checked ? [...selected, t] : selected.filter((x) => x !== t))} />
          {t}
        </label>
      ))}
    </fieldset>
  );
}
