export interface ZoneDividerProps {
  label: string;
  caption?: string;
}

/** Labelled section-tier divider separating calculated chart data from general guidance. */
export default function ZoneDivider({ label, caption }: ZoneDividerProps) {
  return (
    <header
      className="r-sec"
      style={{
        margin: "48px 0 28px",
        textAlign: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            flex: 1,
            height: 1,
            background: "linear-gradient(to right, transparent, rgba(84, 32, 46, 0.28))",
          }}
        />
        <h2
          style={{
            margin: 0,
            fontFamily: "Cinzel, Georgia, serif",
            fontSize: "clamp(20px, 3vw, 26px)",
            fontWeight: 700,
            letterSpacing: "0.05em",
            color: "#45232a",
          }}
        >
          {label}
        </h2>
        <div
          aria-hidden="true"
          style={{
            flex: 1,
            height: 1,
            background: "linear-gradient(to left, transparent, rgba(84, 32, 46, 0.28))",
          }}
        />
      </div>
      {caption && (
        <p
          style={{
            margin: "6px auto 0",
            maxWidth: 560,
            fontSize: 15,
            lineHeight: 1.5,
            color: "#805B58",
          }}
        >
          {caption}
        </p>
      )}
    </header>
  );
}
