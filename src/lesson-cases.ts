import type { TestCase } from "./workspace";
type Sample = { input: string; expected: string };
export function generatedCases(id: string, existing: TestCase[]): TestCase[] {
  let state = 2166136261;
  for (const c of id)
    state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
  const seed = state,
    random = (min: number, max: number) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return min + Math.floor((state / 4294967296) * (max - min + 1));
    };
  const array = (min = 0, max = 8) =>
    Array.from({ length: random(min, max) }, () => random(-20, 20));
  const encode = (a: number[]) => `${a.length}\n${a.join(" ")}`;
  const list = (a: number[] | string[]) => a.join(" ");
  const shuffle = <T>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = random(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const make = (): Sample => {
    if (id === "sum-practice") {
      const a = random(-4000000000, 4000000000),
        b = random(-4000000000, 4000000000);
      return { input: `${a} ${b}`, expected: String(BigInt(a) + BigInt(b)) };
    }
    if (
      [
        "vector-total",
        "unique-values",
        "heap-practice",
        "minmax",
        "even-count",
        "reverse-array",
        "prefix-query",
        "two-sum",
        "sliding-window",
        "lis",
        "lower-bound-query",
        "binary-present",
      ].includes(id)
    ) {
      const a = array(
          ["minmax", "prefix-query", "sliding-window"].includes(id) ? 1 : 0,
        ),
        n = a.length;
      if (id === "vector-total")
        return {
          input: encode(a),
          expected: String(a.reduce((sum, x) => sum + BigInt(x), 0n)),
        };
      if (id === "unique-values")
        return {
          input: encode(a),
          expected: list([...new Set(a)].sort((x, y) => x - y)),
        };
      if (id === "heap-practice")
        return {
          input: encode(a),
          expected: list(a.slice().sort((x, y) => x - y)),
        };
      if (id === "minmax")
        return {
          input: encode(a),
          expected: `${Math.min(...a)} ${Math.max(...a)}`,
        };
      if (id === "even-count")
        return {
          input: encode(a),
          expected: String(a.filter((x) => x % 2 === 0).length),
        };
      if (id === "reverse-array")
        return { input: encode(a), expected: list(a.slice().reverse()) };
      if (id === "prefix-query") {
        const queries = Array.from({ length: random(1, 5) }, () => {
          const l = random(0, n - 1);
          return [l, random(l, n - 1)];
        });
        return {
          input: `${encode(a)}\n${queries.length}\n${queries.map((q) => q.join(" ")).join("\n")}`,
          expected: queries
            .map(([l, r]) =>
              String(a.slice(l, r + 1).reduce((sum, x) => sum + x, 0)),
            )
            .join("\n"),
        };
      }
      if (id === "sliding-window") {
        const k = random(1, n),
          sums = a
            .slice(0, n - k + 1)
            .map((_, i) => a.slice(i, i + k).reduce((s, x) => s + x, 0));
        return {
          input: `${encode(a)}\n${k}`,
          expected: String(Math.max(...sums)),
        };
      }
      if (id === "lis") {
        let best = 0;
        for (let mask = 0; mask < 2 ** n; mask++) {
          const sub = a.filter((_, i) => Boolean(mask & (1 << i)));
          if (sub.every((x, i) => i === 0 || x > sub[i - 1]))
            best = Math.max(best, sub.length);
        }
        return { input: encode(a), expected: String(best) };
      }
      const sorted = a.slice().sort((x, y) => x - y);
      if (id === "two-sum") {
        const target =
          n >= 2 && random(0, 1) ? sorted[0] + sorted[n - 1] : random(-40, 40);
        const found = sorted.some((x, i) =>
          sorted.some((y, j) => i !== j && x + y === target),
        );
        return {
          input: `${encode(sorted)}\n${target}`,
          expected: found ? "YES" : "NO",
        };
      }
      const x = random(-25, 25);
      if (id === "binary-present")
        return {
          input: `${encode(sorted)}\n${x}`,
          expected: sorted.includes(x) ? "YES" : "NO",
        };
      const found = sorted.findIndex((v) => v >= x);
      return {
        input: `${encode(sorted)}\n${x}`,
        expected: String(found === -1 ? n : found),
      };
    }
    if (id === "frequency") {
      const words = Array.from(
        { length: random(0, 10) },
        () => ["ant", "Cat", "bird", "dog", "zoo"][random(0, 4)],
      );
      return {
        input: `${words.length}\n${list(words)}`,
        expected: [...new Set(words)]
          .sort()
          .map((w) => `${w} ${words.filter((x) => x === w).length}`)
          .join("\n"),
      };
    }
    if (id === "palindrome-line") {
      let s = Array.from(
        { length: random(1, 10) },
        () => ["a", "b", " "][random(0, 2)],
      ).join("");
      if (random(0, 1)) s += s.split("").reverse().join("");
      return {
        input: s + "\n",
        expected: s === s.split("").reverse().join("") ? "YES" : "NO",
      };
    }
    if (id === "balanced-parentheses") {
      const n = random(1, 7);
      const s = random(0, 1)
        ? "(".repeat(n) + ")".repeat(n)
        : Array.from({ length: n * 2 }, () => (random(0, 1) ? "(" : ")")).join(
            "",
          );
      let depth = 0,
        ok = true;
      for (const c of s) {
        depth += c === "(" ? 1 : -1;
        if (depth < 0) ok = false;
      }
      return { input: s, expected: ok && depth === 0 ? "YES" : "NO" };
    }
    if (id === "gcd-queries") {
      const queries = Array.from({ length: random(1, 5) }, () => [
        random(0, 48),
        random(0, 48),
      ]);
      return {
        input: `${queries.length}\n${queries.map((q) => list(q)).join("\n")}`,
        expected: queries
          .map(([a, b]) => {
            for (let d = Math.max(a, b); d > 0; d--)
              if (a % d === 0 && b % d === 0) return String(d);
            return "0";
          })
          .join("\n"),
      };
    }
    if (id === "fibonacci-dp") {
      const n = random(0, 30),
        phi = (1 + Math.sqrt(5)) / 2;
      return {
        input: String(n),
        expected: String(
          Math.round((phi ** n - (-1 / phi) ** n) / Math.sqrt(5)),
        ),
      };
    }
    if (id === "climb-stairs") {
      const n = random(0, 20);
      let ways = 0;
      for (let twos = 0; twos <= Math.floor(n / 2); twos++) {
        let choose = 1;
        for (let i = 1; i <= twos; i++)
          choose = (choose * (n - twos - i + 1)) / i;
        ways += Math.round(choose);
      }
      return { input: String(n), expected: String(ways) };
    }
    if (id === "coin-change") {
      const coins = Array.from({ length: random(1, 5) }, () => random(1, 10)),
        target = random(0, 20),
        seen = new Map<number, number>([[0, 0]]),
        queue = [0];
      for (let i = 0; i < queue.length; i++)
        for (const c of coins) {
          const next = queue[i] + c;
          if (next <= target && !seen.has(next)) {
            seen.set(next, seen.get(queue[i])! + 1);
            queue.push(next);
          }
        }
      return {
        input: `${encode(coins)}\n${target}`,
        expected: String(seen.get(target) ?? -1),
      };
    }
    if (id === "knapsack01") {
      const n = random(0, 6),
        capacity = random(0, 12),
        items = Array.from({ length: n }, () => [
          random(1, 12),
          random(0, 100),
        ]);
      let best = 0;
      for (let mask = 0; mask < 2 ** n; mask++) {
        let weight = 0,
          value = 0;
        for (let i = 0; i < n; i++)
          if (mask & (1 << i)) {
            weight += items[i][0];
            value += items[i][1];
          }
        if (weight <= capacity) best = Math.max(best, value);
      }
      return {
        input: `${n} ${capacity}\n${items.map((p) => list(p)).join("\n")}`,
        expected: String(best),
      };
    }
    if (
      [
        "bfs-distance",
        "dfs-components",
        "dijkstra",
        "topological-sort",
      ].includes(id)
    ) {
      const directed = id === "dijkstra" || id === "topological-sort",
        n = random(
          id === "dfs-components" || id === "topological-sort" ? 0 : 1,
          id === "topological-sort" ? 5 : 6,
        ),
        order = shuffle(Array.from({ length: n }, (_, i) => i));
      const dag = id === "topological-sort" && random(0, 1),
        possible: [number, number][] = [];
      for (let u = 0; u < n; u++)
        for (let v = 0; v < n; v++)
          if (
            u !== v &&
            (directed || u < v) &&
            (!dag || order.indexOf(u) < order.indexOf(v))
          )
            possible.push([u, v]);
      const edges = shuffle(possible)
          .slice(0, Math.min(possible.length, random(0, 8)))
          .map(([u, v]) => [
            u,
            v,
            ...(id === "dijkstra" ? [random(0, 20)] : []),
          ]),
        header = `${n} ${edges.length}\n${edges.map((e) => list(e)).join("\n")}`;
      if (id === "dfs-components") {
        const groups = Array.from({ length: n }, (_, i) => i);
        for (const [u, v] of edges) {
          const old = groups[v],
            next = groups[u];
          for (let i = 0; i < n; i++) if (groups[i] === old) groups[i] = next;
        }
        return { input: header, expected: String(new Set(groups).size) };
      }
      if (id === "topological-sort") {
        let answer: number[] | undefined;
        const permutations = (prefix: number[], rest: number[]) => {
          if (answer) return;
          if (!rest.length) {
            if (edges.every(([u, v]) => prefix.indexOf(u) < prefix.indexOf(v)))
              answer = prefix;
            return;
          }
          for (const v of rest)
            permutations(
              [...prefix, v],
              rest.filter((x) => x !== v),
            );
        };
        permutations(
          [],
          Array.from({ length: n }, (_, i) => i),
        );
        return { input: header, expected: answer ? list(answer) : "CYCLE" };
      }
      const source = random(0, n - 1),
        distance = Array.from({ length: n }, (_, u) =>
          Array.from({ length: n }, (_, v) => (u === v ? 0 : Infinity)),
        );
      for (const [u, v, w = 1] of edges) {
        distance[u][v] = Math.min(distance[u][v], w);
        if (!directed) distance[v][u] = Math.min(distance[v][u], w);
      }
      for (let k = 0; k < n; k++)
        for (let u = 0; u < n; u++)
          for (let v = 0; v < n; v++)
            distance[u][v] = Math.min(
              distance[u][v],
              distance[u][k] + distance[k][v],
            );
      return {
        input: `${header}\n${source}`,
        expected: list(
          distance[source].map((d) => (Number.isFinite(d) ? d : -1)),
        ),
      };
    }
    throw Error(`Chưa có bộ sinh test cho ${id}.`);
  };
  const tests: TestCase[] = [],
    seen = new Set(existing.map((t) => t.input));
  for (let attempt = 0; tests.length < 5 && attempt < 120; attempt++) {
    const sample = make();
    if (seen.has(sample.input)) continue;
    seen.add(sample.input);
    const i = tests.length;
    tests.push({
      id: `${id}-generated-${i}`,
      name: `Ca sinh ${i + 1}`,
      input: sample.input,
      expected: sample.expected,
      note: `Input sinh từ seed cố định ${seed}; kiểm tra lời giải tổng quát với dữ liệu khác các ca cơ bản.`,
    });
  }
  if (tests.length !== 5)
    throw Error(`Không tạo đủ input khác nhau cho ${id}.`);
  return tests;
}
