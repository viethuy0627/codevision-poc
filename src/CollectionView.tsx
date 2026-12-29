import type { Variable } from "./engine/types";
import { displayValue } from "./display";
import { elementType, templateArgs, isPair } from "./engine/library";
import type { DataType } from "./engine/types";
export function CollectionView({ variable }: { variable: Variable }) {
  const values = Array.isArray(variable.value) ? variable.value : [],
    base = variable.type.replace(/^const /, "").replace(/ &$/, "") as DataType;
  const matrix = variable.container === "vector" && values.some(Array.isArray);
  return (
    <section
      className="collection-view"
      aria-label={`Dữ liệu ${variable.name}`}
    >
      <div className="array-label">
        <code>{variable.name}</code>
        <span>{variable.type}</span>
      </div>
      {!values.length ? (
        <div className="container-empty">Rỗng · size = 0</div>
      ) : variable.container === "map" ? (
        <table className="collection-table">
          <thead>
            <tr>
              <th>Khóa (const)</th>
              <th>Giá trị</th>
            </tr>
          </thead>
          <tbody>
            {values.map((entry, i) => (
              <tr key={i}>
                <td>
                  {displayValue(
                    Array.isArray(entry) ? entry[0] : null,
                    templateArgs(base)[0],
                  )}
                </td>
                <td>
                  {displayValue(
                    Array.isArray(entry) ? entry[1] : null,
                    templateArgs(base)[1],
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : matrix ? (
        <div className="matrix-scroll">
          <table className="matrix-table">
            <tbody>
              {values.slice(0, 32).map((row, i) => (
                <tr key={i}>
                  <th>[{i}]</th>
                  {(Array.isArray(row) ? row : [row])
                    .slice(0, 32)
                    .map((v, j) => (
                      <td key={j} title={`${variable.name}[${i}][${j}]`}>
                        {displayValue(v, elementType(elementType(base)))}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
          {(values.length > 32 ||
            values.some((v) => Array.isArray(v) && v.length > 32)) && (
            <p className="panel-note">
              Hiển thị tối đa 32 hàng × 32 cột; bảng Biến giữ toàn bộ dữ liệu.
            </p>
          )}
        </div>
      ) : isPair(base) ? (
        <div className="pair-cells">
          {values.map((v, i) => (
            <div key={i}>
              <small>{i === 0 ? "first" : "second"}</small>
              <strong>{displayValue(v, templateArgs(base)[i])}</strong>
            </div>
          ))}
        </div>
      ) : (
        <div className="set-values">
          {values.map((v, i) => (
            <code key={i}>{displayValue(v, elementType(base))}</code>
          ))}
        </div>
      )}
      <div className="array-caption">
        {isPair(base) ? "Hai thành phần của pair" : `size = ${values.length}`}
        {variable.container === "set"
          ? " · giá trị duy nhất, theo thứ tự tăng"
          : ""}
      </div>
    </section>
  );
}
