import { useState } from "react";
import { dijkstraCode, graphInput } from "./graph-lab";
export function GraphLab({
  onLoad,
}: {
  onLoad: (code: string, input: string) => void;
}) {
  const [n, setN] = useState(5),
    [source, setSource] = useState(0),
    [target, setTarget] = useState(4),
    [edges, setEdges] = useState("0 1 8\n0 2 2\n2 1 1\n1 3 4\n3 4 1\n2 4 20"),
    [error, setError] = useState("");
  return (
    <section className="graph-lab">
      <h3>Dijkstra · đồ thị có trọng số</h3>
      <p>
        Cạnh có hướng u → v, trọng số không âm. Chọn nguồn/đích rồi mở chương
        trình C++ thật; nhập thêm cạnh ngược nếu muốn vô hướng.
      </p>
      <div className="tool-row">
        <label>
          Số đỉnh
          <input
            type="number"
            aria-label="Số đỉnh Dijkstra"
            min={1}
            max={8}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
          />
        </label>
        <label>
          Nguồn
          <input
            type="number"
            aria-label="Nguồn Dijkstra"
            min={0}
            max={n - 1}
            value={source}
            onChange={(e) => setSource(Number(e.target.value))}
          />
        </label>
        <label>
          Đích
          <input
            type="number"
            aria-label="Đích Dijkstra"
            min={0}
            max={n - 1}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
          />
        </label>
      </div>
      <label className="graph-edges-input">
        Danh sách cạnh: u v w
        <textarea
          aria-label="Các cạnh Dijkstra"
          value={edges}
          maxLength={1500}
          onChange={(e) => setEdges(e.target.value)}
          rows={9}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button
        className="run-button"
        onClick={() => {
          try {
            const input = graphInput(n, source, target, edges);
            setError("");
            onLoad(dijkstraCode, input);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Cạnh không hợp lệ.");
          }
        }}
      >
        Mở Dijkstra và trực quan
      </button>
      <p className="panel-note">
        Dùng timeline hoặc Đến bước cuối rồi Bước trước hai lần để xem các biến
        local. Hình tô đường theo parent/dist thật ở bước đang chọn, chưa khẳng
        định tối ưu khi thuật toán còn đang chạy. Mỗi lần đổi nguồn cần chạy lại
        chương trình.
      </p>
    </section>
  );
}
