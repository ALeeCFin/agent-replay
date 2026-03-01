/**
 * App root — placeholder for the conversation-ui feature.
 * This will be expanded significantly in the next iteration.
 */
export function App(): React.ReactElement {
  return (
    <div
      style={{
        background: "#0c0e12",
        color: "#d4d7de",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'IBM Plex Sans', sans-serif",
        fontSize: "14px",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <h1
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: "24px",
            fontWeight: 600,
            color: "#d4d7de",
            marginBottom: "8px",
          }}
        >
          Claude Replay
        </h1>
        <p style={{ color: "#8b8f9a" }}>
          Foundation ready. UI coming in conversation-ui feature.
        </p>
      </div>
    </div>
  );
}
