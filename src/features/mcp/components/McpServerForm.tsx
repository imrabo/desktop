export function McpServerForm() {
  return (
    <form style={{ display: "grid", gap: 8, maxWidth: 420 }}>
      <input placeholder="Server name" />
      <select defaultValue="stdio">
        <option value="stdio">stdio</option>
        <option value="http">HTTP</option>
      </select>
      <button type="button">Add server</button>
    </form>
  );
}
